import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { createClerkClient } from '@clerk/backend';
import prisma from '../prisma.js';
import { authenticateToken, requireAdmin, requireRole } from '../middleware/auth.js';
import { executeScheduledAccountDeletions } from '../services/accountDeletionWorker.js';
import { syncDepartureSeats } from '../services/departureSeats.service.js';
import { resolveDivision, getRequestedDivision } from '../utils/division.js';
import {
  generateNextBookingReference,
  resolveOptionCode,
  resolveBatchCode,
  withUniqueBookingRetry,
} from '../utils/bookingReference.js';
import { sendBookingNotificationEmails } from '../services/email.service.js';
import {
  computeBookingFinancialSummary,
  computeBookingDocumentSummary,
} from '../utils/whatsappSummary.js';

const router = Router();

// Apply auth to all admin endpoints
router.use(authenticateToken);
router.use(requireAdmin);

// 1. GET Dashboard Metrics Overview (Calculated strictly from live DB records, scoped by division)
router.get('/dashboard-stats', async (req, res, next) => {
  try {
    const division = resolveDivision(req, 'KAILASH');

    const totalBookings = await prisma.booking.count({ where: { division } });
    const newBookings = await prisma.booking.count({ where: { division, status: 'PENDING' } });
    const confirmedBookings = await prisma.booking.count({ where: { division, status: 'CONFIRMED' } });
    const pendingBookings = await prisma.booking.count({ where: { division, status: 'PENDING' } });
    const cancelledBookings = await prisma.booking.count({ where: { division, status: 'CANCELLED' } });

    // Total registered devotees: count of registered travellers in this division
    const totalTravellers = await prisma.traveller.count({
      where: { booking: { division } },
    });
    const totalMembers = await prisma.member.count({
      where: { status: { not: 'DELETED' } },
    });

    // Total amount collected: sum of all successful payments in this division
    const successfulPayments = await prisma.payment.findMany({
      where: { division, status: 'SUCCESS' },
      select: { amount: true },
    });
    const totalAmountCollected = successfulPayments.reduce((sum, p) => sum + p.amount, 0);

    // Pending payments: for non-cancelled bookings in this division
    const activeBookings = await prisma.booking.findMany({
      where: { division, status: { not: 'CANCELLED' } },
      include: {
        payments: {
          where: { status: 'SUCCESS' },
          select: { amount: true },
        },
      },
    });

    let pendingPaymentsAmount = 0;
    for (const b of activeBookings) {
      const paid = b.payments.reduce((sum, p) => sum + p.amount, 0);
      const diff = b.totalAmount - paid;
      if (diff > 0) {
        pendingPaymentsAmount += diff;
      }
    }

    // Refunds processed: sum of processed/completed refunds in this division
    const processedRefunds = await prisma.refund.findMany({
      where: { division, status: { in: ['PROCESSED', 'REFUND_COMPLETED'] } },
      select: { netRefundAmount: true },
    });
    const refundsProcessed = processedRefunds.reduce((sum, r) => sum + r.netRefundAmount, 0);

    // Departures & occupancy for this division
    const departures = await prisma.departure.findMany({
      where: { division },
      orderBy: { batchNumber: 'asc' },
    });
    const totalCapacity = departures.reduce((sum, d) => sum + d.totalCapacity, 0);
    const totalBookedSeats = departures.reduce((sum, d) => sum + d.bookedSeats, 0);
    const occupancyRate = totalCapacity > 0 ? Math.round((totalBookedSeats / totalCapacity) * 100) : 0;

    // Enquiries
    const totalEnquiries = await prisma.enquiry.count();
    const newEnquiries = await prisma.enquiry.count({ where: { status: 'NEW' } });

    // Pending document/yatri verifications count
    const pendingVerificationsCount = await prisma.traveller.count({
      where: { docVerificationStatus: 'PENDING', booking: { division } },
    });

    // Recent Bookings (up to 6)
    const recentBookings = await prisma.booking.findMany({
      where: { division },
      take: 6,
      orderBy: { createdAt: 'desc' },
      include: {
        departure: true,
        route: true,
        payments: true,
      },
    });

    // Recent Payments (up to 6)
    const recentPayments = await prisma.payment.findMany({
      where: { division },
      take: 6,
      orderBy: { createdAt: 'desc' },
      include: {
        booking: {
          select: {
            id: true,
            bookingReference: true,
            contactName: true,
            contactPhone: true,
          },
        },
      },
    });

    // Recent Enquiries (up to 5)
    const recentEnquiries = await prisma.enquiry.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
    });

    // Recent Audit Logs (up to 6)
    const recentAuditLogs = await prisma.auditLog.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      stats: {
        totalBookings,
        newBookings,
        confirmedBookings,
        pendingBookings,
        cancelledBookings,
        totalRegisteredDevotees: totalTravellers,
        totalTravellers,
        totalMembers,
        totalAmountCollected,
        pendingPaymentsAmount,
        refundsProcessed,
        totalCapacity,
        totalBookedSeats,
        occupancyRate,
        totalEnquiries,
        newEnquiries,
        pendingVerificationsCount,
      },
      recentBookings,
      recentPayments,
      recentEnquiries,
      recentAuditLogs,
      upcomingDepartures: departures.slice(0, 4),
    });
  } catch (error) {
    next(error);
  }
});

// 1B. Division Packages / Yatras / Retreats Management
router.get('/packages', async (req, res, next) => {
  try {
    const division = resolveDivision(req, 'KAILASH');
    const packages = await prisma.package.findMany({
      where: { division },
      include: {
        routes: { select: { id: true, code: true, name: true, startingFromInr: true } },
        departures: { orderBy: { batchNumber: 'asc' } },
        _count: { select: { bookings: true, departures: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ packages });
  } catch (error) {
    next(error);
  }
});

const createPackageSchema = z.object({
  title: z.string().min(3, 'Programme / Yatra title is required'),
  subtitle: z.string().optional().nullable(),
  destination: z.string().min(2, 'Destination is required'),
  duration: z.string().min(2, 'Duration is required (e.g. 5 Days / 4 Nights)'),
  description: z.string().min(5, 'Description is required'),
  startingPriceInr: z.number().int().nonnegative(),
  status: z.enum(['AVAILABLE', 'CLOSED', 'DRAFT']).default('AVAILABLE'),
  division: z.enum(['KAILASH', 'NEW_YATRAS', 'RETREATS']).optional(),
});

router.post('/packages', async (req, res, next) => {
  try {
    const division = resolveDivision(req, 'KAILASH');
    const data = createPackageSchema.parse(req.body);
    const targetDivision = data.division || division;

    const slugBase = data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const uniqueSuffix = Math.floor(1000 + Math.random() * 9000);
    const slug = `${slugBase}-${uniqueSuffix}`;

    const created = await prisma.$transaction(async (tx) => {
      const pkg = await tx.package.create({
        data: {
          packageId: slug,
          title: data.title.trim(),
          slug,
          subtitle: data.subtitle || '',
          destination: data.destination.trim(),
          duration: data.duration.trim(),
          description: data.description.trim(),
          startingPriceInr: data.startingPriceInr,
          pricingDetails: JSON.stringify({ indian: data.startingPriceInr, foreign: data.startingPriceInr }),
          taxConfig: JSON.stringify({ gstPercentage: 5 }),
          accommodation: JSON.stringify([]),
          dayItinerary: JSON.stringify([]),
          inclusions: JSON.stringify([]),
          exclusions: JSON.stringify([]),
          cancellationPolicy: JSON.stringify([]),
          paymentTerms: JSON.stringify({ depositRequired: 25000 }),
          status: data.status,
          division: targetDivision,
        },
      });

      const maxRoute = await tx.route.aggregate({ _max: { routeNumber: true } });
      const nextRouteNumber = (maxRoute._max.routeNumber || 0) + 1;

      const route = await tx.route.create({
        data: {
          routeNumber: nextRouteNumber,
          name: data.title.trim(),
          code: slug,
          approachType: targetDivision === 'RETREATS' ? 'RETREAT_PROGRAMME' : 'YATRA_ROUTE',
          titleTag: data.title.trim(),
          durationDays: parseInt(data.duration, 10) || 5,
          description: data.description.trim(),
          highlights: JSON.stringify([]),
          itinerary: JSON.stringify([]),
          startingFromInr: data.startingPriceInr,
          image: '/images/kailash-hero.jpg',
          division: targetDivision,
          packageId: pkg.id,
          pricingTiers: {
            create: [
              {
                passportType: 'INDIAN',
                basePrice: data.startingPriceInr,
                currency: 'INR',
                gstPercentage: 5.0,
                depositRequired: Math.min(25000, data.startingPriceInr),
              },
              {
                passportType: 'FOREIGN',
                basePrice: data.startingPriceInr,
                currency: 'INR',
                gstPercentage: 0.0,
                depositRequired: Math.min(25000, data.startingPriceInr),
              },
            ],
          },
        },
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: req.user.email,
          action: 'DIVISION_PACKAGE_CREATED',
          entity: 'PACKAGE',
          entityId: pkg.id,
          details: JSON.stringify({ title: pkg.title, division: targetDivision }),
        },
      });

      return { pkg, route };
    });

    res.status(201).json({
      message: `${targetDivision === 'RETREATS' ? 'Retreat programme' : 'Yatra'} created successfully`,
      package: created.pkg,
      route: created.route,
    });
  } catch (error) {
    next(error);
  }
});

router.put('/packages/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const requestedDiv = getRequestedDivision(req);
    const existing = await prisma.package.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Programme not found' });
    }
    if (requestedDiv && existing.division !== requestedDiv) {
      return res.status(403).json({ error: 'Cross-division access denied.' });
    }
    const data = createPackageSchema.partial().parse(req.body);
    const updated = await prisma.package.update({
      where: { id },
      data: {
        ...(data.title !== undefined && { title: data.title.trim() }),
        ...(data.subtitle !== undefined && { subtitle: data.subtitle }),
        ...(data.destination !== undefined && { destination: data.destination.trim() }),
        ...(data.duration !== undefined && { duration: data.duration.trim() }),
        ...(data.description !== undefined && { description: data.description.trim() }),
        ...(data.startingPriceInr !== undefined && { startingPriceInr: data.startingPriceInr }),
        ...(data.status !== undefined && { status: data.status }),
      },
    });
    res.json({ message: 'Programme updated successfully', package: updated });
  } catch (error) {
    next(error);
  }
});

// 2. Departures Management (Scoped by division)
router.get('/departures', async (req, res, next) => {
  try {
    const division = resolveDivision(req, 'KAILASH');
    const rawDepartures = await prisma.departure.findMany({
      where: { division },
      orderBy: { batchNumber: 'asc' },
      include: {
        package: { select: { id: true, title: true, packageId: true } },
        bookings: {
          where: {
            status: { notIn: ['CANCELLED', 'REJECTED', 'EXPIRED'] },
            paymentStatus: { notIn: ['REJECTED'] },
          },
          select: {
            id: true,
            totalTravellers: true,
            bookingSource: true,
            status: true,
            paymentStatus: true,
          },
        },
      },
    });

    const departures = await Promise.all(
      rawDepartures.map(async (dep) => {
        let websiteBookedSeats = 0;
        let manualBookedSeats = 0;

        for (const b of dep.bookings) {
          const count = Number(b.totalTravellers) || 1;
          const src = (b.bookingSource || 'WEBSITE').toUpperCase();
          if (src === 'MANUAL' || src === 'ADMIN' || src === 'PHONE' || src === 'WHATSAPP' || src === 'OFFLINE') {
            manualBookedSeats += count;
          } else {
            websiteBookedSeats += count;
          }
        }

        const totalBooked = websiteBookedSeats + manualBookedSeats;
        const availableSeats = Math.max(0, dep.totalCapacity - totalBooked);

        // Keep database synchronized if drifted
        if (dep.bookedSeats !== totalBooked) {
          await prisma.departure.update({
            where: { id: dep.id },
            data: { bookedSeats: totalBooked },
          });
        }

        const { bookings, ...rest } = dep;
        return {
          ...rest,
          bookedSeats: totalBooked,
          availableSeats,
          websiteBookedSeats,
          manualBookedSeats,
          _count: {
            bookings: dep.bookings.length,
          },
        };
      })
    );

    res.json({ departures });
  } catch (error) {
    next(error);
  }
});

const createDepartureSchema = z.object({
  name: z.string().min(2, 'Batch / Schedule name is required'),
  packageId: z.string().optional().nullable(),
  arrivalDate: z.string().min(4, 'Start date is required'),
  departureDate: z.string().min(4, 'End date is required'),
  totalCapacity: z.number().int().min(1, 'Capacity must be at least 1'),
  isFullMoon: z.boolean().optional().default(false),
  status: z.enum(['AVAILABLE', 'LIMITED', 'FULL', 'CLOSED']).optional().default('AVAILABLE'),
  description: z.string().optional().nullable(),
  division: z.enum(['KAILASH', 'NEW_YATRAS', 'RETREATS']).optional(),
});

router.post('/departures', async (req, res, next) => {
  try {
    const requestedDiv = resolveDivision(req, 'KAILASH');
    const data = createDepartureSchema.parse(req.body);
    const targetDivision = data.division || requestedDiv;

    if (data.packageId) {
      const pkg = await prisma.package.findUnique({ where: { id: data.packageId } });
      if (!pkg) {
        return res.status(404).json({ error: 'Selected programme/package not found' });
      }
      if (pkg.division !== targetDivision) {
        return res.status(403).json({ error: 'Selected programme belongs to a different division.' });
      }
    }

    const start = new Date(data.arrivalDate);
    const end = new Date(data.departureDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ error: 'Valid start and end dates are required.' });
    }
    const totalDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);

    const maxBatch = await prisma.departure.aggregate({ _max: { batchNumber: true } });
    const nextBatchNumber = (maxBatch._max.batchNumber || 0) + 1;
    const slugBase = data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    const slug = `${slugBase}-${nextBatchNumber}-${Date.now().toString().slice(-4)}`;

    const created = await prisma.departure.create({
      data: {
        batchNumber: nextBatchNumber,
        name: data.name.trim(),
        slug,
        arrivalDate: start,
        departureDate: end,
        totalDays,
        isFullMoon: data.isFullMoon,
        totalCapacity: data.totalCapacity,
        bookedSeats: 0,
        status: data.status,
        description: data.description || null,
        packageId: data.packageId || null,
        division: targetDivision,
      },
      include: {
        package: { select: { id: true, title: true, packageId: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'DEPARTURE_CREATED',
        entity: 'DEPARTURE',
        entityId: created.id,
        details: JSON.stringify({ name: created.name, division: targetDivision, totalCapacity: created.totalCapacity }),
      },
    });

    res.status(201).json({
      message: 'Departure schedule created successfully',
      departure: {
        ...created,
        availableSeats: created.totalCapacity,
        websiteBookedSeats: 0,
        manualBookedSeats: 0,
      },
    });
  } catch (error) {
    next(error);
  }
});

const updateDepartureSchema = z.object({
  name: z.string().optional(),
  totalCapacity: z.number().int().min(1).optional(),
  status: z.enum(['AVAILABLE', 'FAST_FILLING', 'SOLD_OUT', 'LIMITED', 'FULL', 'CLOSED']).optional(),
  isFullMoon: z.boolean().optional(),
  description: z.string().optional().nullable(),
});

router.put('/departures/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const requestedDiv = getRequestedDivision(req);
    const data = updateDepartureSchema.parse(req.body);

    const existing = await prisma.departure.findUnique({
      where: { id },
      include: {
        bookings: {
          where: {
            status: { notIn: ['CANCELLED', 'REJECTED', 'EXPIRED'] },
            paymentStatus: { notIn: ['REJECTED'] },
          },
          select: { totalTravellers: true },
        },
      },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Departure not found' });
    }
    if (requestedDiv && existing.division !== requestedDiv) {
      return res.status(403).json({ error: 'Cross-division access denied for this departure.' });
    }

    const currentBooked = existing.bookings.reduce((sum, b) => sum + (b.totalTravellers || 1), 0);

    // Validation: prevent setting capacity lower than already allocated/booked seats
    if (data.totalCapacity !== undefined && data.totalCapacity < currentBooked) {
      return res.status(400).json({
        error: `Total capacity cannot be less than current allocated seats (${currentBooked}). Cannot reduce to ${data.totalCapacity}.`,
      });
    }

    const updated = await prisma.departure.update({
      where: { id },
      data,
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'DEPARTURE_UPDATED',
        entity: 'DEPARTURE',
        entityId: id,
        details: JSON.stringify(data),
      },
    });

    const synced = await syncDepartureSeats(id);

    res.json({ message: 'Departure updated successfully', departure: synced || updated });
  } catch (error) {
    next(error);
  }
});

// Manual Booking Schema
const createManualBookingSchema = z.object({
  contactName: z.string().min(2, 'Customer Full Name is required'),
  contactEmail: z.string().email('Valid email address is required'),
  contactPhone: z.string().min(8, 'Valid mobile number is required'),
  packageId: z.string().optional().nullable(),
  departureId: z.string().min(1, 'Departure batch is required'),
  routeId: z.string().optional().nullable(),
  division: z.enum(['KAILASH', 'NEW_YATRAS', 'RETREATS']).optional(),
  passportType: z.enum(['INDIAN', 'FOREIGN']).default('INDIAN'),
  totalTravellers: z.number().int().min(1).default(1),
  travellers: z.array(z.object({
    fullName: z.string().min(2, 'Traveller legal name is required'),
    age: z.number().int().min(1).max(99).optional().nullable(),
    gender: z.string().optional().nullable(),
    passportNumber: z.string().optional().nullable(),
    nationality: z.string().optional().nullable(),
    dietaryPreference: z.string().optional().nullable(),
    emergencyContactName: z.string().optional().nullable(),
    emergencyContactPhone: z.string().optional().nullable(),
  })).optional(),
  totalAmount: z.number().int().nonnegative().optional(),
  paidAmount: z.number().int().nonnegative().default(0),
  paymentMethod: z.string().default('OFFLINE'),
  paymentStatus: z.enum(['UNPAID', 'PARTIALLY_PAID', 'PAID', 'PENDING_VERIFICATION']).default('PAID'),
  bookingStatus: z.enum(['CONFIRMED', 'PENDING', 'PENDING_CONFIRMATION']).default('CONFIRMED'),
  bookingSource: z.enum(['MANUAL', 'ADMIN', 'PHONE', 'WHATSAPP', 'OFFLINE']).default('MANUAL'),
  paymentReference: z.string().optional().nullable(),
  internalNotes: z.string().optional().nullable(),
});

// POST /api/admin/bookings - Create Manual Booking
router.post('/bookings', async (req, res, next) => {
  try {
    const requestedDiv = getRequestedDivision(req);
    const data = createManualBookingSchema.parse(req.body);

    const result = await withUniqueBookingRetry(() => prisma.$transaction(async (tx) => {
      // 1. Verify departure capacity
      const departure = await tx.departure.findUnique({
        where: { id: data.departureId },
      });
      if (!departure) {
        throw new Error('Selected departure batch not found');
      }

      const targetDivision = departure.division || data.division || requestedDiv || 'KAILASH';
      if (requestedDiv && departure.division !== requestedDiv) {
        const err = new Error(`Cross-division access denied: departure belongs to ${departure.division}`);
        err.statusCode = 403;
        throw err;
      }
      if (data.division && data.division !== departure.division) {
        const err = new Error(`Division mismatch: departure belongs to ${departure.division}`);
        err.statusCode = 400;
        throw err;
      }

      const travellersCount = Math.max(1, data.travellers?.length || data.totalTravellers || 1);
      const availableSeats = departure.totalCapacity - departure.bookedSeats;
      if (availableSeats < travellersCount) {
        const err = new Error(`Insufficient seats available in departure batch ${departure.name}. Only ${availableSeats} seat(s) remaining.`);
        err.statusCode = 400;
        throw err;
      }

      // Resolve packageId & routeId
      const resolvedPackageId = data.packageId || departure.packageId || null;
      let resolvedRouteId = data.routeId;
      if (!resolvedRouteId && resolvedPackageId) {
        const pkgRoute = await tx.route.findFirst({ where: { packageId: resolvedPackageId } });
        if (pkgRoute) resolvedRouteId = pkgRoute.id;
      }
      if (!resolvedRouteId) {
        const divRoute = await tx.route.findFirst({ where: { division: targetDivision } });
        if (divRoute) resolvedRouteId = divRoute.id;
      }
      if (!resolvedRouteId) {
        throw new Error('Route or programme option is required for this booking.');
      }

      // 2. Pricing
      let totalAmount = data.totalAmount;
      let baseAmount = totalAmount || 0;
      let gstAmount = 0;
      let currency = 'INR';

      if (!totalAmount) {
        const pricingTier = await tx.pricingTier.findFirst({
          where: {
            OR: [
              { routeId: resolvedRouteId, passportType: data.passportType },
              { route: { code: resolvedRouteId }, passportType: data.passportType },
            ],
          },
        });
        if (pricingTier) {
          baseAmount = pricingTier.basePrice * travellersCount;
          gstAmount = data.passportType === 'INDIAN' ? Math.round(baseAmount * (pricingTier.gstPercentage / 100)) : 0;
          totalAmount = baseAmount + gstAmount;
          currency = pricingTier.currency || 'INR';
        } else {
          baseAmount = 350000 * travellersCount;
          gstAmount = Math.round(baseAmount * 0.05);
          totalAmount = baseAmount + gstAmount;
        }
      }

      // 3. Unique sequential reference: SY2027<Option><Batch><Seq3>
      const selectedRoute = resolvedRouteId
        ? await tx.route.findUnique({ where: { id: resolvedRouteId } })
        : null;
      const bookingReference = await generateNextBookingReference(
        tx,
        resolveOptionCode(selectedRoute),
        resolveBatchCode(departure)
      );

      // 5. Match devotee if registered
      let matchedMemberId = null;
      if (data.contactEmail) {
        const existingMember = await tx.member.findUnique({
          where: { email: data.contactEmail.toLowerCase().trim() },
        });
        if (existingMember) matchedMemberId = existingMember.id;
      }

      const travellersList = data.travellers && data.travellers.length > 0
        ? data.travellers
        : [{
            fullName: data.contactName,
            age: 40,
            gender: 'MALE',
            nationality: 'Indian',
            passportNumber: 'NOT_PROVIDED',
          }];

      const booking = await tx.booking.create({
        data: {
          bookingReference,
          division: targetDivision,
          departureId: data.departureId,
          routeId: resolvedRouteId,
          packageId: resolvedPackageId,
          passportType: data.passportType,
          contactName: data.contactName,
          contactEmail: data.contactEmail.toLowerCase().trim(),
          contactPhone: data.contactPhone,
          totalTravellers: travellersCount,
          baseAmount,
          gstAmount,
          supplementAmount: 0,
          totalAmount,
          currency,
          status: data.bookingStatus || 'CONFIRMED',
          paymentStatus: data.paymentStatus || (data.paidAmount >= totalAmount ? 'PAID' : data.paidAmount > 0 ? 'PARTIALLY_PAID' : 'UNPAID'),
          paymentMethod: data.paymentMethod || 'OFFLINE',
          bookingSource: data.bookingSource || 'MANUAL',
          internalNotes: data.internalNotes || '',
          memberId: matchedMemberId,
          travellers: {
            create: travellersList.map((t, idx) => ({
              fullName: t.fullName,
              passportNumber: t.passportNumber || 'PENDING_DOCUMENTATION',
              nationality: t.nationality || (data.passportType === 'INDIAN' ? 'Indian' : 'Foreign'),
              age: t.age || 40,
              gender: t.gender || 'MALE',
              dietaryPreference: t.dietaryPreference || 'PURE_VEGETARIAN',
              emergencyContactName: t.emergencyContactName || data.contactName,
              emergencyContactPhone: t.emergencyContactPhone || data.contactPhone,
              isPrimary: idx === 0,
            })),
          },
        },
        include: {
          departure: true,
          route: true,
          travellers: true,
        },
      });

      // 6. Record payment if paidAmount > 0
      if (data.paidAmount > 0) {
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            division: targetDivision,
            transactionId: data.paymentReference || `MANUAL-${bookingReference}`,
            paymentMethod: data.paymentMethod || 'OFFLINE',
            paymentMode: 'BANK_TRANSFER',
            installmentType: data.paidAmount >= totalAmount ? 'FULL' : 'REGISTRATION',
            amount: data.paidAmount,
            currency,
            status: 'SUCCESS',
            adminNotes: `Manual payment recorded by ${req.user.email}. Ref: ${data.paymentReference || 'N/A'}`,
          },
        });
      }

      // 7. Synchronize departure seats
      await syncDepartureSeats(departure.id, tx);

      // 8. Audit log
      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: req.user.email,
          action: 'MANUAL_BOOKING_CREATED',
          entity: 'BOOKING',
          entityId: booking.id,
          details: JSON.stringify({
            bookingReference,
            departureId: departure.id,
            travellersCount,
            bookingSource: data.bookingSource || 'MANUAL',
          }),
        },
      });

      return booking;
    }));

    await sendBookingNotificationEmails(result.id, {
      eventType: 'BOOKING_ACKNOWLEDGEMENT',
      eventKey: 'MANUAL_INITIAL',
    }).catch(() => {});

    res.status(201).json({ message: 'Manual booking created successfully', booking: result });
  } catch (error) {
    next(error);
  }
});

// PUT /api/admin/bookings/:id - Edit Booking Details
router.put('/bookings/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      contactName,
      contactEmail,
      contactPhone,
      departureId,
      totalTravellers,
      travellers,
      status,
      paymentStatus,
      internalNotes,
    } = req.body;

    const existing = await prisma.booking.findUnique({
      where: { id },
      include: { departure: true, travellers: true },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const oldDepartureId = existing.departureId;
    const targetDepartureId = departureId || oldDepartureId;
    const newTravellerCount = totalTravellers !== undefined ? totalTravellers : (travellers?.length || existing.totalTravellers);

    // If moving to new departure or increasing travellers, check capacity
    if (targetDepartureId !== oldDepartureId || newTravellerCount > existing.totalTravellers) {
      const targetDep = await prisma.departure.findUnique({ where: { id: targetDepartureId } });
      if (!targetDep) {
        return res.status(404).json({ error: 'Target departure batch not found' });
      }
      const additionalSeats = targetDepartureId === oldDepartureId
        ? newTravellerCount - existing.totalTravellers
        : newTravellerCount;
      const available = targetDep.totalCapacity - targetDep.bookedSeats;
      if (available < additionalSeats) {
        return res.status(400).json({
          error: `Insufficient seats in departure batch ${targetDep.name}. Only ${available} seat(s) remaining.`,
        });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id },
        data: {
          ...(contactName && { contactName }),
          ...(contactEmail && { contactEmail: contactEmail.toLowerCase().trim() }),
          ...(contactPhone && { contactPhone }),
          ...(departureId && { departureId }),
          ...(totalTravellers !== undefined && { totalTravellers: newTravellerCount }),
          ...(status && { status }),
          ...(paymentStatus && { paymentStatus }),
          ...(internalNotes !== undefined && { internalNotes }),
        },
        include: { departure: true, route: true, travellers: true },
      });

      // Synchronize old and target departures
      await syncDepartureSeats(oldDepartureId, tx);
      if (targetDepartureId !== oldDepartureId) {
        await syncDepartureSeats(targetDepartureId, tx);
      }

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: req.user.email,
          action: 'BOOKING_EDITED_BY_ADMIN',
          entity: 'BOOKING',
          entityId: id,
          details: JSON.stringify({
            changes: req.body,
            previous: { departureId: oldDepartureId, travellers: existing.totalTravellers },
          }),
        },
      });

      return b;
    });

    res.json({ message: 'Booking updated successfully', booking: updated });
  } catch (error) {
    next(error);
  }
});

// POST /api/admin/bookings/:id/cancel - Cancel Booking via Admin
router.post('/bookings/:id/cancel', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: { departure: true },
    });

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    if (booking.status === 'CANCELLED') {
      return res.status(400).json({ error: 'Booking is already cancelled' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancellationReason: reason || 'Cancelled by administrative command',
          cancelledAt: new Date(),
        },
      });

      if (booking.departureId) {
        await syncDepartureSeats(booking.departureId, tx);
      }

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: req.user.email,
          action: 'ADMIN_MANUAL_BOOKING_CANCELLED',
          entity: 'BOOKING',
          entityId: id,
          details: JSON.stringify({ reason: reason || 'Administrative cancellation' }),
        },
      });

      return b;
    });

    res.json({ message: 'Booking cancelled and seats released successfully', booking: updated });
  } catch (error) {
    next(error);
  }
});

// 3. Bookings Management (Filterable, Searchable, with Pagination, Scoped by Division)
router.get('/bookings', async (req, res, next) => {
  try {
    const division = resolveDivision(req, 'KAILASH');
    const { status, departureId, routeId, paymentStatus, search, q, page = '1', limit = '20' } = req.query;

    const where = { division };
    if (status && status !== 'ALL') where.status = String(status);
    if (paymentStatus && paymentStatus !== 'ALL') where.paymentStatus = String(paymentStatus);
    if (departureId && departureId !== 'ALL') where.departureId = String(departureId);
    if (routeId && routeId !== 'ALL') where.routeId = String(routeId);

    const searchTerm = (search || q || '').trim();
    if (searchTerm) {
      where.OR = [
        { bookingReference: { contains: searchTerm } },
        { contactName: { contains: searchTerm } },
        { contactEmail: { contains: searchTerm.toLowerCase() } },
        { contactPhone: { contains: searchTerm } },
        {
          travellers: {
            some: {
              fullName: { contains: searchTerm },
            },
          },
        },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const take = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * take;

    const [total, bookings] = await Promise.all([
      prisma.booking.count({ where }),
      prisma.booking.findMany({
        where,
        include: {
          package: true,
          departure: true,
          route: true,
          travellers: true,
          payments: {
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
    ]);

    res.json({
      bookings,
      total,
      page: pageNum,
      limit: take,
      totalPages: Math.ceil(total / take),
    });
  } catch (error) {
    next(error);
  }
});

// Dedicated Booking Detail: GET /api/admin/bookings/:id
router.get('/bookings/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const requestedDiv = getRequestedDivision(req);

    const booking = await prisma.booking.findFirst({
      where: {
        OR: [{ id }, { bookingReference: id }],
      },
      include: {
        package: true,
        departure: true,
        route: {
          include: {
            pricingTiers: true,
          },
        },
        travellers: {
          include: {
            uploadedDocuments: true,
            documentSubmissions: {
              where: { isCurrentVersion: true },
              include: { reviews: { orderBy: { reviewedAt: 'desc' } } },
            },
          },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
        },
        refunds: {
          orderBy: { createdAt: 'desc' },
        },
        uploadedDocuments: true,
        documentSubmissions: {
          where: { isCurrentVersion: true },
          include: { reviews: { orderBy: { reviewedAt: 'desc' } }, traveller: true },
        },
        consentRecords: true,
        bookingNotes: {
          orderBy: { createdAt: 'desc' },
        },
        whatsAppMessages: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!booking) {
      return res.status(404).json({ error: 'Booking reference not found in database' });
    }
    if (requestedDiv && booking.division !== requestedDiv) {
      return res.status(403).json({ error: 'Cross-division access denied for this booking.' });
    }

    const financialSummary = computeBookingFinancialSummary(booking);
    const documentSummary = computeBookingDocumentSummary(booking);
    const balanceDue = financialSummary.balanceDue;

    res.json({
      booking: {
        ...booking,
        balanceDue,
        financialSummary,
        documentSummary,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Update Booking Status / Payment Status / Notes
const updateBookingStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'PENDING_CONFIRMATION']),
  paymentStatus: z.enum(['UNPAID', 'PARTIALLY_PAID', 'PAID', 'REFUNDED', 'PENDING_VERIFICATION', 'REJECTED']).optional(),
  notes: z.string().optional(),
});

router.put('/bookings/:id/status', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, paymentStatus, notes } = updateBookingStatusSchema.parse(req.body);

    const booking = await prisma.booking.findUnique({ where: { id } });
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: {
        status,
        ...(paymentStatus && { paymentStatus }),
        ...(notes !== undefined && { notes }),
      },
      include: {
        departure: true,
        route: true,
        travellers: true,
      },
    });

    // Automatically recalculate departure seats whenever status changes (e.g. cancelled/confirmed)
    if (updated.departureId) {
      await syncDepartureSeats(updated.departureId);
    }

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'BOOKING_STATUS_CHANGED',
        entity: 'BOOKING',
        entityId: id,
        details: JSON.stringify({ oldStatus: booking.status, newStatus: status, paymentStatus }),
      },
    });

    res.json({ message: 'Booking status updated successfully', booking: updated });
  } catch (error) {
    next(error);
  }
});

// Dedicated Offline Payment Verification Endpoint: PUT /api/admin/bookings/:id/verify-offline-payment
const verifyOfflinePaymentSchema = z.object({
  verifiedAmount: z.number().int().positive().optional(),
  referenceNumber: z.string().optional(),
  notes: z.string().optional(),
});

router.put('/bookings/:id/verify-offline-payment', requireRole('SUPER_ADMIN', 'ADMIN', 'FINANCE'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { verifiedAmount, referenceNumber, notes } = verifyOfflinePaymentSchema.parse(req.body);

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        departure: true,
        route: true,
        travellers: true,
        payments: true,
      },
    });

    if (!booking) {
      return res.status(404).json({ error: 'Target booking not found' });
    }

    if (booking.paymentStatus === 'PAID') {
      return res.status(409).json({ error: 'Offline payment has already been verified and cleared for this booking.' });
    }

    if (booking.paymentStatus === 'REJECTED') {
      return res.status(400).json({ error: 'Rejected payments cannot be verified directly without an authorized correction workflow.' });
    }

    const amountToCredit = verifiedAmount || booking.totalAmount;
    const now = new Date();
    const adminEmail = req.user.email;
    const adminName = req.user.name || adminEmail;
    const refNum = referenceNumber?.trim() || `UTR-${Date.now().toString().slice(-6)}`;
    const receiptNumber = `REC-OFF-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const result = await prisma.$transaction(async (tx) => {
      // Find any existing pending offline payment or create a new successful payment record
      const pendingPayment = await tx.payment.findFirst({
        where: {
          bookingId: booking.id,
          status: 'PENDING_VERIFICATION',
        },
      });

      let paymentRecord;
      if (pendingPayment) {
        paymentRecord = await tx.payment.update({
          where: { id: pendingPayment.id },
          data: {
            status: 'SUCCESS',
            amount: amountToCredit,
            referenceNumber: refNum,
            receiptNumber,
            recordedBy: adminEmail,
            adminNotes: notes || `Offline payment verified by ${adminName}`,
            gatewayResponse: JSON.stringify({
              verifiedAt: now.toISOString(),
              verifiedBy: adminEmail,
              reference: refNum,
            }),
          },
        });
      } else {
        paymentRecord = await tx.payment.create({
          data: {
            bookingId: booking.id,
            transactionId: `TXN-OFF-${Date.now()}`,
            receiptNumber,
            referenceNumber: refNum,
            paymentMethod: 'OFFLINE_BANK_TRANSFER',
            paymentMode: 'BANK_TRANSFER',
            installmentType: amountToCredit >= booking.totalAmount ? 'FULL' : 'REGISTRATION',
            amount: amountToCredit,
            currency: booking.currency || 'INR',
            status: 'SUCCESS',
            recordedBy: adminEmail,
            adminNotes: notes || `Offline payment verified by ${adminName}`,
          },
        });
      }

      // Calculate total successful payments
      const otherSuccessPayments = booking.payments
        .filter((p) => p.status === 'SUCCESS' && p.id !== (pendingPayment?.id || ''))
        .reduce((sum, p) => sum + p.amount, 0);
      const totalPaid = otherSuccessPayments + amountToCredit;

      const newPaymentStatus = totalPaid >= booking.totalAmount ? 'PAID' : 'PARTIALLY_PAID';

      const updatedBooking = await tx.booking.update({
        where: { id },
        data: {
          paymentStatus: newPaymentStatus,
          status: 'CONFIRMED',
          offlinePaymentVerifiedAt: now,
          offlinePaymentVerifiedBy: adminEmail,
          offlinePaymentRejectionReason: null,
        },
        include: {
          departure: true,
          route: true,
          travellers: true,
          payments: true,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: adminEmail,
          action: 'OFFLINE_PAYMENT_VERIFIED',
          entity: 'BOOKING',
          entityId: id,
          details: JSON.stringify({
            bookingReference: booking.bookingReference,
            verifiedAmount: amountToCredit,
            totalPaid,
            newPaymentStatus,
            newBookingStatus: 'CONFIRMED',
            verifiedBy: adminEmail,
          }),
        },
      });

      return { booking: updatedBooking, payment: paymentRecord };
    });

    await sendBookingNotificationEmails(id, {
      eventType: 'PAYMENT_UPDATED',
      eventKey: result.payment?.id || 'OFFLINE_VERIFIED',
    }).catch(() => {});

    res.json({
      message: 'Offline payment verified and booking confirmed successfully',
      booking: result.booking,
      payment: result.payment,
    });
  } catch (error) {
    next(error);
  }
});

// Dedicated Offline Payment Rejection Endpoint: PUT /api/admin/bookings/:id/reject-offline-payment
const rejectOfflinePaymentSchema = z.object({
  rejectionReason: z.string().min(3, 'Rejection reason is required and must be clear'),
  notes: z.string().optional(),
});

router.put('/bookings/:id/reject-offline-payment', requireRole('SUPER_ADMIN', 'ADMIN', 'FINANCE'), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { rejectionReason, notes } = rejectOfflinePaymentSchema.parse(req.body);

    const booking = await prisma.booking.findUnique({
      where: { id },
      include: {
        payments: true,
      },
    });

    if (!booking) {
      return res.status(404).json({ error: 'Target booking not found' });
    }

    const adminEmail = req.user.email;

    const result = await prisma.$transaction(async (tx) => {
      // Mark any pending verification payment as FAILED
      await tx.payment.updateMany({
        where: {
          bookingId: booking.id,
          status: 'PENDING_VERIFICATION',
        },
        data: {
          status: 'FAILED',
          adminNotes: `Rejected by ${adminEmail}: ${rejectionReason}`,
        },
      });

      const updatedBooking = await tx.booking.update({
        where: { id },
        data: {
          paymentStatus: 'REJECTED',
          offlinePaymentRejectionReason: rejectionReason,
          notes: notes ? `${booking.notes ? booking.notes + '\n' : ''}[Offline Payment Rejection]: ${rejectionReason}` : booking.notes,
        },
        include: {
          departure: true,
          route: true,
          travellers: true,
          payments: true,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: adminEmail,
          action: 'OFFLINE_PAYMENT_REJECTED',
          entity: 'BOOKING',
          entityId: id,
          details: JSON.stringify({
            bookingReference: booking.bookingReference,
            rejectionReason,
            rejectedBy: adminEmail,
          }),
        },
      });

      return updatedBooking;
    });

    res.json({
      message: 'Offline payment has been rejected',
      booking: result,
    });
  } catch (error) {
    next(error);
  }
});

// Add Internal Administrative Note to Booking
router.post('/bookings/:id/notes', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { content } = z.object({
      content: z.string().min(1, 'Note content cannot be empty'),
    }).parse(req.body);

    const booking = await prisma.booking.findUnique({ where: { id } });
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const note = await prisma.bookingNote.create({
      data: {
        bookingId: id,
        authorEmail: req.user.email,
        authorName: req.user.name || 'Admin Officer',
        content,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'BOOKING_NOTE_ADDED',
        entity: 'BOOKING_NOTE',
        entityId: note.id,
        details: JSON.stringify({ bookingReference: booking.bookingReference, contentSnippet: content.slice(0, 80) }),
      },
    });

    res.status(201).json({ message: 'Internal note saved successfully', note });
  } catch (error) {
    next(error);
  }
});

// Record WhatsApp Message Sent
router.post('/bookings/:id/whatsapp', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { templateKey, recipientPhone, recipientName, messageContent, providerMsgId, status = 'SENT' } = z.object({
      templateKey: z.string().optional().nullable(),
      recipientPhone: z.string().min(5, 'Valid recipient phone is required'),
      recipientName: z.string().min(1, 'Recipient name is required'),
      messageContent: z.string().min(1, 'Message content is required'),
      providerMsgId: z.string().optional().nullable(),
      status: z.enum(['SENT', 'CLICK_TO_CHAT', 'FAILED', 'DELIVERED']).default('SENT'),
    }).parse(req.body);

    const booking = await prisma.booking.findUnique({ where: { id } });
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const msg = await prisma.whatsappMessage.create({
      data: {
        bookingId: id,
        templateKey: templateKey || 'CUSTOM_MESSAGE',
        recipientPhone,
        recipientName,
        messageContent,
        sentBy: req.user.email,
        providerMsgId: providerMsgId || `WAMSG-${Date.now()}`,
        status,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'WHATSAPP_UPDATE_SENT',
        entity: 'WHATSAPP_MESSAGE',
        entityId: msg.id,
        details: JSON.stringify({
          bookingReference: booking.bookingReference,
          recipientPhone,
          templateKey,
        }),
      },
    });

    res.status(201).json({ message: 'WhatsApp message logged successfully', messageRecord: msg });
  } catch (error) {
    next(error);
  }
});

// List All WhatsApp Messages: GET /api/admin/whatsapp/messages
router.get('/whatsapp/messages', async (req, res, next) => {
  try {
    const messages = await prisma.whatsappMessage.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        booking: {
          select: {
            id: true,
            bookingReference: true,
            contactName: true,
          },
        },
      },
    });

    res.json({ messages });
  } catch (error) {
    next(error);
  }
});

// 4. Payments Management: GET /api/admin/payments (Scoped by Division)
router.get('/payments', async (req, res, next) => {
  try {
    const division = resolveDivision(req, 'KAILASH');
    const { status, paymentMode, search } = req.query;

    const where = { division };
    if (paymentMode && paymentMode !== 'ALL') where.paymentMode = String(paymentMode);

    if (search) {
      const q = String(search).trim();
      where.OR = [
        { transactionId: { contains: q } },
        { receiptNumber: { contains: q } },
        { referenceNumber: { contains: q } },
        {
          booking: {
            OR: [
              { bookingReference: { contains: q } },
              { contactName: { contains: q } },
              { contactPhone: { contains: q } },
            ],
          },
        },
      ];
    }

    const [allPayments, allSuccessful] = await Promise.all([
      prisma.payment.findMany({
        where,
        include: {
          booking: {
            select: {
              id: true,
              bookingReference: true,
              contactName: true,
              contactEmail: true,
              contactPhone: true,
              totalAmount: true,
              paymentStatus: true,
              package: { select: { title: true } },
              route: { select: { name: true } },
              payments: {
                select: {
                  id: true,
                  amount: true,
                  status: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.payment.findMany({
        where: { division, status: 'SUCCESS' },
        select: { amount: true },
      }),
    ]);

    // Compute finances and normalized 4 statuses for each payment
    const mappedPayments = allPayments.map((p) => {
      const bookingTotal = p.booking ? (p.booking.totalAmount || 0) : (p.amount || 0);
      const allBookingPayments = p.booking?.payments || [];
      const successfulPayments = allBookingPayments.filter(
        (x) => x.status === 'SUCCESS' || x.status === 'PAID'
      );
      const totalBookingPaid = successfulPayments.reduce((sum, x) => sum + x.amount, 0);
      const bookingPaid = totalBookingPaid > 0 ? totalBookingPaid : (p.status === 'SUCCESS' ? p.amount : 0);
      const remainingBalance = Math.max(0, bookingTotal - bookingPaid);

      let computedStatus = 'FULLY_PAID';
      let displayStatus = 'Fully Paid';

      if (p.status === 'PENDING_VERIFICATION' || p.status === 'PENDING') {
        computedStatus = 'PENDING_VERIFICATION';
        displayStatus = 'Pending Verification';
      } else if (p.status === 'REFUNDED' || p.booking?.paymentStatus === 'REFUNDED') {
        computedStatus = 'REFUNDED';
        displayStatus = 'Refunded';
      } else if (remainingBalance > 0 && bookingPaid > 0) {
        computedStatus = 'PARTIALLY_PAID';
        displayStatus = 'Partially Paid';
      } else if (bookingPaid === 0) {
        computedStatus = 'PENDING_VERIFICATION';
        displayStatus = 'Pending Verification';
      } else {
        computedStatus = 'FULLY_PAID';
        displayStatus = 'Fully Paid';
      }

      return {
        ...p,
        totalBookingAmount: bookingTotal,
        amountPaid: bookingPaid,
        remainingBalance,
        computedStatus,
        displayStatus,
      };
    });

    const statusCounts = {
      ALL: mappedPayments.length,
      PENDING_VERIFICATION: mappedPayments.filter((p) => p.computedStatus === 'PENDING_VERIFICATION').length,
      PARTIALLY_PAID: mappedPayments.filter((p) => p.computedStatus === 'PARTIALLY_PAID').length,
      FULLY_PAID: mappedPayments.filter((p) => p.computedStatus === 'FULLY_PAID').length,
      REFUNDED: mappedPayments.filter((p) => p.computedStatus === 'REFUNDED').length,
    };

    let filteredPayments = mappedPayments;
    if (status && status !== 'ALL') {
      filteredPayments = mappedPayments.filter((p) => p.computedStatus === status || p.status === status);
    }

    const totalCollected = allSuccessful.reduce((sum, p) => sum + p.amount, 0);

    res.json({
      payments: filteredPayments,
      count: filteredPayments.length,
      statusCounts,
      totalCollected,
    });
  } catch (error) {
    next(error);
  }
});

// Record Offline Payment: POST /api/admin/payments/offline
const recordOfflinePaymentSchema = z.object({
  bookingId: z.string().min(1, 'Booking reference is required'),
  amount: z.number().int().positive('Payment amount must be greater than zero'),
  paymentMode: z.enum(['CASH', 'BANK_TRANSFER', 'NEFT_RTGS', 'CHEQUE', 'UPI']),
  referenceNumber: z.string().min(2, 'Transaction / Reference / UTR number is required'),
  installmentType: z.enum(['REGISTRATION', 'FIRST_INSTALLMENT', 'FINAL_BALANCE', 'FULL']).default('REGISTRATION'),
  adminNotes: z.string().optional().nullable(),
});

router.post('/payments/offline', async (req, res, next) => {
  try {
    const requestedDiv = getRequestedDivision(req);
    const data = recordOfflinePaymentSchema.parse(req.body);

    const booking = await prisma.booking.findUnique({
      where: { id: data.bookingId },
      include: {
        payments: {
          where: { status: 'SUCCESS' },
        },
      },
    });

    if (!booking) {
      return res.status(404).json({ error: 'Target booking not found' });
    }
    if (requestedDiv && booking.division !== requestedDiv) {
      return res.status(403).json({ error: 'Cross-division access denied for this booking.' });
    }

    // Generate unique offline receipt number
    const receiptNumber = `REC-OFF-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const transactionId = `TXN-OFF-${data.referenceNumber.trim().toUpperCase()}`;

    // Execute in transaction
    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          bookingId: data.bookingId,
          division: booking.division || 'KAILASH',
          transactionId,
          receiptNumber,
          referenceNumber: data.referenceNumber.trim(),
          paymentMethod: `OFFLINE_${data.paymentMode}`,
          paymentMode: data.paymentMode,
          installmentType: data.installmentType,
          amount: data.amount,
          currency: booking.currency || 'INR',
          status: 'SUCCESS',
          recordedBy: req.user.email,
          adminNotes: data.adminNotes || `Manual offline payment verified by ${req.user.name || req.user.email}`,
          gatewayResponse: JSON.stringify({
            verifiedBy: req.user.email,
            mode: data.paymentMode,
            ref: data.referenceNumber,
            date: new Date().toISOString(),
          }),
        },
      });

      // Recalculate total paid
      const previouslyPaid = booking.payments.reduce((sum, p) => sum + p.amount, 0);
      const newTotalPaid = previouslyPaid + data.amount;

      let newPaymentStatus = booking.paymentStatus;
      if (newTotalPaid >= booking.totalAmount) {
        newPaymentStatus = 'PAID';
      } else if (newTotalPaid > 0) {
        newPaymentStatus = 'PARTIALLY_PAID';
      }

      // If status was PENDING and deposit/payment is received, auto-confirm booking if desired
      let newBookingStatus = booking.status;
      if (booking.status === 'PENDING' && newTotalPaid >= 25000) {
        newBookingStatus = 'CONFIRMED';
      }

      const updatedBooking = await tx.booking.update({
        where: { id: data.bookingId },
        data: {
          paymentStatus: newPaymentStatus,
          status: newBookingStatus,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: req.user.email,
          action: 'OFFLINE_PAYMENT_RECORDED',
          entity: 'PAYMENT',
          entityId: payment.id,
          details: JSON.stringify({
            bookingReference: booking.bookingReference,
            amount: data.amount,
            mode: data.paymentMode,
            ref: data.referenceNumber,
            newPaymentStatus,
          }),
        },
      });

      return { payment, updatedBooking };
    });

    res.status(201).json({
      message: `Offline payment of ₹${data.amount.toLocaleString()} successfully recorded`,
      payment: result.payment,
      booking: result.updatedBooking,
    });
  } catch (error) {
    next(error);
  }
});

// 5. Customer Management: GET /api/admin/customers (Aggregated from Bookings & Members)
router.get('/customers', async (req, res, next) => {
  try {
    const { search } = req.query;

    const [bookings, members] = await Promise.all([
      prisma.booking.findMany({
        include: {
          payments: {
            where: { status: 'SUCCESS' },
          },
          departure: true,
          route: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.member.findMany({
        where: { status: { not: 'DELETED' } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    // Aggregate map keyed by normalized email
    const customerMap = new Map();

    for (const b of bookings) {
      const email = b.contactEmail.toLowerCase().trim();
      const existing = customerMap.get(email) || {
        email,
        name: b.contactName,
        phone: b.contactPhone,
        totalBookings: 0,
        totalSpent: 0,
        bookings: [],
        member: null,
        status: 'CUSTOMER',
        createdAt: b.createdAt,
      };

      const paidForBooking = b.payments.reduce((sum, p) => sum + p.amount, 0);
      existing.totalBookings += 1;
      existing.totalSpent += paidForBooking;
      existing.bookings.push({
        id: b.id,
        bookingReference: b.bookingReference,
        status: b.status,
        paymentStatus: b.paymentStatus,
        departureName: b.departure.name,
        totalAmount: b.totalAmount,
        createdAt: b.createdAt,
      });

      customerMap.set(email, existing);
    }

    for (const m of members) {
      const email = m.email.toLowerCase().trim();
      const existing = customerMap.get(email);
      if (existing) {
        existing.member = {
          membershipReference: m.membershipReference,
          membershipType: m.membershipType,
          status: m.status,
        };
      } else {
        customerMap.set(email, {
          email,
          name: `${m.firstName} ${m.lastName}`.trim(),
          phone: m.mobile,
          totalBookings: 0,
          totalSpent: 0,
          bookings: [],
          member: {
            membershipReference: m.membershipReference,
            membershipType: m.membershipType,
            status: m.status,
          },
          status: 'REGISTERED_MEMBER',
          createdAt: m.createdAt,
        });
      }
    }

    let customers = Array.from(customerMap.values());

    if (search) {
      const q = String(search).toLowerCase().trim();
      customers = customers.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.includes(q)
      );
    }

    res.json({
      customers,
      count: customers.length,
    });
  } catch (error) {
    next(error);
  }
});

// Helper: RFC 4180 safe CSV escaping and formula injection prevention
function safeCsvCell(val) {
  if (val === null || val === undefined) return '""';
  let str = String(val).trim();
  // Formula injection prevention: prefix dangerous spreadsheet triggers with a single quote
  if (/^[=+\-@]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

// 6. Reports & CSV Export: GET /api/admin/reports/export/csv (Scoped by Division)
const handleAdminCsvExport = async (req, res, next) => {
  try {
    const { type = 'bookings' } = req.query;
    const division = resolveDivision(req, 'KAILASH');
    const divPrefix = division.toLowerCase().replace('_', '-');

    if (type === 'members') {
      const members = await prisma.member.findMany({
        include: {
          bookings: {
            select: { id: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const headers = [
        'Member Reference',
        'First Name',
        'Last Name',
        'Email Address',
        'Mobile Phone',
        'Country',
        'Membership Tier',
        'Mobile OTP Verified',
        'Account Status',
        '35-Day Retention Deletion Status',
        'Scheduled Deletion Date',
        'Total Bookings',
        'Registered Date',
      ];

      const rows = members.map((m) => [
        safeCsvCell(m.membershipReference),
        safeCsvCell(m.firstName),
        safeCsvCell(m.lastName),
        safeCsvCell(m.email),
        safeCsvCell(m.mobile || 'N/A'),
        safeCsvCell(m.country || 'India'),
        safeCsvCell(m.membershipType || 'STANDARD'),
        safeCsvCell(m.isVerified ? 'VERIFIED' : 'PENDING'),
        safeCsvCell(m.status),
        safeCsvCell(m.deletionStatus || 'ACTIVE'),
        safeCsvCell(m.scheduledDeletionDate ? new Date(m.scheduledDeletionDate).toISOString() : 'N/A'),
        safeCsvCell(m.bookings?.length || 0),
        safeCsvCell(new Date(m.createdAt).toISOString()),
      ]);

      const csvContent = '\uFEFF' + [headers.map(safeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="shloka-members-directory-${new Date().toISOString().slice(0, 10)}.csv"`);
      return res.status(200).send(csvContent);
    }

    if (type === 'yatris') {
      const travellers = await prisma.traveller.findMany({
        where: { booking: { division } },
        include: {
          booking: {
            include: { departure: true, route: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const headers = [
        'Booking Ref',
        'Departure Batch',
        'Route',
        'Yatri Name',
        'Age',
        'Gender',
        'Nationality',
        'Passport / Govt ID',
        'Dietary Preference',
        'Emergency Contact',
        'Emergency Phone',
        'Verification Status',
      ];

      const rows = travellers.map((t) => [
        safeCsvCell(t.booking?.bookingReference || 'N/A'),
        safeCsvCell(t.booking?.departure?.name || 'N/A'),
        safeCsvCell(t.booking?.route?.name || 'N/A'),
        safeCsvCell(t.fullName),
        safeCsvCell(t.age),
        safeCsvCell(t.gender),
        safeCsvCell(t.nationality),
        safeCsvCell(t.passportNumber),
        safeCsvCell(t.dietaryPreference),
        safeCsvCell(t.emergencyContactName),
        safeCsvCell(t.emergencyContactPhone),
        safeCsvCell(t.docVerificationStatus),
      ]);

      const csvContent = '\uFEFF' + [headers.map(safeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="shloka-yatris-manifest-${new Date().toISOString().slice(0, 10)}.csv"`);
      return res.status(200).send(csvContent);
    }

    if (type === 'payments') {
      const payments = await prisma.payment.findMany({
        where: { division },
        include: {
          booking: {
            select: {
              bookingReference: true,
              contactName: true,
              contactPhone: true,
              totalAmount: true,
              paymentStatus: true,
              payments: {
                select: {
                  id: true,
                  amount: true,
                  status: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const headers = [
        'Payment ID / Receipt No',
        'Transaction ID',
        'Booking Reference',
        'Devotee Name',
        'Contact Phone',
        'Payment Method',
        'Payment Mode',
        'Total Booking Amount (INR)',
        'Amount Paid (INR)',
        'Remaining Balance (INR)',
        'Payment Status',
        'Payment Date',
        'Reference Number / UTR',
      ];

      const rows = payments.map((p) => {
        const bookingTotal = p.booking ? (p.booking.totalAmount || 0) : (p.amount || 0);
        const allBookingPayments = p.booking?.payments || [];
        const successfulPayments = allBookingPayments.filter(
          (x) => x.status === 'SUCCESS' || x.status === 'PAID'
        );
        const totalBookingPaid = successfulPayments.reduce((sum, x) => sum + x.amount, 0);
        const bookingPaid = totalBookingPaid > 0 ? totalBookingPaid : (p.status === 'SUCCESS' ? p.amount : 0);
        const remainingBalance = Math.max(0, bookingTotal - bookingPaid);

        let displayStatus = 'Fully Paid';
        if (p.status === 'PENDING_VERIFICATION' || p.status === 'PENDING') {
          displayStatus = 'Pending Verification';
        } else if (p.status === 'REFUNDED' || p.booking?.paymentStatus === 'REFUNDED') {
          displayStatus = 'Refunded';
        } else if (remainingBalance > 0 && bookingPaid > 0) {
          displayStatus = 'Partially Paid';
        } else if (bookingPaid === 0) {
          displayStatus = 'Pending Verification';
        }

        return [
          safeCsvCell(p.receiptNumber || p.transactionId),
          safeCsvCell(p.transactionId),
          safeCsvCell(p.booking?.bookingReference || 'Unlinked'),
          safeCsvCell(p.booking?.contactName || 'N/A'),
          safeCsvCell(p.booking?.contactPhone || 'N/A'),
          safeCsvCell(p.paymentMethod || 'OFFLINE'),
          safeCsvCell(p.paymentMode || 'BANK_TRANSFER'),
          safeCsvCell(bookingTotal),
          safeCsvCell(bookingPaid),
          safeCsvCell(remainingBalance),
          safeCsvCell(displayStatus),
          safeCsvCell(new Date(p.createdAt).toISOString()),
          safeCsvCell(p.referenceNumber || 'N/A'),
        ];
      });

      const csvContent = '\uFEFF' + [headers.map(safeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="shloka-financial-ledger-${new Date().toISOString().slice(0, 10)}.csv"`);
      return res.status(200).send(csvContent);
    }

    // Default: Bookings CSV
    const bookings = await prisma.booking.findMany({
      where: { division },
      include: {
        departure: true,
        route: true,
        package: true,
        payments: { where: { status: 'SUCCESS' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const headers = [
      'Booking Reference',
      'Booking Source',
      'Contact Devotee',
      'Mobile Phone',
      'Email Address',
      'Departure Batch',
      'Departure Dates',
      'Route / Package',
      'Total Yatris',
      'Total Package Amount (INR)',
      'Amount Paid (INR)',
      'Balance Due (INR)',
      'Booking Status',
      'Payment Status',
      'Booking Date',
      'Internal Notes',
    ];

    const rows = bookings.map((b) => {
      const paid = b.payments.reduce((sum, p) => sum + p.amount, 0);
      const balance = Math.max(0, b.totalAmount - paid);
      const batchDates = b.departure?.startDate && b.departure?.endDate
        ? `${new Date(b.departure.startDate).toLocaleDateString()} - ${new Date(b.departure.endDate).toLocaleDateString()}`
        : '2027 Season';

      return [
        safeCsvCell(b.bookingReference),
        safeCsvCell(b.bookingSource || 'WEBSITE'),
        safeCsvCell(b.contactName),
        safeCsvCell(b.contactPhone),
        safeCsvCell(b.contactEmail),
        safeCsvCell(b.departure?.name || 'N/A'),
        safeCsvCell(batchDates),
        safeCsvCell(b.route?.name || b.package?.title || 'Kailash Mansarovar Parikrama Yatra 2027'),
        safeCsvCell(b.totalTravellers),
        safeCsvCell(b.totalAmount),
        safeCsvCell(paid),
        safeCsvCell(balance),
        safeCsvCell(b.status),
        safeCsvCell(b.paymentStatus),
        safeCsvCell(new Date(b.createdAt).toISOString()),
        safeCsvCell(b.internalNotes || ''),
      ];
    });

    const csvContent = '\uFEFF' + [headers.map(safeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="shloka-master-bookings-${new Date().toISOString().slice(0, 10)}.csv"`);
    return res.status(200).send(csvContent);
  } catch (error) {
    next(error);
  }
};

router.get('/reports/export/csv', handleAdminCsvExport);
router.get('/members/export/csv', (req, res, next) => {
  req.query.type = 'members';
  return handleAdminCsvExport(req, res, next);
});

// 7. Staff & RBAC Users Management
router.get('/users', async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ users });
  } catch (error) {
    next(error);
  }
});

router.put('/users/:id/role', async (req, res, next) => {
  try {
    // Only SUPER_ADMIN can alter staff roles
    if (req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Only Super Administrators can modify staff roles.' });
    }

    const { id } = req.params;
    const { role } = z.object({
      role: z.enum(['SUPER_ADMIN', 'ADMIN', 'FINANCE', 'TRAVEL_OPS', 'SUPPORT', 'CONTENT_MANAGER']),
    }).parse(req.body);

    const updated = await prisma.user.update({
      where: { id },
      data: { role },
      select: { id: true, email: true, name: true, role: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'USER_ROLE_CHANGED',
        entity: 'USER',
        entityId: id,
        details: JSON.stringify({ targetUser: updated.email, newRole: role }),
      },
    });

    res.json({ message: 'User role updated successfully', user: updated });
  } catch (error) {
    next(error);
  }
});

router.post('/users', async (req, res, next) => {
  try {
    if (req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Only Super Administrators can create administrative staff accounts.' });
    }

    const data = z.object({
      email: z.string().email(),
      name: z.string().min(2),
      phone: z.string().optional(),
      role: z.enum(['SUPER_ADMIN', 'ADMIN', 'FINANCE', 'TRAVEL_OPS', 'SUPPORT', 'CONTENT_MANAGER']).default('ADMIN'),
      password: z.string().min(8, 'Password must be at least 8 characters long'),
    }).parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      return res.status(400).json({ error: 'A staff member with this email address already exists.' });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        email: data.email,
        name: data.name,
        phone: data.phone || null,
        role: data.role,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'STAFF_ACCOUNT_CREATED',
        entity: 'USER',
        entityId: user.id,
        details: JSON.stringify({ email: user.email, role: user.role }),
      },
    });

    res.status(201).json({ message: 'Staff member account created', user });
  } catch (error) {
    next(error);
  }
});

// 8. Enquiries Management
router.get('/enquiries', async (req, res, next) => {
  try {
    const enquiries = await prisma.enquiry.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json({ enquiries });
  } catch (error) {
    next(error);
  }
});

router.put('/enquiries/:id/status', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, assignedTo, internalNotes } = z.object({
      status: z.enum(['NEW', 'CONTACTED', 'CONVERTED', 'RESOLVED']),
      assignedTo: z.string().optional(),
      internalNotes: z.string().optional(),
    }).parse(req.body);

    const updated = await prisma.enquiry.update({
      where: { id },
      data: {
        status,
        ...(assignedTo !== undefined && { assignedTo }),
        ...(internalNotes !== undefined && { internalNotes }),
      },
    });

    res.json({ message: 'Enquiry updated successfully', enquiry: updated });
  } catch (error) {
    next(error);
  }
});

// 9. Pricing Tiers Management
router.get('/pricing', async (req, res, next) => {
  try {
    const tiers = await prisma.pricingTier.findMany({
      include: { route: true },
      orderBy: [{ routeId: 'asc' }, { passportType: 'asc' }],
    });
    res.json({ pricingTiers: tiers });
  } catch (error) {
    next(error);
  }
});

const updatePricingSchema = z.object({
  basePrice: z.number().int().min(10000).optional(),
  gstPercentage: z.number().min(0).max(30).optional(),
  foreignAirfareSupplement: z.number().int().min(0).optional(),
  depositRequired: z.number().int().min(1000).optional(),
});

router.put('/pricing/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = updatePricingSchema.parse(req.body);

    const updated = await prisma.pricingTier.update({
      where: { id },
      data,
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'PRICING_UPDATED',
        entity: 'PRICING_TIER',
        entityId: id,
        details: JSON.stringify(data),
      },
    });

    res.json({ message: 'Pricing tier updated successfully', pricingTier: updated });
  } catch (error) {
    next(error);
  }
});

// 10. Audit Logs
router.get('/audit-logs', async (req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ logs });
  } catch (error) {
    next(error);
  }
});

// 11. Member Management
router.get('/members', async (req, res, next) => {
  try {
    const { search, status, verification, view } = req.query;

    const where = {};
    if (view === 'deleted' || status === 'PENDING_DELETION' || status === 'DELETED') {
      if (status && status !== 'ALL') {
        where.status = String(status);
      } else {
        where.status = { in: ['PENDING_DELETION', 'DELETED'] };
      }
    } else if (status && status !== 'ALL') {
      where.status = String(status);
    } else {
      // Default: main view displays active registered members only, excluding pending deletion & deleted
      where.status = { notIn: ['DELETED', 'PENDING_DELETION'] };
    }

    if (verification === 'VERIFIED') {
      where.isVerified = true;
    } else if (verification === 'UNVERIFIED') {
      where.isVerified = false;
    }

    if (search) {
      const q = String(search).trim();
      where.OR = [
        { firstName: { contains: q } },
        { lastName: { contains: q } },
        { email: { contains: q.toLowerCase() } },
        { mobile: { contains: q } },
        { membershipReference: { contains: q.toUpperCase() } },
        { city: { contains: q } },
      ];
    }

    const [members, totalActiveCount, activeCount, pendingDeletionCount, deletedCount, verifiedCount] = await Promise.all([
      prisma.member.findMany({
        where,
        select: {
          id: true,
          membershipReference: true,
          firstName: true,
          lastName: true,
          email: true,
          mobile: true,
          countryCode: true,
          gender: true,
          dateOfBirth: true,
          nationality: true,
          country: true,
          state: true,
          city: true,
          membershipType: true,
          yatraInterest: true,
          preferredBatch: true,
          preferredPackage: true,
          travellersCount: true,
          sourceDiscovery: true,
          marketingConsent: true,
          status: true,
          deletionStatus: true,
          deletionRequestedAt: true,
          scheduledDeletionDate: true,
          deletionCompletedAt: true,
          deletionReason: true,
          isVerified: true,
          verifiedAt: true,
          internalNotes: true,
          lastLoginAt: true,
          createdAt: true,
          _count: {
            select: { bookings: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.member.count({ where: { status: { notIn: ['DELETED', 'PENDING_DELETION'] } } }),
      prisma.member.count({ where: { status: 'ACTIVE' } }),
      prisma.member.count({ where: { status: 'PENDING_DELETION' } }),
      prisma.member.count({ where: { status: 'DELETED' } }),
      prisma.member.count({ where: { isVerified: true, status: { notIn: ['DELETED', 'PENDING_DELETION'] } } }),
    ]);

    const now = new Date();
    const enrichedMembers = members.map((m) => {
      let remainingDays = null;
      let remainingHours = null;
      let isRetentionExpired = false;

      if (m.scheduledDeletionDate) {
        const scheduledTime = new Date(m.scheduledDeletionDate).getTime();
        const diffMs = scheduledTime - now.getTime();
        if (diffMs <= 0) {
          remainingDays = 0;
          remainingHours = 0;
          isRetentionExpired = true;
        } else {
          remainingDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
          remainingHours = Math.ceil(diffMs / (1000 * 60 * 60));
        }
      }

      return {
        ...m,
        remainingDays,
        remainingHours,
        isRetentionExpired,
      };
    });

    res.json({
      members: enrichedMembers,
      count: enrichedMembers.length,
      totalActiveCount,
      activeCount,
      pendingDeletionCount,
      deletedCount,
      verifiedCount,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/admin/members/run-deletion-worker
// Trigger automated account retention worker to process expired deletion requests
router.post('/members/run-deletion-worker', async (req, res, next) => {
  try {
    const result = await executeScheduledAccountDeletions();
    await prisma.auditLog.create({
      data: {
        userEmail: req.user?.email || 'admin@shlloka.com',
        action: 'ADMIN_TRIGGERED_ACCOUNT_DELETION_WORKER',
        entity: 'MEMBER',
        details: JSON.stringify(result),
      },
    });
    res.json({
      success: true,
      message: `Account deletion retention worker completed. Processed ${result.processedCount} expired accounts.`,
      result,
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/admin/members/:id/permanent
// Authorized Super Admin permanent deletion of a member account (with controlled override & audit trail)
router.delete('/members/:id/permanent', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { confirm, confirmMemberId, confirmText, reason } = req.body || {};

    if (!confirm || confirmMemberId !== id || String(confirmText || '').trim().toUpperCase() !== 'PERMANENTLY DELETE') {
      return res.status(400).json({
        error: 'Explicit confirmation (confirm=true, matching member ID, and "PERMANENTLY DELETE") is required.',
      });
    }

    const member = await prisma.member.findUnique({
      where: { id },
      include: {
        bookings: {
          select: { id: true, bookingReference: true, status: true },
        },
      },
    });

    if (!member) {
      return res.status(404).json({ error: 'Member record not found.' });
    }

    if (member.status === 'DELETED') {
      return res.status(400).json({ error: 'This member account has already been permanently deleted.' });
    }

    const now = new Date();
    const isEarlyOverride =
      member.status === 'PENDING_DELETION' &&
      member.scheduledDeletionDate &&
      new Date(member.scheduledDeletionDate) > now;

    // Remove Clerk identity record if linked and CLERK_SECRET_KEY is configured
    let clerkDeleted = false;
    const clerkSecretKey = process.env.CLERK_SECRET_KEY || '';
    if (member.clerkId && clerkSecretKey && !clerkSecretKey.includes('placeholder')) {
      try {
        const clerkClient = createClerkClient({ secretKey: clerkSecretKey });
        await clerkClient.users.deleteUser(member.clerkId);
        clerkDeleted = true;
      } catch (clerkErr) {
        if (clerkErr?.status !== 404) {
          console.warn('Clerk user deletion notice:', clerkErr?.message || clerkErr);
        }
      }
    }

    const originalEmail = member.email;
    const originalName = `${member.firstName} ${member.lastName}`.trim();
    const anonymizedEmail = `deleted_${member.id.slice(0, 8)}_${Date.now()}@deleted.shlloka.test`;

    await prisma.$transaction(async (tx) => {
      // 1. Cancel unconfirmed/pending bookings to release batch seats
      await tx.booking.updateMany({
        where: {
          memberId: member.id,
          status: { in: ['PENDING', 'PENDING_CONFIRMATION'] },
        },
        data: {
          status: 'CANCELLED',
          cancellationReason: 'Permanent member deletion executed by Super Admin.',
          cancelledAt: now,
        },
      });

      // 2. Purge private compliance/uploaded documents while preserving financial & booking audit records
      await tx.uploadedDocument.deleteMany({
        where: {
          booking: {
            memberId: member.id,
          },
        },
      });

      // 3. Anonymize personal identifiable information (PII)
      await tx.member.update({
        where: { id: member.id },
        data: {
          status: 'DELETED',
          deletionStatus: 'COMPLETED',
          deletionCompletedAt: now,
          firstName: 'Deleted',
          lastName: 'Member',
          email: anonymizedEmail,
          mobile: null,
          whatsapp: null,
          avatarUrl: null,
          dateOfBirth: null,
          gender: null,
          state: '',
          city: '',
          passwordHash: null,
          clerkId: null,
          internalNotes: `Permanently deleted by Super Admin (${req.user?.email || 'admin'}) on ${now.toISOString()}${isEarlyOverride ? ' [Early Retention Override]' : ''}. Reason: ${reason || 'Administrative permanent deletion'}. Original Reference: ${member.membershipReference}.`,
        },
      });

      // 4. Record administrative audit log
      await tx.auditLog.create({
        data: {
          userEmail: req.user?.email || 'admin@shlloka.com',
          action: 'ADMIN_PERMANENT_MEMBER_DELETION',
          entity: 'MEMBER',
          entityId: member.id,
          details: JSON.stringify({
            memberId: member.id,
            membershipReference: member.membershipReference,
            originalName,
            originalEmail,
            previousStatus: member.status,
            overrideRetention: Boolean(isEarlyOverride),
            clerkDeleted,
            reason: reason || 'Administrative permanent deletion',
            preservedBookingsCount: member.bookings.length,
          }),
        },
      });
    });

    res.json({
      success: true,
      message: `Member ${member.membershipReference} (${originalName}) has been permanently deleted. Financial and booking audit ledgers were preserved.`,
      memberId: member.id,
      membershipReference: member.membershipReference,
      clerkDeleted,
      overrideRetention: Boolean(isEarlyOverride),
    });
  } catch (error) {
    next(error);
  }
});

router.get('/members/:id', async (req, res, next) => {
  try {
    const { id } = req.params;

    const member = await prisma.member.findUnique({
      where: { id },
      select: {
        id: true,
        membershipReference: true,
        firstName: true,
        lastName: true,
        email: true,
        mobile: true,
        countryCode: true,
        gender: true,
        dateOfBirth: true,
        nationality: true,
        country: true,
        state: true,
        city: true,
        membershipType: true,
        yatraInterest: true,
        preferredBatch: true,
        preferredPackage: true,
        travellersCount: true,
        sourceDiscovery: true,
        marketingConsent: true,
        status: true,
        deletionStatus: true,
        deletionRequestedAt: true,
        scheduledDeletionDate: true,
        deletionCompletedAt: true,
        deletionReason: true,
        isVerified: true,
        verifiedAt: true,
        internalNotes: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!member) {
      return res.status(404).json({ error: 'Member record not found' });
    }

    // Associated Bookings (by memberId OR matching contactEmail / contactPhone when present)
    const bookingOrConditions = [{ memberId: member.id }];
    if (member.email) {
      bookingOrConditions.push({ contactEmail: member.email.toLowerCase() });
    }
    if (member.mobile) {
      bookingOrConditions.push({ contactPhone: member.mobile });
      const mobileDigits = String(member.mobile).replace(/\D/g, '');
      if (mobileDigits.length >= 10) {
        bookingOrConditions.push({ contactPhone: { endsWith: mobileDigits.slice(-10) } });
      }
    }

    const bookings = await prisma.booking.findMany({
      where: {
        OR: bookingOrConditions,
      },
      include: {
        departure: true,
        route: true,
        travellers: true,
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    // Associated Payments
    const payments = await prisma.payment.findMany({
      where: {
        booking: {
          OR: bookingOrConditions,
        },
      },
      include: {
        booking: {
          select: {
            id: true,
            bookingReference: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Activity / Audit Trail for this member
    const auditLogs = await prisma.auditLog.findMany({
      where: {
        OR: [
          { entityId: member.id },
          { userEmail: member.email },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    res.json({
      member,
      bookings,
      payments,
      auditLogs,
    });
  } catch (error) {
    next(error);
  }
});

router.put('/members/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const schema = z.object({
      firstName: z.string().min(2).optional(),
      lastName: z.string().min(1).optional(),
      gender: z.string().optional().nullable(),
      dateOfBirth: z.string().optional().nullable(),
      nationality: z.string().optional(),
      country: z.string().optional(),
      state: z.string().optional().nullable(),
      city: z.string().optional().nullable(),
      membershipType: z.string().optional(),
      internalNotes: z.string().optional().nullable(),
    });

    const data = schema.parse(req.body);

    const updated = await prisma.member.update({
      where: { id },
      data,
      select: {
        id: true,
        membershipReference: true,
        firstName: true,
        lastName: true,
        email: true,
        mobile: true,
        status: true,
        internalNotes: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'MEMBER_UPDATED_BY_ADMIN',
        entity: 'MEMBER',
        entityId: id,
        details: JSON.stringify(data),
      },
    });

    res.json({ message: 'Member details updated successfully', member: updated });
  } catch (error) {
    next(error);
  }
});

router.put('/members/:id/status', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = z.object({
      status: z.enum(['ACTIVE', 'SUSPENDED', 'PENDING']),
    }).parse(req.body);

    const updated = await prisma.member.update({
      where: { id },
      data: { status },
      select: {
        id: true,
        membershipReference: true,
        firstName: true,
        lastName: true,
        email: true,
        status: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'MEMBER_STATUS_CHANGED',
        entity: 'MEMBER',
        entityId: id,
        details: JSON.stringify({ newStatus: status }),
      },
    });

    res.json({ message: 'Member status updated successfully', member: updated });
  } catch (error) {
    next(error);
  }
});

router.post('/members/:id/notes', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { note } = z.object({
      note: z.string().min(1, 'Note content is required'),
    }).parse(req.body);

    const member = await prisma.member.findUnique({ where: { id } });
    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }

    const timestamp = new Date().toISOString().split('T')[0];
    const newNotes = member.internalNotes
      ? `${member.internalNotes}\n[${timestamp} - ${req.user.name || req.user.email}]: ${note}`
      : `[${timestamp} - ${req.user.name || req.user.email}]: ${note}`;

    const updated = await prisma.member.update({
      where: { id },
      data: { internalNotes: newNotes },
      select: { id: true, internalNotes: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'MEMBER_NOTE_ADDED',
        entity: 'MEMBER',
        entityId: id,
        details: JSON.stringify({ notePreview: note.slice(0, 50) }),
      },
    });

    res.json({ message: 'Note added successfully', member: updated });
  } catch (error) {
    next(error);
  }
});

// 12. Documents Verification & Compliance Management
router.get('/documents', async (req, res, next) => {
  try {
    const { status, type, documentRef, search } = req.query;

    // Real DB-derived Metrics for DocumentSubmissions
    const [
      totalSubmitted,
      pendingReview,
      underReview,
      clarificationRequested,
      accepted,
      notAccepted,
    ] = await Promise.all([
      prisma.documentSubmission.count(),
      prisma.documentSubmission.count({ where: { status: 'SUBMITTED' } }),
      prisma.documentSubmission.count({ where: { status: 'UNDER_REVIEW' } }),
      prisma.documentSubmission.count({
        where: { status: { in: ['CLARIFICATION_REQUIRED', 'RESUBMISSION_REQUIRED'] } },
      }),
      prisma.documentSubmission.count({ where: { status: 'ACCEPTED' } }),
      prisma.documentSubmission.count({ where: { status: 'NOT_ACCEPTED' } }),
    ]);

    const subWhere = {};
    if (status) subWhere.status = String(status);
    if (documentRef) subWhere.documentRef = String(documentRef);
    if (search) {
      const q = String(search).trim();
      subWhere.OR = [
        { booking: { bookingReference: { contains: q } } },
        { traveller: { fullName: { contains: q } } },
        { traveller: { passportNumber: { contains: q } } },
        { documentTitle: { contains: q } },
        { signerName: { contains: q } },
      ];
    }

    const submissions = await prisma.documentSubmission.findMany({
      where: subWhere,
      include: {
        booking: {
          select: {
            id: true,
            bookingReference: true,
            contactName: true,
            contactEmail: true,
            departure: { select: { name: true, batchNumber: true, arrivalDate: true, departureDate: true } },
            route: { select: { name: true, code: true } },
          },
        },
        traveller: {
          select: {
            id: true,
            fullName: true,
            passportNumber: true,
            medicalFitnessCertified: true,
            docVerificationStatus: true,
          },
        },
        member: {
          select: { id: true, firstName: true, lastName: true, email: true, membershipReference: true },
        },
        reviews: { orderBy: { reviewedAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Also fetch legacy uploaded documents
    const docWhere = {};
    if (status) docWhere.status = String(status);
    if (type) docWhere.documentType = String(type);

    const legacyDocs = await prisma.uploadedDocument.findMany({
      where: docWhere,
      include: {
        booking: {
          select: {
            bookingReference: true,
            contactName: true,
            contactEmail: true,
          },
        },
        traveller: {
          select: {
            fullName: true,
            passportNumber: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Format submissions into unified documents list
    const mappedSubmissions = submissions.map((sub) => ({
      id: sub.id,
      isSubmission: true,
      documentRef: sub.documentRef,
      documentType:
        sub.documentRef === 'SYPL-MED-2027'
          ? 'MEDICAL_CERTIFICATE'
          : sub.documentRef === 'SYPL-RISK-2027'
          ? 'RISK_DECLARATION'
          : sub.documentRef === 'SYPL-INS-2027'
          ? 'INSURANCE'
          : 'OTHER',
      documentTitle: sub.documentTitle,
      version: sub.version,
      status: sub.status,
      originalFilename: sub.originalFilename || `${sub.documentRef}.pdf`,
      filePath: sub.filePath,
      fileSizeBytes: sub.fileSizeBytes,
      mimeType: sub.mimeType,
      createdAt: sub.createdAt,
      submittedAt: sub.submittedAt || sub.createdAt,
      signerName: sub.signerName,
      signerRelationship: sub.signerRelationship,
      signaturePlace: sub.signaturePlace,
      signatureDate: sub.signatureDate,
      pageInitials: sub.pageInitials ? JSON.parse(sub.pageInitials) : null,
      acknowledgements: sub.acknowledgements ? JSON.parse(sub.acknowledgements) : null,
      formData: sub.formData ? (typeof sub.formData === 'string' ? JSON.parse(sub.formData) : sub.formData) : null,
      reviews: sub.reviews,
      rejectionReason: sub.reviews?.[0]?.reviewNote || null,
      booking: sub.booking,
      traveller: sub.traveller,
      member: sub.member,
    }));

    const combinedDocuments = [...mappedSubmissions, ...legacyDocs.filter((ld) => !mappedSubmissions.some((ms) => ms.filePath === ld.filePath))];

    res.json({
      metrics: {
        totalSubmitted,
        pendingReview,
        underReview,
        clarificationRequested,
        accepted,
        notAccepted,
      },
      submissions,
      documents: combinedDocuments,
    });
  } catch (error) {
    next(error);
  }
});

const verifyDocSchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED', 'ACCEPTED', 'UNDER_REVIEW', 'CLARIFICATION_REQUIRED', 'NOT_ACCEPTED']),
  rejectionReason: z.string().optional(),
  reviewNote: z.string().optional(),
  action: z.string().optional(),
});

router.put('/documents/:id/verify', async (req, res, next) => {
  try {
    const { id } = req.params;
    const body = verifyDocSchema.parse(req.body);

    const note = body.reviewNote || body.rejectionReason || null;
    let newStatus = body.status;
    if (newStatus === 'VERIFIED') newStatus = 'ACCEPTED';
    if (newStatus === 'REJECTED') newStatus = 'NOT_ACCEPTED';

    // 1. Check if DocumentSubmission
    const sub = await prisma.documentSubmission.findUnique({
      where: { id },
      include: { traveller: true, booking: true },
    });

    if (sub) {
      if (['CLARIFICATION_REQUIRED', 'NOT_ACCEPTED'].includes(newStatus) && (!note || !note.trim())) {
        return res.status(400).json({ error: 'A review note explaining the clarification or rejection is required.' });
      }

      await prisma.documentReview.create({
        data: {
          submissionId: id,
          reviewerEmail: req.user.email,
          reviewerName: req.user.name || 'Shloka Administrator',
          previousStatus: sub.status,
          newStatus,
          reviewNote: note,
        },
      });

      const updatedSub = await prisma.documentSubmission.update({
        where: { id },
        data: { status: newStatus },
      });

      if (sub.documentRef === 'SYPL-MED-2027' && sub.travellerId) {
        if (newStatus === 'ACCEPTED') {
          await prisma.traveller.update({
            where: { id: sub.travellerId },
            data: { medicalFitnessCertified: true, docVerificationStatus: 'VERIFIED' },
          });
        } else {
          await prisma.traveller.update({
            where: { id: sub.travellerId },
            data: {
              medicalFitnessCertified: false,
              docVerificationStatus: newStatus === 'NOT_ACCEPTED' ? 'REJECTED' : 'PENDING',
              rejectionReason: note,
            },
          });
        }
      }

      await prisma.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: req.user.email,
          action: 'DOCUMENT_REVIEW_DECISION',
          entity: 'DOCUMENT_SUBMISSION',
          entityId: id,
          details: JSON.stringify({ previousStatus: sub.status, newStatus, note }),
        },
      });

      return res.json({ message: `Document marked as ${newStatus}`, document: updatedSub });
    }

    // 2. Fallback to legacy UploadedDocument
    const doc = await prisma.uploadedDocument.findUnique({ where: { id } });
    if (!doc) {
      return res.status(404).json({ error: 'Document not found' });
    }

    const legacyStatus = ['ACCEPTED', 'VERIFIED'].includes(newStatus) ? 'VERIFIED' : 'REJECTED';
    const updated = await prisma.uploadedDocument.update({
      where: { id },
      data: {
        status: legacyStatus,
        rejectionReason: legacyStatus === 'REJECTED' ? note || 'Document rejected' : null,
        verifiedBy: req.user.email,
        verifiedAt: new Date(),
      },
    });

    if (doc.travellerId) {
      await prisma.traveller.update({
        where: { id: doc.travellerId },
        data: {
          docVerificationStatus: legacyStatus,
          rejectionReason: legacyStatus === 'REJECTED' ? note : null,
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'DOCUMENT_VERIFICATION_STATUS',
        entity: 'DOCUMENT',
        entityId: id,
        details: JSON.stringify({ status: legacyStatus, rejectionReason: note }),
      },
    });

    res.json({ message: `Document marked as ${legacyStatus}`, document: updated });
  } catch (error) {
    next(error);
  }
});

// 13. Refunds Management (Scoped by Division)
router.get('/refunds', async (req, res, next) => {
  try {
    const division = resolveDivision(req, 'KAILASH');
    const { q, search, status } = req.query;
    const searchTerm = (q || search || '').trim();

    const where = { division };

    if (status && status !== 'ALL' && status !== '') {
      if (status === 'REFUND_REQUESTED' || status === 'PENDING') {
        where.status = { in: ['REFUND_REQUESTED', 'PENDING'] };
      } else if (status === 'REFUND_COMPLETED' || status === 'PROCESSED') {
        where.status = { in: ['REFUND_COMPLETED', 'PROCESSED'] };
      } else {
        where.status = status;
      }
    }

    if (searchTerm) {
      where.OR = [
        { refundReference: { contains: searchTerm } },
        { cancellationReason: { contains: searchTerm } },
        { refundTransactionId: { contains: searchTerm } },
        { booking: { bookingReference: { contains: searchTerm } } },
        { booking: { contactName: { contains: searchTerm } } },
        { booking: { contactEmail: { contains: searchTerm.toLowerCase() } } },
        { booking: { contactPhone: { contains: searchTerm } } },
      ];
    }

    const refunds = await prisma.refund.findMany({
      where,
      include: {
        booking: {
          include: {
            departure: true,
            route: true,
            package: true,
            payments: { orderBy: { createdAt: 'desc' } },
            member: true,
          },
        },
        member: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ refunds, count: refunds.length });
  } catch (error) {
    next(error);
  }
});

// GET single refund by ID or reference
router.get('/refunds/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const refund = await prisma.refund.findFirst({
      where: {
        OR: [{ id }, { refundReference: id }],
      },
      include: {
        booking: {
          include: {
            departure: true,
            route: true,
            package: true,
            payments: { orderBy: { createdAt: 'desc' } },
            member: true,
          },
        },
        member: true,
      },
    });

    if (!refund) {
      return res.status(404).json({ error: 'Refund request not found' });
    }

    res.json({ refund });
  } catch (error) {
    next(error);
  }
});

const updateRefundStatusSchema = z.object({
  status: z.enum([
    'REFUND_REQUESTED',
    'UNDER_REVIEW',
    'APPROVED',
    'REJECTED',
    'REFUND_PROCESSING',
    'REFUND_COMPLETED',
    'PENDING',
    'PROCESSED',
  ]),
  adminRemarks: z.string().optional(),
  notes: z.string().optional(),
  approvedAmount: z.number().int().nonnegative().optional(),
  refundTransactionId: z.string().optional(),
});

router.put('/refunds/:id/status', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, adminRemarks, notes, approvedAmount, refundTransactionId } =
      updateRefundStatusSchema.parse(req.body);

    const refund = await prisma.refund.findFirst({
      where: { OR: [{ id }, { refundReference: id }] },
      include: { booking: true },
    });

    if (!refund) {
      return res.status(404).json({ error: 'Refund record not found' });
    }

    const incomingRemarks = adminRemarks !== undefined ? adminRemarks : notes;
    const rejectionExplanation = incomingRemarks ? incomingRemarks.trim() : '';

    // Validation: If rejecting, require administrative remarks explaining why
    if (status === 'REJECTED' && (!rejectionExplanation || rejectionExplanation.length < 5)) {
      return res.status(400).json({
        error: 'An administrative explanation (minimum 5 characters) is required when rejecting a refund request.',
      });
    }

    const remarks = incomingRemarks ? incomingRemarks.trim() : (refund.adminRemarks || refund.notes || '');

    // Validation: If marking as REFUND_COMPLETED or PROCESSED, require verified transaction ID
    if (
      (status === 'REFUND_COMPLETED' || status === 'PROCESSED') &&
      (!refundTransactionId || refundTransactionId.trim().length < 4) &&
      !refund.refundTransactionId
    ) {
      return res.status(400).json({
        error: 'A verified refund transaction/reference ID (e.g. Bank UTR, NEFT, or Gateway Refund ID) is required to mark the refund as completed.',
      });
    }

    const now = new Date();
    const normalizedStatus =
      status === 'PENDING' ? 'REFUND_REQUESTED' : status === 'PROCESSED' ? 'REFUND_COMPLETED' : status;

    const finalAmount = approvedAmount !== undefined ? approvedAmount : refund.netRefundAmount;
    const finalTxId = refundTransactionId?.trim() || refund.refundTransactionId || null;

    const updated = await prisma.$transaction(async (tx) => {
      const updatedRefund = await tx.refund.update({
        where: { id: refund.id },
        data: {
          status: normalizedStatus,
          adminRemarks: remarks,
          notes: remarks,
          netRefundAmount: finalAmount,
          refundTransactionId: finalTxId,
          approvedBy:
            normalizedStatus === 'APPROVED' || normalizedStatus === 'REFUND_PROCESSING'
              ? req.user.email
              : refund.approvedBy,
          approvedAt:
            normalizedStatus === 'APPROVED' ? now : refund.approvedAt,
          rejectedBy:
            normalizedStatus === 'REJECTED' ? req.user.email : refund.rejectedBy,
          rejectedAt:
            normalizedStatus === 'REJECTED' ? now : refund.rejectedAt,
          processedAt:
            normalizedStatus === 'REFUND_COMPLETED' ? now : refund.processedAt,
          completionDate:
            normalizedStatus === 'REFUND_COMPLETED' ? now : refund.completionDate,
        },
        include: {
          booking: {
            include: {
              package: true,
              departure: true,
              route: true,
              payments: true,
              member: true,
            },
          },
        },
      });

      // Synchronize with Booking payment status
      if (normalizedStatus === 'REFUND_COMPLETED') {
        await tx.booking.update({
          where: { id: refund.bookingId },
          data: {
            paymentStatus: 'REFUNDED',
            refundAmount: finalAmount,
          },
        });

        // Create a verified refund Payment record
        await tx.payment.create({
          data: {
            bookingId: refund.bookingId,
            division: refund.division || refund.booking?.division || 'KAILASH',
            transactionId: finalTxId ? `TX-${finalTxId}` : `REFUND-${refund.refundReference}`,
            paymentMethod: 'BANK_TRANSFER',
            paymentMode: 'BANK_TRANSFER',
            installmentType: 'FULL',
            referenceNumber: finalTxId || refund.refundReference,
            amount: finalAmount,
            currency: 'INR',
            status: 'REFUNDED',
            recordedBy: req.user.email,
            adminNotes: `Refund completed. Transaction Ref: ${finalTxId || 'Manual disbursement'}. Remarks: ${remarks || 'Refund processed.'}`,
          },
        });
      } else if (normalizedStatus === 'REJECTED') {
        // Restore booking payment status based on paid amount
        const totalPaid = refund.totalPaid || 0;
        await tx.booking.update({
          where: { id: refund.bookingId },
          data: {
            paymentStatus: totalPaid > 0 ? 'PAID' : 'UNPAID',
          },
        });
      } else if (normalizedStatus === 'APPROVED' || normalizedStatus === 'REFUND_PROCESSING') {
        await tx.booking.update({
          where: { id: refund.bookingId },
          data: {
            paymentStatus: 'REFUND_PROCESSING',
            refundAmount: finalAmount,
          },
        });
      }

      // Audit logging
      await tx.auditLog.create({
        data: {
          userId: req.user.id,
          userEmail: req.user.email,
          action: `REFUND_STATUS_${normalizedStatus}`,
          entity: 'REFUND',
          entityId: refund.id,
          details: JSON.stringify({
            status: normalizedStatus,
            adminRemarks: remarks,
            amount: finalAmount,
            refundTransactionId: finalTxId,
            bookingReference: refund.booking?.bookingReference,
          }),
          ipAddress: req.ip,
        },
      });

      return updatedRefund;
    });

    res.json({
      message: `Refund status updated to ${normalizedStatus.replace(/_/g, ' ')}`,
      refund: updated,
    });
  } catch (error) {
    next(error);
  }
});

// 14. Legal Documents CMS
router.get('/legal-documents', async (req, res, next) => {
  try {
    const documents = await prisma.legalDocument.findMany({
      orderBy: { slug: 'asc' },
    });
    res.json({ documents });
  } catch (error) {
    next(error);
  }
});

const updateLegalDocSchema = z.object({
  title: z.string().optional(),
  version: z.string().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional(),
  isApproved: z.boolean().optional(),
  contentMarkdown: z.string().optional(),
});

router.put('/legal-documents/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = updateLegalDocSchema.parse(req.body);

    const updated = await prisma.legalDocument.update({
      where: { id },
      data,
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'LEGAL_DOC_UPDATED',
        entity: 'LEGAL_DOCUMENT',
        entityId: id,
        details: JSON.stringify(data),
      },
    });

    res.json({ message: 'Legal document updated successfully', document: updated });
  } catch (error) {
    next(error);
  }
});

// 15. Gallery CMS
router.get('/gallery', async (req, res, next) => {
  try {
    const items = await prisma.galleryItem.findMany({
      orderBy: { displayOrder: 'asc' },
    });
    res.json({ items });
  } catch (error) {
    next(error);
  }
});

const galleryItemSchema = z.object({
  title: z.string().min(2),
  category: z.enum(['KAILASH', 'MANSAROVAR', 'PARIKRAMA', 'RITUALS', 'TREK']),
  imageUrl: z.string().min(1),
  thumbnailUrl: z.string().optional(),
  caption: z.string().optional(),
  displayOrder: z.number().int().default(0),
  isPublished: z.boolean().default(true),
});

router.post('/gallery', async (req, res, next) => {
  try {
    const data = galleryItemSchema.parse(req.body);
    const item = await prisma.galleryItem.create({ data });
    res.status(201).json({ message: 'Gallery item added', item });
  } catch (error) {
    next(error);
  }
});

router.delete('/gallery/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    await prisma.galleryItem.delete({ where: { id } });
    res.json({ message: 'Gallery item deleted' });
  } catch (error) {
    next(error);
  }
});

// 16. Support Tickets
router.get('/support-tickets', async (req, res, next) => {
  try {
    const tickets = await prisma.supportTicket.findMany({
      orderBy: { createdAt: 'desc' },
    });
    res.json({ tickets });
  } catch (error) {
    next(error);
  }
});

router.put('/support-tickets/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = z.object({
      status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']),
      adminNotes: z.string().optional(),
    }).parse(req.body);

    const updated = await prisma.supportTicket.update({
      where: { id },
      data: {
        status,
        ...(adminNotes !== undefined && { adminNotes }),
      },
    });

    res.json({ message: 'Support ticket updated', ticket: updated });
  } catch (error) {
    next(error);
  }
});

// 17. Admin Profile & Master Password Change
router.post('/change-password', async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = z.object({
      currentPassword: z.string().min(1, 'Current password is required'),
      newPassword: z.string().min(8, 'New password must be at least 8 characters long'),
    }).parse(req.body);

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
    });

    if (!user) {
      return res.status(404).json({ error: 'Administrator account not found.' });
    }

    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValid) {
      return res.status(400).json({ error: 'Current password does not match.' });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: newHash,
        mustChangePassword: false,
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        userEmail: user.email,
        action: 'ADMIN_PASSWORD_CHANGED',
        entity: 'USER',
        entityId: user.id,
        details: JSON.stringify({ ip: req.ip, timestamp: new Date().toISOString() }),
      },
    });

    res.json({
      message: 'Password changed successfully. Your account is secured.',
      user: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        role: updated.role,
        mustChangePassword: false,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.put('/profile', async (req, res, next) => {
  try {
    const { name, phone } = z.object({
      name: z.string().trim().min(2, 'Administrator Full Name must be at least 2 characters').optional(),
      phone: z
        .string()
        .trim()
        .optional()
        .nullable()
        .refine((val) => {
          if (!val || val === '') return true;
          const digits = val.replace(/\D/g, '');
          return digits.length >= 8 && digits.length <= 15;
        }, 'Emergency phone number must contain a valid number with at least 8 digits'),
    }).parse(req.body);

    const cleanName = name !== undefined ? name.trim() : undefined;
    const cleanPhone = phone !== undefined ? (phone && phone.trim() !== '' ? phone.trim() : null) : undefined;

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(cleanName !== undefined && { name: cleanName }),
        ...(cleanPhone !== undefined && { phone: cleanPhone }),
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        userEmail: req.user.email,
        action: 'ADMIN_PROFILE_UPDATED',
        entity: 'USER',
        entityId: req.user.id,
        details: JSON.stringify({ ip: req.ip, updatedFields: { name: cleanName, phone: cleanPhone } }),
      },
    });

    res.json({
      message: 'Administrator profile updated successfully',
      user: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        phone: updated.phone,
        role: updated.role,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
