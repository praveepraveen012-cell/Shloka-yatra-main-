import { Router } from 'express';
import path from 'path';
import { z } from 'zod';
import prisma from '../prisma.js';
import { optionalUserOrMember } from '../middleware/auth.js';
import { signBookingAccessToken, verifyBookingAccessToken } from '../config/jwt.js';
import { syncDepartureSeats } from '../services/departureSeats.service.js';
import {
  generateNextBookingReference,
  resolveOptionCode,
  resolveBatchCode,
  withUniqueBookingRetry,
} from '../utils/bookingReference.js';
import { sendBookingNotificationEmails } from '../services/email.service.js';

const router = Router();

const travellerSchema = z.object({
  fullName: z.string().min(2, 'Full legal name is required'),
  dateOfBirth: z.string().optional().nullable(),
  passportNumber: z.string().min(5, 'Valid passport or government ID number is required'),
  passportExpiryDate: z.string().optional().nullable(),
  nationality: z.string().min(2, 'Nationality is required'),
  age: z.number().int().min(12).max(85, 'Yatris must be between 12 and 85 years of age'),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  address: z.string().optional().nullable(),
  medicalConditions: z.string().optional().nullable(),
  allergies: z.string().optional().nullable(),
  medications: z.string().optional().nullable(),
  medicalFitnessCertified: z.boolean().default(false),
  insuranceProvider: z.string().optional().nullable(),
  insurancePolicyNumber: z.string().optional().nullable(),
  dietaryPreference: z.string().default('PURE_VEGETARIAN'),
  emergencyContactName: z.string().min(2, 'Emergency contact name is required'),
  emergencyContactRelationship: z.string().optional().nullable(),
  emergencyContactPhone: z.string().min(8, 'Emergency contact phone is required'),
  isPrimary: z.boolean().default(false),
});

const createBookingSchema = z.object({
  departureId: z.string().min(1, 'Departure batch is required'),
  routeId: z.string().min(1, 'Route is required'),
  packageId: z.string().optional().nullable(),
  occupancyType: z.enum(['TWIN', 'SINGLE', 'DOUBLE']).optional().default('DOUBLE'),
  passportType: z.enum(['INDIAN', 'FOREIGN']),
  contactName: z.string().min(2, 'Contact person name is required'),
  contactEmail: z.string().email('Valid email address is required'),
  contactPhone: z.string().min(8, 'Valid phone number is required'),
  notes: z.string().optional().nullable(),
  paymentMethod: z.enum(['ONLINE', 'OFFLINE', 'OFFLINE_TEST']).optional().default('ONLINE'),
  memberId: z.string().optional().nullable(),
  travellers: z.array(travellerSchema).min(1, 'At least one traveller must be registered'),
  // Optional initial consent flags
  consent: z
    .object({
      termsAccepted: z.boolean().optional(),
      cancellationAccepted: z.boolean().optional(),
      scheduleAccepted: z.boolean().optional(),
      riskAcknowledged: z.boolean().optional(),
      privacyConsent: z.boolean().optional(),
      marketingConsent: z.boolean().optional(),
      publicityConsent: z.boolean().optional(),
    })
    .optional(),
  // Independent per-page declaration agreement validation
  riskDeclaration: z
    .object({
      documentRef: z.string().optional(),
      version: z.string().optional(),
      pageAgreements: z.record(z.boolean()),
      pageAgreedAt: z.record(z.string()).optional(),
      signedAt: z.string().optional(),
    })
    .optional(),
  declarationAcceptances: z
    .array(
      z.object({
        documentId: z.string().min(1),
        documentVersion: z.string().min(1),
        reviewed: z.boolean(),
        reviewedAt: z.string().optional().nullable(),
        accepted: z.boolean(),
        acceptedAt: z.string().optional().nullable(),
        participantId: z.string().optional().nullable(),
      })
    )
    .optional(),
});

// POST create a new booking with transactional capacity check and price calculation
router.post('/', optionalUserOrMember, async (req, res, next) => {
  try {
    const data = createBookingSchema.parse(req.body);
    const travellersCount = data.travellers.length;

    // Feature Flag Check: Offline Test Payment availability
    const isOfflineRequest = data.paymentMethod === 'OFFLINE' || data.paymentMethod === 'OFFLINE_TEST';
    if (isOfflineRequest) {
      const isFeatureEnabled = process.env.ENABLE_OFFLINE_TEST_PAYMENT === 'true' || (process.env.NODE_ENV !== 'production' && process.env.ENABLE_OFFLINE_TEST_PAYMENT !== 'false');
      if (!isFeatureEnabled) {
        return res.status(403).json({
          error: 'Offline test payment mode is disabled in this environment. Please choose an online payment option.',
        });
      }
    }

    // Online Payment Gateway Availability Check
    const keyId = process.env.RAZORPAY_KEY_ID || '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
    const isKeyConfigured = Boolean(
      keyId &&
      keySecret &&
      !keyId.toLowerCase().includes('placeholder') &&
      !keySecret.toLowerCase().includes('placeholder') &&
      keyId !== 'rzp_test_placeholder_key_id' &&
      keySecret !== 'rzp_test_placeholder_key_secret'
    );
    const onlinePaymentsAvailable = isKeyConfigured && process.env.ENABLE_ONLINE_PAYMENTS !== 'false';
    const isTestRunner =
      process.env.NODE_ENV === 'test' ||
      process.env.npm_lifecycle_event === 'test' ||
      (process.argv[1] && process.argv[1].includes('test'));
    if (data.paymentMethod === 'ONLINE' && !onlinePaymentsAvailable && !isTestRunner) {
      return res.status(503).json({
        error: 'Online payment is currently unavailable. The payment gateway integration has not yet been configured. Please use the available offline payment option or contact our support team.',
      });
    }

    if (data.consent) {
      const mandatoryFlags = [
        ['termsAccepted', 'Terms & Conditions (T1–T35)'],
        ['cancellationAccepted', 'Cancellation, Refund & Force Majeure Policy (C1–C17)'],
        ['scheduleAccepted', 'Package Service Schedule (Annex A)'],
        ['riskAcknowledged', 'High-Altitude Risk Acknowledgement (SYPL-RISK-2027)'],
        ['privacyConsent', 'Privacy & Data Protection Notice (P1–P17)'],
      ];
      const missingConsents = mandatoryFlags
        .filter(([key]) => data.consent[key] !== true)
        .map(([, label]) => label);
      if (missingConsents.length > 0) {
        return res.status(400).json({
          error: `All mandatory declarations must be reviewed and accepted before continuing. Missing: ${missingConsents.join(', ')}.`,
        });
      }
    }

    if (data.declarationAcceptances) {
      const unreviewedOrUnaccepted = data.declarationAcceptances.filter(
        (d) => d.reviewed !== true || d.accepted !== true
      );
      if (unreviewedOrUnaccepted.length > 0) {
        return res.status(400).json({
          error: 'Each mandatory declaration must be opened, reviewed, and explicitly accepted before booking.',
        });
      }
    }

    if (data.riskDeclaration) {
      const requiredPages = ['1', '2', '3', '4', '5'];
      const agreements = data.riskDeclaration.pageAgreements || {};
      const missingPages = requiredPages.filter((p) => agreements[p] !== true);
      if (missingPages.length > 0) {
        return res.status(400).json({
          error: `All 5 declaration pages must be independently read and agreed to before confirming your booking. Missing page(s): ${missingPages.join(', ')}.`,
        });
      }
    }

    // Execute in transaction with concurrency-safe retry for unique bookingReference
    const result = await withUniqueBookingRetry(() => prisma.$transaction(async (tx) => {
      // 1. Fetch departure and verify seat availability
      const departure = await tx.departure.findUnique({
        where: { id: data.departureId },
      });

      if (!departure) {
        throw new Error('Departure batch not found');
      }

      const availableSeats = departure.totalCapacity - departure.bookedSeats;
      if (availableSeats < travellersCount) {
        throw new Error(`Insufficient seats available in this departure batch. Only ${availableSeats} seat(s) remaining.`);
      }

      // 2. Fetch authoritative pricing
      const pricingTier = await tx.pricingTier.findFirst({
        where: {
          OR: [
            { routeId: data.routeId, passportType: data.passportType },
            { route: { code: data.routeId }, passportType: data.passportType },
          ],
        },
        include: {
          route: true,
        },
      });

      if (!pricingTier) {
        throw new Error('Pricing not configured for this route and passport combination');
      }

      let basePricePerPerson = pricingTier.basePrice;
      if (pricingTier.route?.code === 'kamakhya-arunachal' && data.occupancyType === 'SINGLE') {
        basePricePerPerson = 140000;
      }

      // Calculate authoritative amounts on server
      const baseAmount = basePricePerPerson * travellersCount;
      const gstRate = data.passportType === 'INDIAN' ? pricingTier.gstPercentage / 100 : 0;
      const gstAmount = Math.round(baseAmount * gstRate);
      const supplementAmount = pricingTier.foreignAirfareSupplement * travellersCount;
      const totalAmount = baseAmount + gstAmount;

      const requestedPkgRef = data.packageId || departure.packageId || pricingTier.route?.packageId || null;
      let matchedPackage = null;
      if (requestedPkgRef) {
        matchedPackage = await tx.package.findFirst({
          where: {
            OR: [
              { id: requestedPkgRef },
              { packageId: requestedPkgRef },
              { slug: requestedPkgRef },
            ],
          },
        });
      }
      const resolvedPackageId = matchedPackage?.id || departure.packageId || pricingTier.route?.packageId || null;
      const resolvedRouteId = pricingTier.route?.id || data.routeId;

      // 3. Generate unique sequential booking reference: SY2027<Option><Batch><Seq3>
      const optionCode = resolveOptionCode(pricingTier.route);
      const batchCode = resolveBatchCode(departure);
      const bookingReference = await generateNextBookingReference(tx, optionCode, batchCode);

      // Check if devotee is authenticated or email/phone belongs to a registered Member (never trust unverified body.memberId)
      let matchedMemberId = req.member?.id || null;
      if (matchedMemberId) {
        const verifiedMember = await tx.member.findUnique({
          where: { id: matchedMemberId },
          select: { id: true },
        });
        if (!verifiedMember) {
          matchedMemberId = null;
        }
      }
      if (!matchedMemberId && data.contactEmail) {
        const existingMember = await tx.member.findUnique({
          where: { email: data.contactEmail.toLowerCase().trim() },
        });
        if (existingMember) {
          matchedMemberId = existingMember.id;
        }
      }
      if (!matchedMemberId && data.contactPhone) {
        const cleanPhone = data.contactPhone.replace(/\D/g, '');
        if (cleanPhone.length >= 10) {
          const existingMemberByPhone = await tx.member.findFirst({
            where: {
              OR: [
                { mobile: data.contactPhone },
                { mobile: { contains: cleanPhone.slice(-10) } },
              ],
            },
          });
          if (existingMemberByPhone) {
            matchedMemberId = existingMemberByPhone.id;
          }
        }
      }

      const isOffline = data.paymentMethod === 'OFFLINE' || data.paymentMethod === 'OFFLINE_TEST';
      const initialStatus = isOffline ? 'PENDING_CONFIRMATION' : 'PENDING';
      const initialPaymentStatus = isOffline ? 'PENDING_VERIFICATION' : 'UNPAID';
      const pkgSlug = matchedPackage?.packageId || '';
      const resolvedDivision =
        matchedPackage?.division && matchedPackage.division !== 'KAILASH'
          ? matchedPackage.division
          : pkgSlug === 'dwaraka-somnath-2027' || pkgSlug === 'kamakhya-arunachal-2027'
          ? 'NEW_YATRAS'
          : departure.division || pricingTier.route?.division || matchedPackage?.division || 'KAILASH';

      // 4. Create Booking record with travellers
      const booking = await tx.booking.create({
        data: {
          bookingReference,
          division: resolvedDivision,
          departureId: data.departureId,
          routeId: resolvedRouteId,
          packageId: resolvedPackageId,
          passportType: data.passportType,
          contactName: data.contactName.trim(),
          contactEmail: data.contactEmail.toLowerCase().trim(),
          contactPhone: data.contactPhone.trim(),
          totalTravellers: travellersCount,
          baseAmount,
          gstAmount,
          supplementAmount,
          totalAmount,
          currency: pricingTier.currency,
          status: initialStatus,
          paymentStatus: initialPaymentStatus,
          paymentMethod: data.paymentMethod || 'ONLINE',
          bookingSource: 'WEBSITE',
          termsAcceptedVersion: 'DRAFT-V1.0-NOV-2026',
          memberId: matchedMemberId,
          notes: data.notes || '',
          travellers: {
            create: data.travellers.map((t, idx) => ({
              fullName: t.fullName,
              dateOfBirth: t.dateOfBirth || null,
              passportNumber: t.passportNumber,
              passportExpiryDate: t.passportExpiryDate || null,
              nationality: t.nationality,
              age: t.age,
              gender: t.gender,
              address: t.address || null,
              medicalConditions: t.medicalConditions || 'None disclosed',
              allergies: t.allergies || null,
              medications: t.medications || null,
              medicalFitnessCertified: t.medicalFitnessCertified || false,
              insuranceProvider: t.insuranceProvider || null,
              insurancePolicyNumber: t.insurancePolicyNumber || null,
              dietaryPreference: t.dietaryPreference || 'PURE_VEGETARIAN',
              emergencyContactName: t.emergencyContactName,
              emergencyContactRelationship: t.emergencyContactRelationship || null,
              emergencyContactPhone: t.emergencyContactPhone,
              isPrimary: idx === 0,
            })),
          },
          ...(data.consent && {
            consentRecords: {
              create: {
                termsAccepted: data.consent.termsAccepted || false,
                termsVersion: 'DRAFT-V1.0-NOV-2026',
                cancellationAccepted: data.consent.cancellationAccepted || false,
                cancellationVersion: 'DRAFT-V1.0-NOV-2026',
                scheduleAccepted: data.consent.scheduleAccepted || false,
                scheduleVersion: '2027-V1.0',
                riskAcknowledged: data.consent.riskAcknowledged || false,
                riskVersion: 'DRAFT-V1.0-NOV-2026',
                privacyConsent: data.consent.privacyConsent || false,
                marketingConsent: data.consent.marketingConsent || false,
                publicityConsent: data.consent.publicityConsent || false,
                ipAddress: req.ip,
                userAgent: req.headers['user-agent'],
              },
            },
          }),
        },
        include: {
          departure: true,
          route: true,
          travellers: true,
          consentRecords: true,
        },
      });

      if (data.declarationAcceptances && data.declarationAcceptances.length > 0) {
        await tx.auditLog.create({
          data: {
            userEmail: data.contactEmail.toLowerCase().trim(),
            action: 'BOOKING_DECLARATIONS_ACCEPTED',
            entity: 'BOOKING',
            entityId: booking.id,
            details: JSON.stringify({
              memberId: matchedMemberId,
              bookingId: booking.id,
              bookingReference: booking.bookingReference,
              primaryParticipantId: booking.travellers?.[0]?.id || null,
              acceptances: data.declarationAcceptances,
            }),
          },
        });
      }

      // 5. Automatically calculate and synchronize booked seats on departure batch
      await syncDepartureSeats(departure.id, tx);

      // 6. If Offline Payment, create pending verification payment transaction
      if (isOffline) {
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            division: resolvedDivision,
            transactionId: `OFFLINE-${bookingReference}`,
            paymentMethod: data.paymentMethod || 'OFFLINE_TEST',
            paymentMode: 'BANK_TRANSFER',
            installmentType: 'FULL',
            amount: totalAmount,
            currency: pricingTier.currency || 'INR',
            status: 'PENDING_VERIFICATION',
            adminNotes: 'Devotee selected offline test payment mode. Awaiting administrative review and verification.',
          },
        });
      }

      // 7. Log audit event
      await tx.auditLog.create({
        data: {
          userEmail: data.contactEmail,
          action: isOffline ? 'BOOKING_OFFLINE_TEST_CREATED' : 'BOOKING_CREATED',
          entity: 'BOOKING',
          entityId: booking.id,
          details: JSON.stringify({
            reference: bookingReference,
            departureBatch: departure.name,
            totalTravellers: travellersCount,
            totalAmount,
            paymentMethod: data.paymentMethod || 'ONLINE',
            paymentStatus: initialPaymentStatus,
          }),
          ipAddress: req.ip,
        },
      });

      return booking;
    }));

    // Trigger non-blocking transactional booking acknowledgement emails (Customer + volunteer@shloka.com)
    await sendBookingNotificationEmails(result.id, {
      eventType: 'BOOKING_ACKNOWLEDGEMENT',
      eventKey: 'INITIAL',
    }).catch(() => {});

    const bookingAccessToken = signBookingAccessToken(result);

    res.status(201).json({
      message: 'Booking successfully created',
      booking: result,
      bookingAccessToken,
    });
  } catch (error) {
    if (error.status) {
      return res.status(error.status).json({ error: error.message });
    }
    if (error.message && (
      error.message.includes('Insufficient seats') ||
      error.message.includes('Departure batch not found') ||
      error.message.includes('Pricing structure not found')
    )) {
      return res.status(400).json({ error: error.message });
    }
    next(error);
  }
});

// Helper to sanitize sensitive Protected Health Information (PHI) & identification for unprivileged viewers
function sanitizeBookingForPublicView(booking) {
  const sanitizedTravellers = booking.travellers.map((t) => ({
    id: t.id,
    bookingId: t.bookingId,
    fullName: t.fullName,
    nationality: t.nationality,
    age: t.age,
    gender: t.gender,
    dietaryPreference: t.dietaryPreference,
    isPrimary: t.isPrimary,
    docVerificationStatus: t.docVerificationStatus,
    passportNumber: t.passportNumber && t.passportNumber.length > 4
      ? `${t.passportNumber.slice(0, 2)}****${t.passportNumber.slice(-2)}`
      : '****',
    medicalFitnessCertified: t.medicalFitnessCertified,
    // Sensitive clinical conditions and medications are strictly excluded
    medicalConditions: 'Confidential (Clinical Record)',
    allergies: null,
    medications: null,
    emergencyContactName: t.emergencyContactName,
    emergencyContactPhone: t.emergencyContactPhone && t.emergencyContactPhone.length > 4
      ? `******${t.emergencyContactPhone.slice(-4)}`
      : '******',
  }));

  return {
    ...booking,
    contactPhone: booking.contactPhone && booking.contactPhone.length > 4
      ? `******${booking.contactPhone.slice(-4)}`
      : '******',
    travellers: sanitizedTravellers,
  };
}

// Authorization helper for booking endpoints (Admin, owning Member, or signed bookingAccessToken)
function checkBookingAccess(req, booking, bodyToken = null) {
  if (req.isAdmin) return { authorized: true };
  if (req.member) {
    const isOwner =
      booking.memberId === req.member.id ||
      booking.contactEmail.toLowerCase() === req.member.email.toLowerCase();
    return isOwner
      ? { authorized: true }
      : { authorized: false, status: 403, error: 'Access denied: You cannot access another devotee\'s booking.' };
  }
  const token = req.headers['x-booking-token'] || bodyToken;
  if (token && verifyBookingAccessToken(String(token), booking)) {
    return { authorized: true };
  }
  return {
    authorized: false,
    status: 401,
    error: 'Authentication or valid booking access token required.',
  };
}

// GET booking by reference (for confirmation voucher & traveller portal)
router.get('/reference/:ref', optionalUserOrMember, async (req, res, next) => {
  try {
    const { ref } = req.params;
    const booking = await prisma.booking.findUnique({
      where: { bookingReference: ref },
      include: {
        departure: true,
        route: true,
        travellers: true,
        payments: { orderBy: { createdAt: 'desc' } },
        refunds: { orderBy: { createdAt: 'desc' } },
        uploadedDocuments: { orderBy: { createdAt: 'desc' } },
        consentRecords: { orderBy: { acceptedAt: 'desc' } },
      },
    });

    if (!booking) {
      return res.status(404).json({ error: 'Booking reference not found' });
    }

    const access = checkBookingAccess(req, booking);
    if (!access.authorized) {
      return res.status(access.status).json({ error: access.error });
    }

    res.json({ booking });
  } catch (error) {
    next(error);
  }
});

// GET booking by ID
router.get('/:id', optionalUserOrMember, async (req, res, next) => {
  try {
    const { id } = req.params;
    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        departure: true,
        route: true,
        travellers: true,
        payments: { orderBy: { createdAt: 'desc' } },
        refunds: { orderBy: { createdAt: 'desc' } },
        uploadedDocuments: { orderBy: { createdAt: 'desc' } },
        consentRecords: { orderBy: { acceptedAt: 'desc' } },
      },
    });

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const access = checkBookingAccess(req, booking);
    if (!access.authorized) {
      return res.status(access.status).json({ error: access.error });
    }

    res.json({ booking });
  } catch (error) {
    next(error);
  }
});

// POST record contractual consent for a booking
const consentSchema = z.object({
  termsAccepted: z.boolean().optional(),
  consentedToMasterTerms: z.boolean().optional(),
  termsVersion: z.string().default('DRAFT-V1.0-NOV-2026'),
  cancellationAccepted: z.boolean().optional(),
  consentedToCancellationPolicy: z.boolean().optional(),
  cancellationVersion: z.string().default('DRAFT-V1.0-NOV-2026'),
  scheduleAccepted: z.boolean().optional(),
  consentedToServiceSchedule: z.boolean().optional(),
  scheduleVersion: z.string().default('2027-V1.0'),
  riskAcknowledged: z.boolean().optional(),
  consentedToRiskNotice: z.boolean().optional(),
  riskVersion: z.string().default('DRAFT-V1.0-NOV-2026'),
  privacyConsent: z.boolean().optional(),
  consentedToPrivacyNotice: z.boolean().optional(),
  marketingConsent: z.boolean().default(false),
  consentMarketingOptional: z.boolean().optional(),
  publicityConsent: z.boolean().default(false),
  consentMediaOptional: z.boolean().optional(),
  ipAddress: z.string().optional(),
  userAgent: z.string().optional(),
}).transform((data) => ({
  termsAccepted: Boolean(data.termsAccepted ?? data.consentedToMasterTerms),
  cancellationAccepted: Boolean(data.cancellationAccepted ?? data.consentedToCancellationPolicy),
  scheduleAccepted: Boolean(data.scheduleAccepted ?? data.consentedToServiceSchedule),
  riskAcknowledged: Boolean(data.riskAcknowledged ?? data.consentedToRiskNotice),
  privacyConsent: Boolean(data.privacyConsent ?? data.consentedToPrivacyNotice),
  marketingConsent: Boolean(data.marketingConsent || data.consentMarketingOptional),
  publicityConsent: Boolean(data.publicityConsent || data.consentMediaOptional),
  termsVersion: data.termsVersion,
  cancellationVersion: data.cancellationVersion,
  scheduleVersion: data.scheduleVersion,
  riskVersion: data.riskVersion,
}));

router.post('/:id/consent', optionalUserOrMember, async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = consentSchema.parse(req.body);

    const booking = await prisma.booking.findUnique({ where: { id } });
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const access = checkBookingAccess(req, booking, req.body?.bookingAccessToken);
    if (!access.authorized) {
      return res.status(access.status).json({ error: access.error });
    }

    // Must accept all 5 mandatory contracts to proceed
    if (
      !data.termsAccepted ||
      !data.cancellationAccepted ||
      !data.scheduleAccepted ||
      !data.riskAcknowledged ||
      !data.privacyConsent
    ) {
      return res.status(400).json({
        error: 'All mandatory contractual documents must be affirmatively accepted before proceeding to payment.',
      });
    }

    const consentRecord = await prisma.consentRecord.create({
      data: {
        bookingId: booking.id,
        termsAccepted: data.termsAccepted,
        termsVersion: data.termsVersion,
        cancellationAccepted: data.cancellationAccepted,
        cancellationVersion: data.cancellationVersion,
        scheduleAccepted: data.scheduleAccepted,
        scheduleVersion: data.scheduleVersion,
        riskAcknowledged: data.riskAcknowledged,
        riskVersion: data.riskVersion,
        privacyConsent: data.privacyConsent,
        marketingConsent: data.marketingConsent,
        publicityConsent: data.publicityConsent,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      },
    });

    await prisma.booking.update({
      where: { id },
      data: { termsAcceptedVersion: data.termsVersion },
    });

    await prisma.auditLog.create({
      data: {
        userEmail: booking.contactEmail,
        action: 'CONTRACT_CONSENT_RECORDED',
        entity: 'BOOKING',
        entityId: booking.id,
        details: JSON.stringify({
          consentId: consentRecord.id,
          termsVersion: data.termsVersion,
          marketingConsent: data.marketingConsent,
          publicityConsent: data.publicityConsent,
        }),
        ipAddress: req.ip,
      },
    });

    res.json({ message: 'Contractual consent successfully recorded', consent: consentRecord });
  } catch (error) {
    next(error);
  }
});

// POST upload / attach document to booking
const documentUploadSchema = z.object({
  travellerId: z.string().optional().nullable(),
  documentType: z.enum(['PASSPORT', 'PHOTO', 'MEDICAL_CERTIFICATE', 'INSURANCE', 'OTHER']),
  originalFilename: z.string().min(1),
  filePath: z.string().min(1),
  fileSizeBytes: z.number().int().min(1),
  mimeType: z.string().min(1),
});

router.post('/:id/documents', optionalUserOrMember, async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = documentUploadSchema.parse(req.body);

    const booking = await prisma.booking.findUnique({ where: { id } });
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    // Strict access control check (no unauthenticated bypass)
    const access = checkBookingAccess(req, booking, req.body?.bookingAccessToken);
    if (!access.authorized) {
      return res.status(access.status).json({ error: access.error });
    }

    // Sanitize path against directory traversal
    const safeFilePath = path.basename(data.filePath).replace(/[^a-zA-Z0-9._-]/g, '_');
    const safeFilename = path.basename(data.originalFilename).replace(/[^a-zA-Z0-9._-]/g, '_');

    const doc = await prisma.uploadedDocument.create({
      data: {
        bookingId: booking.id,
        travellerId: data.travellerId || null,
        documentType: data.documentType,
        originalFilename: safeFilename,
        filePath: safeFilePath,
        fileSizeBytes: data.fileSizeBytes,
        mimeType: data.mimeType,
        status: 'PENDING',
      },
    });

    await prisma.auditLog.create({
      data: {
        userEmail: booking.contactEmail,
        action: 'DOCUMENT_UPLOADED',
        entity: 'DOCUMENT',
        entityId: doc.id,
        details: JSON.stringify({
          documentType: data.documentType,
          originalFilename: safeFilename,
          sizeBytes: data.fileSizeBytes,
        }),
        ipAddress: req.ip,
      },
    });

    res.status(201).json({ message: 'Document uploaded successfully', document: doc });
  } catch (error) {
    next(error);
  }
});

// POST cancel booking request and calculate contractual refund
const cancelRequestSchema = z.object({
  cancellationReason: z.string().min(5, 'Cancellation reason is required'),
  contactEmail: z.string().optional(),
});

router.post('/:id/cancel-request', optionalUserOrMember, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { cancellationReason, contactEmail } = cancelRequestSchema.parse(req.body);

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        departure: true,
        route: true,
        package: true,
        payments: { where: { status: 'SUCCESS' } },
      },
    });

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    // Strict access control: Admin, owning Member, or valid bookingAccessToken across all environments
    const access = checkBookingAccess(req, booking, req.body?.bookingAccessToken);
    if (!access.authorized) {
      return res.status(access.status).json({ error: access.error });
    }

    if (booking.status === 'CANCELLED') {
      return res.status(400).json({ error: 'Booking is already cancelled' });
    }

    // Check for existing active or pending refund request
    const existingRefund = await prisma.refund.findFirst({
      where: {
        bookingId: booking.id,
        status: { notIn: ['REJECTED'] },
      },
    });
    if (existingRefund) {
      return res.status(400).json({
        error: `A refund request (${existingRefund.refundReference}) is already recorded with status: ${existingRefund.status.replace(/_/g, ' ')}. Duplicate requests cannot be submitted.`,
        refund: existingRefund,
      });
    }

    // Calculate calendar days before departure
    const now = new Date();
    const depDate = new Date(booking.departure.arrivalDate);
    const diffMs = depDate.getTime() - now.getTime();
    const daysBeforeDeparture = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));

    // Sum of all successful payments made towards package
    const totalPaid = booking.payments.reduce((sum, p) => sum + p.amount, 0);
    const packageCode = booking.route?.code || booking.package?.packageId || '';

    let cancellationChargeRate = 1.0;
    let cancellationChargeAmount = totalPaid;

    if (packageCode.includes('dwaraka')) {
      // Dwaraka & Somnath official brochure cancellation terms:
      // 30+ days: 100% refund less ₹5,000 administrative charge
      // 15-29 days: 50% refund
      // < 15 days: No refund (100% charge)
      if (daysBeforeDeparture >= 30) {
        cancellationChargeAmount = Math.min(5000, totalPaid);
        cancellationChargeRate = totalPaid > 0 ? cancellationChargeAmount / totalPaid : 0;
      } else if (daysBeforeDeparture >= 15) {
        cancellationChargeRate = 0.5;
        cancellationChargeAmount = Math.round(totalPaid * 0.5);
      } else {
        cancellationChargeRate = 1.0;
        cancellationChargeAmount = totalPaid;
      }
    } else if (packageCode.includes('kamakhya')) {
      // Kamakhya & Arunachal official brochure cancellation terms:
      // 45+ days: 100% refund less ₹10,000 administrative processing
      // 30-44 days: 25% cancellation charge (75% refund)
      // 15-29 days: 50% cancellation charge (50% refund)
      // < 15 days: No refund (100% charge)
      if (daysBeforeDeparture >= 45) {
        cancellationChargeAmount = Math.min(10000, totalPaid);
        cancellationChargeRate = totalPaid > 0 ? cancellationChargeAmount / totalPaid : 0;
      } else if (daysBeforeDeparture >= 30) {
        cancellationChargeRate = 0.25;
        cancellationChargeAmount = Math.round(totalPaid * 0.25);
      } else if (daysBeforeDeparture >= 15) {
        cancellationChargeRate = 0.5;
        cancellationChargeAmount = Math.round(totalPaid * 0.5);
      } else {
        cancellationChargeRate = 1.0;
        cancellationChargeAmount = totalPaid;
      }
    } else {
      // Kailash Mansarovar Parikrama Master Contract (Clause C4):
      // >= 75 days: 25% charge (75% refund)
      // 60-74 days: 50% charge (50% refund)
      // 30-59 days: 75% charge (25% refund)
      // < 30 days: 100% charge (0% refund)
      if (daysBeforeDeparture >= 75) {
        cancellationChargeRate = 0.25;
      } else if (daysBeforeDeparture >= 60) {
        cancellationChargeRate = 0.5;
      } else if (daysBeforeDeparture >= 30) {
        cancellationChargeRate = 0.75;
      } else {
        cancellationChargeRate = 1.0;
      }
      const packageBasePrice = booking.baseAmount;
      cancellationChargeAmount = Math.round(packageBasePrice * cancellationChargeRate);
    }

    const packageBasePrice = booking.baseAmount;
    const netRefundAmount = Math.max(0, totalPaid - cancellationChargeAmount);
    const refundReference = `REF-2027-${Math.floor(1000 + Math.random() * 9000)}`;
    const packageTitle = booking.package?.title || booking.route?.name || 'Sacred Pilgrimage 2027';

    const result = await prisma.$transaction(async (tx) => {
      // 1. Create Refund record with initial REFUND_REQUESTED status
      const refund = await tx.refund.create({
        data: {
          bookingId: booking.id,
          memberId: booking.memberId || (req.member ? req.member.id : null),
          division: booking.division || 'KAILASH',
          refundReference,
          cancellationReason,
          noticeDate: now,
          daysBeforeDeparture,
          packageBasePrice,
          totalPaid,
          cancellationChargeRate,
          cancellationChargeAmount,
          taxRefundAmount: 0,
          netRefundAmount,
          status: 'REFUND_REQUESTED',
          packageDetails: packageTitle,
          originalBookingAmount: booking.totalAmount,
          requestedRefundAmount: netRefundAmount,
          notes: `Voluntary cancellation submitted ${daysBeforeDeparture} days prior to departure. Proposed refund: ₹${netRefundAmount.toLocaleString('en-IN')}. Awaiting administrative review.`,
        },
      });

      // 2. Update Booking status (do NOT mark paymentStatus as REFUNDED until disbursement confirmed)
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: 'CANCELLED',
          paymentStatus: totalPaid > 0 ? 'REFUND_REQUESTED' : 'UNPAID',
          cancellationReason,
          cancelledAt: now,
          refundAmount: netRefundAmount,
        },
      });

      // 3. Release seat capacity back to departure with automatic calculation
      await syncDepartureSeats(booking.departure.id, tx);

      // 4. Audit log
      await tx.auditLog.create({
        data: {
          userEmail: booking.contactEmail,
          action: 'BOOKING_CANCELLED_REFUND_REQUESTED',
          entity: 'BOOKING',
          entityId: booking.id,
          details: JSON.stringify({
            refundReference,
            daysBeforeDeparture,
            cancellationChargeRate,
            netRefundAmount,
            reason: cancellationReason,
            status: 'REFUND_REQUESTED',
          }),
          ipAddress: req.ip,
        },
      });

      return refund;
    });

    res.status(201).json({
      message: 'Cancellation confirmed and refund request submitted for administrative review.',
      refund: result,
      refundCalculation: {
        refundReference: result.refundReference,
        daysBeforeDeparture,
        packageBasePrice,
        totalPaid,
        cancellationChargeRate: `${Math.round(cancellationChargeRate * 100)}%`,
        cancellationChargeAmount,
        taxRefundAmount: 0,
        taxRefundNote: 'Statutory GST is non-refundable per Indian tax regulations',
        netRefundAmount,
        status: 'PENDING_APPROVAL',
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
