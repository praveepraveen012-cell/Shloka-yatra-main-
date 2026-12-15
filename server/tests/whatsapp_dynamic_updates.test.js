import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import app from '../src/index.js';
import prisma from '../src/prisma.js';
import { bootstrapAdmin, ADMIN_TEMPORARY_PASSWORD } from '../src/bootstrap.js';
import {
  computeBookingFinancialSummary,
  computeBookingDocumentSummary,
} from '../src/utils/whatsappSummary.js';

const request = supertest(app);

test('Dynamic WhatsApp Payment & Document Summary — All 10 Scenarios', async (t) => {
  const baseTraveller = { id: 'trav-1', fullName: 'Praveen Test' };

  await t.test('1. No payment and no documents submitted', () => {
    const booking = {
      totalAmount: 367500,
      paymentStatus: 'UNPAID',
      payments: [],
      refunds: [],
      travellers: [baseTraveller],
      documentSubmissions: [],
      uploadedDocuments: [],
    };
    const fin = computeBookingFinancialSummary(booking);
    const docs = computeBookingDocumentSummary(booking);
    assert.equal(fin.totalPaid, 0);
    assert.equal(fin.balanceDue, 367500);
    assert.equal(fin.effectivePaymentStatus, 'UNPAID');
    assert.equal(fin.isFullyPaid, false);
    assert.equal(docs.missing.length, 3);
    assert.equal(docs.allSubmitted, false);
  });

  await t.test('2. Partial payment and no documents submitted', () => {
    const booking = {
      totalAmount: 367500,
      paymentStatus: 'PARTIALLY_PAID',
      payments: [{ amount: 100000, status: 'SUCCESS' }],
      refunds: [],
      travellers: [baseTraveller],
      documentSubmissions: [],
    };
    const fin = computeBookingFinancialSummary(booking);
    const docs = computeBookingDocumentSummary(booking);
    assert.equal(fin.totalPaid, 100000);
    assert.equal(fin.balanceDue, 267500);
    assert.equal(fin.effectivePaymentStatus, 'PARTIALLY PAID');
    assert.equal(docs.missing.length, 3);
  });

  await t.test('3. Partial payment with some documents submitted', () => {
    const booking = {
      totalAmount: 367500,
      paymentStatus: 'PARTIALLY_PAID',
      payments: [{ amount: 150000, status: 'SUCCESS' }],
      refunds: [],
      travellers: [baseTraveller],
      documentSubmissions: [
        { travellerId: 'trav-1', documentRef: 'SYPL-RISK-2027', status: 'SUBMITTED_PENDING_REVIEW' },
      ],
    };
    const fin = computeBookingFinancialSummary(booking);
    const docs = computeBookingDocumentSummary(booking);
    assert.equal(fin.totalPaid, 150000);
    assert.equal(fin.balanceDue, 217500);
    assert.equal(docs.awaitingVerification.length, 1);
    assert.equal(docs.missing.length, 2);
  });

  await t.test('4. Full payment with documents pending', () => {
    const booking = {
      totalAmount: 367500,
      paymentStatus: 'PAID',
      payments: [{ amount: 367500, status: 'SUCCESS' }],
      refunds: [],
      travellers: [baseTraveller],
      documentSubmissions: [],
    };
    const fin = computeBookingFinancialSummary(booking);
    const docs = computeBookingDocumentSummary(booking);
    assert.equal(fin.totalPaid, 367500);
    assert.equal(fin.balanceDue, 0);
    assert.equal(fin.isFullyPaid, true);
    assert.equal(fin.effectivePaymentStatus, 'FULLY PAID');
    assert.equal(docs.missing.length, 3);
  });

  await t.test('5. Full payment with all documents submitted and verified', () => {
    const booking = {
      totalAmount: 367500,
      paymentStatus: 'PAID',
      payments: [{ amount: 367500, status: 'SUCCESS' }],
      refunds: [],
      travellers: [baseTraveller],
      documentSubmissions: [
        { travellerId: 'trav-1', documentRef: 'SYPL-RISK-2027', status: 'VERIFIED_ACCEPTED' },
        { travellerId: 'trav-1', documentRef: 'SYPL-MED-2027', status: 'VERIFIED_ACCEPTED' },
        { travellerId: 'trav-1', documentRef: 'SYPL-INS-2027', status: 'VERIFIED_ACCEPTED' },
      ],
    };
    const fin = computeBookingFinancialSummary(booking);
    const docs = computeBookingDocumentSummary(booking);
    assert.equal(fin.totalPaid, 367500);
    assert.equal(fin.balanceDue, 0);
    assert.equal(fin.isFullyPaid, true);
    assert.equal(docs.allSubmitted, true);
    assert.equal(docs.allVerified, true);
    assert.equal(docs.missing.length, 0);
  });

  await t.test('6. Payment awaiting verification is NOT counted as paid', () => {
    const booking = {
      totalAmount: 367500,
      paymentStatus: 'PENDING_VERIFICATION',
      payments: [{ amount: 367500, status: 'PENDING_VERIFICATION' }],
      refunds: [],
      travellers: [baseTraveller],
      documentSubmissions: [],
    };
    const fin = computeBookingFinancialSummary(booking);
    assert.equal(fin.totalPaid, 0);
    assert.equal(fin.pendingVerificationAmount, 367500);
    assert.equal(fin.balanceDue, 367500);
    assert.equal(fin.effectivePaymentStatus, 'PENDING VERIFICATION');
    assert.equal(fin.isFullyPaid, false);
  });

  await t.test('7. Rejected payment is NOT counted as paid', () => {
    const booking = {
      totalAmount: 367500,
      paymentStatus: 'REJECTED',
      payments: [{ amount: 367500, status: 'FAILED' }],
      refunds: [],
      travellers: [baseTraveller],
      documentSubmissions: [
        { travellerId: 'trav-1', documentRef: 'SYPL-MED-2027', status: 'REJECTED_NOT_ACCEPTED' },
      ],
    };
    const fin = computeBookingFinancialSummary(booking);
    const docs = computeBookingDocumentSummary(booking);
    assert.equal(fin.totalPaid, 0);
    assert.equal(fin.rejectedAmount, 367500);
    assert.equal(fin.balanceDue, 367500);
    assert.equal(fin.effectivePaymentStatus, 'REJECTED');
    assert.equal(docs.rejected.length, 1);
  });

  await t.test('8. Multiple partial payments aggregate accurately without double-counting', () => {
    const booking = {
      totalAmount: 367500,
      paymentStatus: 'PARTIALLY_PAID',
      payments: [
        { amount: 25000, status: 'SUCCESS' },
        { amount: 75000, status: 'SUCCESS' },
        { amount: 50000, status: 'SUCCESS' },
        { amount: 50000, status: 'FAILED' },
      ],
      refunds: [],
      travellers: [baseTraveller],
      documentSubmissions: [],
    };
    const fin = computeBookingFinancialSummary(booking);
    assert.equal(fin.totalPaid, 150000);
    assert.equal(fin.balanceDue, 217500);
    assert.equal(fin.effectivePaymentStatus, 'PARTIALLY PAID');
  });

  await t.test('9. Live E2E: Offline payment verified by admin updates live booking financialSummary & documentSummary', async () => {
    await bootstrapAdmin();
    const loginRes = await request.post('/api/auth/login').send({
      email: process.env.ADMIN_DEFAULT_EMAIL || 'admin@shlloka.com',
      password: ADMIN_TEMPORARY_PASSWORD || process.env.ADMIN_DEFAULT_PASSWORD || 'ShlokaAdmin@2027',
    });
    assert.equal(loginRes.status, 200);
    const adminToken = loginRes.body.token;

    const [depRes, routeRes] = await Promise.all([
      request.get('/api/departures'),
      request.get('/api/routes'),
    ]);
    const dep = (depRes.body.departures || [])[0];
    const route = (routeRes.body.routes || [])[0];
    assert.ok(dep);
    assert.ok(route);

    const createRes = await request.post('/api/bookings').send({
      departureId: dep.id,
      routeId: route.id,
      passportType: 'INDIAN',
      contactName: 'WhatsApp Live Test',
      contactEmail: `wa_live_${Date.now()}@example.com`,
      contactPhone: '+919876543210',
      paymentMethod: 'OFFLINE_TEST',
      travellers: [
        {
          fullName: 'WhatsApp Live Test',
          passportNumber: 'W1234567',
          nationality: 'Indian',
          age: 40,
          gender: 'MALE',
          emergencyContactName: 'Emergency',
          emergencyContactPhone: '+919876543211',
        },
      ],
    });
    assert.equal(createRes.status, 201);
    const bookingId = createRes.body.booking.id;

    try {
      // Before verification: pending verification, 0 paid
      const beforeRes = await request
        .get(`/api/admin/bookings/${bookingId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(beforeRes.status, 200);
      assert.equal(beforeRes.body.booking.financialSummary.totalPaid, 0);
      assert.equal(beforeRes.body.booking.financialSummary.effectivePaymentStatus, 'PENDING VERIFICATION');
      assert.equal(beforeRes.body.booking.documentSummary.missing.length, 3);

      // Verify offline payment
      const verifyRes = await request
        .put(`/api/admin/bookings/${bookingId}/verify-offline-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ verifiedAmount: beforeRes.body.booking.totalAmount, referenceNumber: `UTR-WA-${Date.now()}` });
      assert.equal(verifyRes.status, 200);

      // After verification: full paid, 0 balance
      const afterRes = await request
        .get(`/api/admin/bookings/${bookingId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(afterRes.status, 200);
      assert.equal(afterRes.body.booking.financialSummary.totalPaid, afterRes.body.booking.totalAmount);
      assert.equal(afterRes.body.booking.financialSummary.balanceDue, 0);
      assert.equal(afterRes.body.booking.financialSummary.isFullyPaid, true);
      assert.equal(afterRes.body.booking.financialSummary.effectivePaymentStatus, 'FULLY PAID');
    } finally {
      await prisma.payment.deleteMany({ where: { bookingId } }).catch(() => {});
      await prisma.traveller.deleteMany({ where: { bookingId } }).catch(() => {});
      await prisma.booking.deleteMany({ where: { id: bookingId } }).catch(() => {});
    }
  });

  await t.test('10. Refunded or adjusted payment is deducted and never counted as cleared paid', () => {
    const partialRefundBooking = {
      totalAmount: 367500,
      paymentStatus: 'PARTIALLY_PAID',
      payments: [{ amount: 200000, status: 'SUCCESS' }],
      refunds: [{ amount: 50000, refundAmount: 50000, status: 'REFUND_COMPLETED' }],
      travellers: [baseTraveller],
      documentSubmissions: [],
    };
    const finPartial = computeBookingFinancialSummary(partialRefundBooking);
    assert.equal(finPartial.totalPaid, 150000);
    assert.equal(finPartial.balanceDue, 217500);

    const fullRefundBooking = {
      totalAmount: 367500,
      paymentStatus: 'REFUNDED',
      payments: [{ amount: 367500, status: 'REFUNDED' }],
      refunds: [{ refundAmount: 367500, status: 'REFUND_COMPLETED' }],
      travellers: [baseTraveller],
      documentSubmissions: [],
    };
    const finFull = computeBookingFinancialSummary(fullRefundBooking);
    assert.equal(finFull.totalPaid, 0);
    assert.equal(finFull.balanceDue, 367500);
    assert.equal(finFull.effectivePaymentStatus, 'REFUNDED');
  });
});
