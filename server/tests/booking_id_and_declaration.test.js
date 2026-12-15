import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import app from '../src/index.js';
import prisma from '../src/prisma.js';
import { syncDepartureSeats } from '../src/services/departureSeats.service.js';
import {
  resolveOptionCode,
  resolveBatchCode,
} from '../src/utils/bookingReference.js';

const request = supertest(app);

describe('Booking ID Format (SY2027<Option><Batch><Seq3>) & Independent Page Declaration Suite', async () => {
  const createdBookingIds = [];
  const affectedDepartureIds = new Set();
  let routeOpt1;
  let routeOpt2;
  let depBatch2;
  let depBatch3;

  before(async () => {
    routeOpt1 = await prisma.route.findFirst({ where: { code: 'bus-both-ways' } });
    routeOpt2 = await prisma.route.findFirst({ where: { code: 'flight-to-lhasa' } });
    depBatch2 = await prisma.departure.findFirst({ where: { batchNumber: 2 } });
    depBatch3 = await prisma.departure.findFirst({ where: { batchNumber: 3 } });
  });

  after(async () => {
    for (const id of createdBookingIds) {
      await prisma.booking.deleteMany({ where: { id } });
    }
    for (const depId of affectedDepartureIds) {
      await syncDepartureSeats(depId, prisma);
    }
  });

  const buildTraveller = (name = 'Test Devotee') => ({
    fullName: name,
    passportNumber: 'P9876543',
    nationality: 'Indian',
    age: 38,
    gender: 'MALE',
    medicalFitnessCertified: true,
    dietaryPreference: 'PURE_VEGETARIAN',
    emergencyContactName: 'Emergency Contact',
    emergencyContactPhone: '+919876500000',
    isPrimary: true,
  });

  it('1. Unit: resolveOptionCode and resolveBatchCode map routes and departures to stable numeric codes', () => {
    assert.equal(resolveOptionCode({ code: 'bus-both-ways', routeNumber: 1 }), 1);
    assert.equal(resolveOptionCode({ code: 'flight-to-lhasa', routeNumber: 2 }), 2);
    assert.equal(resolveOptionCode({ code: 'lhasa-ali-pulan', routeNumber: 3 }), 3);
    assert.equal(resolveOptionCode({ code: 'dwaraka-somnath', routeNumber: 4 }), 4);
    assert.equal(resolveOptionCode({ code: 'kamakhya-arunachal', routeNumber: 5 }), 5);
    assert.equal(resolveBatchCode({ batchNumber: 2 }), 2);
    assert.equal(resolveBatchCode({ batchNumber: 9 }), 9);
  });

  it('2. Sequential SY2027<Option><Batch><Seq3> IDs increment cleanly and reflect chosen option & batch', async () => {
    const res1 = await request.post('/api/bookings').send({
      departureId: depBatch2.id,
      routeId: routeOpt1.id,
      packageId: 'kailash-mansarovar-2027',
      passportType: 'INDIAN',
      contactName: 'Seq Tester 1',
      contactEmail: 'seq1@shloka.test',
      contactPhone: '+919900000001',
      paymentMethod: 'OFFLINE_TEST',
      travellers: [buildTraveller('Seq Tester 1')],
    });
    assert.equal(res1.status, 201);
    const ref1 = res1.body.booking.bookingReference;
    createdBookingIds.push(res1.body.booking.id);
    affectedDepartureIds.add(depBatch2.id);

    assert.match(ref1, /^SY202712\d{3}$/, `Expected SY202712XXX, got ${ref1}`);

    const res2 = await request.post('/api/bookings').send({
      departureId: depBatch2.id,
      routeId: routeOpt1.id,
      packageId: 'kailash-mansarovar-2027',
      passportType: 'INDIAN',
      contactName: 'Seq Tester 2',
      contactEmail: 'seq2@shloka.test',
      contactPhone: '+919900000002',
      paymentMethod: 'OFFLINE_TEST',
      travellers: [buildTraveller('Seq Tester 2')],
    });
    assert.equal(res2.status, 201);
    const ref2 = res2.body.booking.bookingReference;
    createdBookingIds.push(res2.body.booking.id);

    const seq1 = parseInt(ref1.slice('SY202712'.length), 10);
    const seq2 = parseInt(ref2.slice('SY202712'.length), 10);
    assert.equal(seq2, seq1 + 1, `Expected sequential increment: ${ref1} -> ${ref2}`);

    // Different option (2) and batch (3) -> SY202723XXX
    const res3 = await request.post('/api/bookings').send({
      departureId: depBatch3.id,
      routeId: routeOpt2.id,
      packageId: 'kailash-mansarovar-2027',
      passportType: 'INDIAN',
      contactName: 'Seq Tester 3',
      contactEmail: 'seq3@shloka.test',
      contactPhone: '+919900000003',
      paymentMethod: 'OFFLINE_TEST',
      travellers: [buildTraveller('Seq Tester 3')],
    });
    assert.equal(res3.status, 201);
    createdBookingIds.push(res3.body.booking.id);
    affectedDepartureIds.add(depBatch3.id);
    assert.match(res3.body.booking.bookingReference, /^SY202723\d{3}$/);
  });

  it('3. Simultaneous concurrent bookings never produce duplicate booking IDs and payment retry preserves reference', async () => {
    const makeReq = (i) =>
      request.post('/api/bookings').send({
        departureId: depBatch3.id,
        routeId: routeOpt2.id,
        packageId: 'kailash-mansarovar-2027',
        passportType: 'INDIAN',
        contactName: `Concurrent ${i}`,
        contactEmail: `concurrent${i}@shloka.test`,
        contactPhone: `+91990000001${i}`,
        paymentMethod: 'OFFLINE_TEST',
        travellers: [buildTraveller(`Concurrent ${i}`)],
      });

    const results = await Promise.all([makeReq(1), makeReq(2), makeReq(3)]);
    for (const r of results) {
      assert.equal(r.status, 201, `Concurrent booking failed: ${JSON.stringify(r.body)}`);
      createdBookingIds.push(r.body.booking.id);
    }
    const refs = results.map((r) => r.body.booking.bookingReference);
    assert.equal(new Set(refs).size, 3, `Expected 3 unique booking references, got: ${refs.join(', ')}`);

    // Payment create-order / retry preserves bookingReference
    const target = results[0].body.booking;
    const orderRes = await request.post('/api/payments/create-order').send({
      bookingId: target.id,
      installmentType: 'REGISTRATION',
    });
    assert.equal(orderRes.status, 200);
    const reloaded = await prisma.booking.findUnique({ where: { id: target.id } });
    assert.equal(reloaded.bookingReference, target.bookingReference);
  });

  it('4. Backend rejects incomplete per-page declaration agreements and accepts when all 5 pages are agreed', async () => {
    const incompleteRes = await request.post('/api/bookings').send({
      departureId: depBatch2.id,
      routeId: routeOpt1.id,
      packageId: 'kailash-mansarovar-2027',
      passportType: 'INDIAN',
      contactName: 'Incomplete Decl',
      contactEmail: 'incomp@shloka.test',
      contactPhone: '+919900000099',
      paymentMethod: 'OFFLINE_TEST',
      travellers: [buildTraveller('Incomplete Decl')],
      riskDeclaration: {
        documentRef: 'SYPL-RISK-2027',
        version: '2027-V1',
        pageAgreements: { 1: true, 2: false, 3: false, 4: false, 5: false },
      },
    });
    assert.equal(incompleteRes.status, 400);
    assert.match(incompleteRes.body.error, /All 5 declaration pages/);

    const completeRes = await request.post('/api/bookings').send({
      departureId: depBatch2.id,
      routeId: routeOpt1.id,
      packageId: 'kailash-mansarovar-2027',
      passportType: 'INDIAN',
      contactName: 'Complete Decl',
      contactEmail: 'comp@shloka.test',
      contactPhone: '+919900000098',
      paymentMethod: 'OFFLINE_TEST',
      travellers: [buildTraveller('Complete Decl')],
      consent: {
        termsAccepted: true,
        cancellationAccepted: true,
        scheduleAccepted: true,
        riskAcknowledged: true,
        privacyConsent: true,
      },
      riskDeclaration: {
        documentRef: 'SYPL-RISK-2027',
        version: '2027-V1',
        pageAgreements: { 1: true, 2: true, 3: true, 4: true, 5: true },
        pageAgreedAt: {
          1: new Date().toISOString(),
          2: new Date().toISOString(),
          3: new Date().toISOString(),
          4: new Date().toISOString(),
          5: new Date().toISOString(),
        },
      },
    });
    assert.equal(completeRes.status, 201);
    createdBookingIds.push(completeRes.body.booking.id);
    assert.match(completeRes.body.booking.bookingReference, /^SY202712\d{3}$/);
  });
});
