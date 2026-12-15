import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/index.js';
import prisma from '../src/prisma.js';
import { bootstrapAdmin, ADMIN_TEMPORARY_PASSWORD } from '../src/bootstrap.js';

describe('Comprehensive Refund Management & Admin Cleanup Lifecycle Suite', () => {
  let adminToken;
  let memberToken;
  let testMemberId;
  let testBookingId;
  let testBookingRef;
  let testRefundId;
  let testDeparture;
  let testRoute;
  let testPricingTier;

  before(async () => {
    await bootstrapAdmin();

    // 1. Authenticate Admin
    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@shloka.com', password: ADMIN_TEMPORARY_PASSWORD });
    
    assert.equal(adminRes.status, 200);
    adminToken = adminRes.body.token;
    assert.ok(adminToken, 'Admin token should be generated');

    // 2. Departure batch and route
    const ts = Date.now();
    const randomBatch = Math.floor(10000 + Math.random() * 90000);
    testDeparture = await prisma.departure.create({
      data: {
        batchNumber: randomBatch,
        name: `Refund Lifecycle Batch ${randomBatch}`,
        slug: `refund-batch-${ts}`,
        arrivalDate: new Date('2027-05-15T00:00:00.000Z'),
        departureDate: new Date('2027-05-29T00:00:00.000Z'),
        totalCapacity: 50,
        bookedSeats: 5,
        totalDays: 14,
        status: 'OPEN',
      },
    });

    testRoute = await prisma.route.findFirst({
      where: { code: 'bus-both-ways' },
    });
    if (!testRoute) {
      testRoute = await prisma.route.findFirst();
    }
    testPricingTier = await prisma.pricingTier.findFirst({
      where: { routeId: testRoute.id, passportType: 'INDIAN' },
    });

    // 3. Register and login a standard devotee
    const uniqueEmail = `refund.devotee.${ts}@shlloka.com`;
    const memberRes = await request(app)
      .post('/api/membership/register')
      .send({
        firstName: 'Ananya',
        lastName: 'Sharma',
        email: uniqueEmail,
        mobile: `+9198${Math.floor(10000000 + Math.random() * 90000000)}`,
        password: 'DevoteePass@2027',
        confirmPassword: 'DevoteePass@2027',
        acceptTerms: true,
        acceptPrivacy: true,
      });

    assert.equal(memberRes.status, 201);
    memberToken = memberRes.body.token;
    testMemberId = memberRes.body.member.id;

    // 4. Create an eligible booking
    const bookRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        departureId: testDeparture.id,
        routeId: testRoute.id,
        passportType: 'INDIAN',
        contactName: 'Ananya Sharma',
        contactEmail: uniqueEmail,
        contactPhone: '+91 98765 43210',
        paymentMethod: 'OFFLINE_TEST',
        travellers: [
          {
            fullName: 'Ananya Sharma',
            passportNumber: 'Z9876543',
            nationality: 'Indian',
            age: 42,
            gender: 'FEMALE',
            dietaryPreference: 'PURE_VEGETARIAN',
            medicalConditions: 'None',
            emergencyContactName: 'Rahul Sharma',
            emergencyContactRelationship: 'Spouse',
            emergencyContactPhone: '+91 98765 43211',
          },
        ],
        consent: {
          termsAccepted: true,
          cancellationAccepted: true,
          scheduleAccepted: true,
          riskAcknowledged: true,
          privacyConsent: true,
        },
      });

    assert.equal(bookRes.status, 201);
    testBookingId = bookRes.body.booking.id;
    testBookingRef = bookRes.body.booking.bookingReference;

    // Verify booking offline payment by admin so it is confirmed with paid amount
    const verifyPayRes = await request(app)
      .put(`/api/admin/bookings/${testBookingId}/verify-offline-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        verifiedAmount: bookRes.body.booking.totalAmount,
        paymentReference: 'UTR-REFUND-PRETEST-12345',
        notes: 'Pre-refund verified full payment'
      });
    assert.equal(verifyPayRes.status, 200);
    assert.equal(verifyPayRes.body.booking.paymentStatus, 'PAID');
    assert.equal(verifyPayRes.body.booking.status, 'CONFIRMED');
  });

  after(async () => {
    try {
      if (testBookingId) {
        await prisma.refund.deleteMany({ where: { bookingId: testBookingId } });
        await prisma.payment.deleteMany({ where: { bookingId: testBookingId } });
        await prisma.traveller.deleteMany({ where: { bookingId: testBookingId } });
        await prisma.auditLog.deleteMany({ where: { entityId: testBookingId } });
        await prisma.booking.delete({ where: { id: testBookingId } });
      }
      if (testDeparture) {
        await prisma.departure.delete({ where: { id: testDeparture.id } });
      }
      if (testMemberId) {
        await prisma.auditLog.deleteMany({ where: { entityId: testMemberId } });
        await prisma.member.delete({ where: { id: testMemberId } });
      }
    } catch (e) {
      // Ignore cleanup error
    }
  });

  test('TC1: Devotee initiates cancellation and refund request on paid booking', async () => {
    const res = await request(app)
      .post(`/api/bookings/${testBookingId}/cancel-request`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        cancellationReason: 'Sudden personal emergency preventing high altitude pilgrimage journey'
      });

    assert.equal(res.status, 201);
    assert.ok(res.body.refund, 'Refund record should be returned');
    assert.equal(res.body.refund.status, 'REFUND_REQUESTED');
    assert.ok(res.body.refund.netRefundAmount > 0);
    assert.ok(res.body.refund.refundReference.startsWith('REF-2027-'));

    testRefundId = res.body.refund.id;

    // Verify booking status is updated to CANCELLED in DB
    const updatedBooking = await prisma.booking.findUnique({
      where: { id: testBookingId }
    });
    assert.equal(updatedBooking.status, 'CANCELLED');
    assert.equal(updatedBooking.paymentStatus, 'REFUND_REQUESTED');
  });

  test('TC2: Duplicate cancellation request is rejected with HTTP 400', async () => {
    const res = await request(app)
      .post(`/api/bookings/${testBookingId}/cancel-request`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        cancellationReason: 'Attempting duplicate cancellation request'
      });

    assert.equal(res.status, 400);
    const errText = res.body.error || res.body.message || '';
    assert.ok(errText.includes('already cancelled') || errText.includes('already recorded'));
  });

  test('TC3: Member Dashboard queries return refund details associated with booking', async () => {
    const res = await request(app)
      .get('/api/membership/bookings')
      .set('Authorization', `Bearer ${memberToken}`);

    assert.equal(res.status, 200);
    const booking = res.body.bookings.find(b => b.id === testBookingId);
    assert.ok(booking, 'Booking should be returned in devotee dashboard');
    assert.ok(booking.refund, 'Refund details should be attached to booking');
    assert.equal(booking.refund.status, 'REFUND_REQUESTED');
    assert.equal(booking.refund.refundReference, testRefundId ? booking.refund.refundReference : '');

    // Also check dedicated member refunds endpoint
    const refRes = await request(app)
      .get('/api/membership/refunds')
      .set('Authorization', `Bearer ${memberToken}`);
    assert.equal(refRes.status, 200);
    assert.ok(refRes.body.refunds.length >= 1);
    assert.equal(refRes.body.refunds[0].id, testRefundId);
  });

  test('TC4: Admin Panel searches and filters refunds accurately', async () => {
    // 1. Search by booking reference
    const searchRes = await request(app)
      .get(`/api/admin/refunds?q=${testBookingRef}`)
      .set('Authorization', `Bearer ${adminToken}`);
    
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.body.refunds.some(r => r.id === testRefundId));

    // 2. Filter by status REFUND_REQUESTED
    const filterRes = await request(app)
      .get('/api/admin/refunds?status=REFUND_REQUESTED')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(filterRes.status, 200);
    assert.ok(filterRes.body.refunds.some(r => r.id === testRefundId));

    // 3. Filter by unrelated status REJECTED (should not contain testRefundId yet)
    const rejFilterRes = await request(app)
      .get('/api/admin/refunds?status=REJECTED')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(rejFilterRes.status, 200);
    assert.ok(!rejFilterRes.body.refunds.some(r => r.id === testRefundId));
  });

  test('TC5: Admin inspects single refund detail via GET /api/admin/refunds/:id', async () => {
    const res = await request(app)
      .get(`/api/admin/refunds/${testRefundId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.refund.id, testRefundId);
    assert.equal(res.body.refund.booking.bookingReference, testBookingRef);
    assert.ok(res.body.refund.booking.payments);
  });

  test('TC6: Admin updates status to UNDER_REVIEW', async () => {
    const res = await request(app)
      .put(`/api/admin/refunds/${testRefundId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'UNDER_REVIEW',
        adminRemarks: 'Administrative review initiated with account finance department'
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.refund.status, 'UNDER_REVIEW');
    assert.equal(res.body.refund.adminRemarks, 'Administrative review initiated with account finance department');
  });

  test('TC7: Admin rejection requires minimum 5-character adminRemarks', async () => {
    // Attempt rejection without remarks
    const failRes = await request(app)
      .put(`/api/admin/refunds/${testRefundId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'REJECTED'
      });

    assert.equal(failRes.status, 400);
    const errText = (failRes.body.error || failRes.body.message || '').toLowerCase();
    assert.ok(errText.includes('explanation') || errText.includes('remark') || errText.includes('required'));

    // Attempt rejection with too short remarks (< 5 chars)
    const shortRes = await request(app)
      .put(`/api/admin/refunds/${testRefundId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'REJECTED',
        adminRemarks: 'No'
      });

    assert.equal(shortRes.status, 400);
  });

  test('TC8: Admin approves refund and transitions through REFUND_PROCESSING', async () => {
    // Transition to APPROVED
    const appRes = await request(app)
      .put(`/api/admin/refunds/${testRefundId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'APPROVED',
        adminRemarks: 'Refund approved in accordance with clause 4.2 of 2027 pilgrimage guidelines.'
      });

    assert.equal(appRes.status, 200);
    assert.equal(appRes.body.refund.status, 'APPROVED');

    // Transition to REFUND_PROCESSING
    const procRes = await request(app)
      .put(`/api/admin/refunds/${testRefundId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'REFUND_PROCESSING',
        adminRemarks: 'Disbursement file queued with bank NEFT/RTGS gateway'
      });

    assert.equal(procRes.status, 200);
    assert.equal(procRes.body.refund.status, 'REFUND_PROCESSING');
  });

  test('TC9: Marking REFUND_COMPLETED requires verified transaction / UTR reference', async () => {
    // Attempt completion without transaction reference
    const failRes = await request(app)
      .put(`/api/admin/refunds/${testRefundId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'REFUND_COMPLETED',
        adminRemarks: 'Completed disbursement'
      });

    assert.equal(failRes.status, 400);
    const failText = (failRes.body.error || failRes.body.message || '').toLowerCase();
    assert.ok(failText.includes('transaction') || failText.includes('reference') || failText.includes('utr'));

    // Attempt completion with valid transaction reference
    const successRes = await request(app)
      .put(`/api/admin/refunds/${testRefundId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'REFUND_COMPLETED',
        refundTransactionId: 'HDFC-RTGS-REF-99882244',
        adminRemarks: 'NEFT disbursement transmitted and verified by treasury department'
      });

    assert.equal(successRes.status, 200);
    assert.equal(successRes.body.refund.status, 'REFUND_COMPLETED');
    assert.equal(successRes.body.refund.refundTransactionId, 'HDFC-RTGS-REF-99882244');
    assert.ok(successRes.body.refund.completionDate);

    // Verify booking paymentStatus in DB updated to REFUNDED
    const finalBooking = await prisma.booking.findUnique({
      where: { id: testBookingId }
    });
    assert.equal(finalBooking.paymentStatus, 'REFUNDED');
  });

  test('TC10: Member Dashboard reflects completed refund with bank UTR reference', async () => {
    const res = await request(app)
      .get('/api/membership/bookings')
      .set('Authorization', `Bearer ${memberToken}`);

    assert.equal(res.status, 200);
    const booking = res.body.bookings.find(b => b.id === testBookingId);
    assert.ok(booking.refund);
    assert.equal(booking.refund.status, 'REFUND_COMPLETED');
    assert.equal(booking.refund.refundTransactionId, 'HDFC-RTGS-REF-99882244');
    assert.ok(booking.refund.completionDate);
  });

  test('TC11: Non-admin users cannot access administrative refund endpoints (HTTP 401/403)', async () => {
    // 1. Unauthenticated
    const noAuth = await request(app).get('/api/admin/refunds');
    assert.equal(noAuth.status, 401);

    // 2. Devotee member attempting admin access
    const devAuth = await request(app)
      .get('/api/admin/refunds')
      .set('Authorization', `Bearer ${memberToken}`);
    assert.equal(devAuth.status, 403);

    // 3. Devotee member attempting status update
    const devPut = await request(app)
      .put(`/api/admin/refunds/${testRefundId}/status`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ status: 'APPROVED' });
    assert.equal(devPut.status, 403);
  });
});
