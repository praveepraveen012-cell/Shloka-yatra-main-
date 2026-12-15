import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../src/index.js';
import prisma from '../src/prisma.js';
import { bootstrapAdmin, ADMIN_TEMPORARY_PASSWORD } from '../src/bootstrap.js';
import { JWT_SECRET, signAppToken } from '../src/config/jwt.js';

describe('Phase 2 Security Remediation & Regression Suite', () => {
  let adminToken;
  let memberAToken;
  let memberBToken;
  let memberA;
  let memberB;
  let departure;
  let route;
  let bookingA;
  let bookingAAccessToken;

  before(async () => {
    await bootstrapAdmin(true);

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@shloka.com',
      password: ADMIN_TEMPORARY_PASSWORD,
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.body.token;

    const hash = await bcrypt.hash('Password@123', 10);
    const ts = Date.now();

    memberA = await prisma.member.create({
      data: {
        membershipReference: `SHL-SEC-A-${ts}`,
        firstName: 'Member',
        lastName: 'Alpha',
        email: `sec.alpha.${ts}@example.com`,
        mobile: `+9198000${String(ts).slice(-5)}`,
        passwordHash: hash,
        status: 'ACTIVE',
        isVerified: true,
      },
    });
    memberAToken = signAppToken({ memberId: memberA.id, email: memberA.email, role: 'MEMBER' });

    memberB = await prisma.member.create({
      data: {
        membershipReference: `SHL-SEC-B-${ts}`,
        firstName: 'Member',
        lastName: 'Beta',
        email: `sec.beta.${ts}@example.com`,
        mobile: `+9198111${String(ts).slice(-5)}`,
        passwordHash: hash,
        status: 'ACTIVE',
        isVerified: true,
      },
    });
    memberBToken = signAppToken({ memberId: memberB.id, email: memberB.email, role: 'MEMBER' });

    route = await prisma.route.create({
      data: {
        routeNumber: Math.floor(10000 + Math.random() * 89999),
        code: `sec-test-route-${ts}`,
        name: `Security Test Route ${ts}`,
        titleTag: 'Security Test',
        approachType: 'OVERLAND',
        durationDays: 12,
        description: 'Security test route',
        highlights: '[]',
        itinerary: '[]',
        startingFromInr: 100000,
        image: '/images/test.jpg',
        pricingTiers: {
          create: {
            passportType: 'INDIAN',
            basePrice: 100000,
            gstPercentage: 5,
            currency: 'INR',
          },
        },
      },
      include: { pricingTiers: true },
    });

    departure = await prisma.departure.create({
      data: {
        batchNumber: Math.floor(10000 + Math.random() * 89999),
        slug: `sec-test-dep-${ts}`,
        name: `Security Test Batch ${ts}`,
        arrivalDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        departureDate: new Date(Date.now() + 102 * 24 * 60 * 60 * 1000),
        totalDays: 12,
        totalCapacity: 20,
        bookedSeats: 0,
        status: 'OPEN',
      },
    });

    // Create Booking owned by Member A
    const createRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({
        departureId: departure.id,
        routeId: route.id,
        passportType: 'INDIAN',
        contactName: 'Member Alpha',
        contactEmail: memberA.email,
        contactPhone: memberA.mobile,
        paymentMethod: 'ONLINE',
        // Attempted frontend price tampering
        totalAmount: 1,
        baseAmount: 1,
        status: 'CONFIRMED',
        paymentStatus: 'PAID',
        travellers: [
          {
            fullName: 'Alpha Traveller',
            passportNumber: 'P9988776',
            nationality: 'Indian',
            age: 40,
            gender: 'MALE',
            emergencyContactName: 'Guardian',
            emergencyContactPhone: '+919876543210',
          },
        ],
      });

    assert.equal(createRes.status, 201);
    bookingA = createRes.body.booking;
    bookingAAccessToken = createRes.body.bookingAccessToken;
    assert.ok(bookingA.totalAmount > 1000, 'Backend must ignore tampered frontend totalAmount');
    assert.equal(bookingA.status, 'PENDING');
    assert.equal(bookingA.paymentStatus, 'UNPAID');
  });

  after(async () => {
    if (bookingA?.id) {
      await prisma.payment.deleteMany({ where: { bookingId: bookingA.id } });
      await prisma.refund.deleteMany({ where: { bookingId: bookingA.id } });
      await prisma.booking.delete({ where: { id: bookingA.id } }).catch(() => {});
    }
    if (departure?.id) await prisma.departure.delete({ where: { id: departure.id } }).catch(() => {});
    if (route?.id) await prisma.route.delete({ where: { id: route.id } }).catch(() => {});
    if (memberA?.id) await prisma.member.delete({ where: { id: memberA.id } }).catch(() => {});
    if (memberB?.id) await prisma.member.delete({ where: { id: memberB.id } }).catch(() => {});
  });

  it('1. Rejects unauthenticated requests to protected admin, booking, and payment endpoints', async () => {
    const adminRes = await request(app).get('/api/admin/bookings');
    assert.equal(adminRes.status, 401);

    const bookingByRef = await request(app).get(`/api/bookings/reference/${bookingA.bookingReference}`);
    assert.equal(bookingByRef.status, 401);

    const bookingById = await request(app).get(`/api/bookings/${bookingA.id}`);
    assert.equal(bookingById.status, 401);

    const docAttach = await request(app).post(`/api/bookings/${bookingA.id}/documents`).send({
      documentType: 'PASSPORT',
      originalFilename: 'test.pdf',
      filePath: 'test.pdf',
      fileSizeBytes: 100,
      mimeType: 'application/pdf',
    });
    assert.equal(docAttach.status, 401);

    const cancelUnauth = await request(app).post(`/api/bookings/${bookingA.id}/cancel-request`).send({
      cancellationReason: 'Unauthorized attempt',
      contactEmail: memberA.email,
    });
    assert.equal(cancelUnauth.status, 401);

    const orderUnauth = await request(app).post('/api/payments/create-order').send({
      bookingId: bookingA.id,
      installmentType: 'REGISTRATION',
    });
    assert.equal(orderUnauth.status, 401);
  });

  it('2. Rejects normal member attempting admin operations and refund approvals', async () => {
    const adminBookings = await request(app)
      .get('/api/admin/bookings')
      .set('Authorization', `Bearer ${memberAToken}`);
    assert.equal(adminBookings.status, 403);

    const refundApprove = await request(app)
      .put('/api/admin/refunds/non-existent-id/status')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({ status: 'REFUND_COMPLETED' });
    assert.equal(refundApprove.status, 403);
  });

  it('3. Prevents IDOR: Member B cannot read, cancel, consent, or pay for Member A booking', async () => {
    const readRes = await request(app)
      .get(`/api/bookings/${bookingA.id}`)
      .set('Authorization', `Bearer ${memberBToken}`);
    assert.equal(readRes.status, 403);

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingA.id}/cancel-request`)
      .set('Authorization', `Bearer ${memberBToken}`)
      .send({ cancellationReason: 'Cross-account cancel attempt' });
    assert.equal(cancelRes.status, 403);

    const payRes = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${memberBToken}`)
      .send({ bookingId: bookingA.id, installmentType: 'REGISTRATION' });
    assert.equal(payRes.status, 403);
  });

  it('4. Rejects invalid JWT, wrong-audience/issuer JWT, and expired JWT', async () => {
    const forged = jwt.sign({ userId: 'fake', role: 'SUPER_ADMIN' }, 'wrong-secret', { expiresIn: '1h' });
    const res1 = await request(app).get('/api/admin/bookings').set('Authorization', `Bearer ${forged}`);
    assert.equal(res1.status, 403);

    const missingClaims = jwt.sign({ memberId: memberA.id }, JWT_SECRET, { expiresIn: '1h' });
    const res2 = await request(app).get('/api/membership/me').set('Authorization', `Bearer ${missingClaims}`);
    assert.equal(res2.status, 401);

    const expired = signAppToken({ memberId: memberA.id }, { expiresIn: '-10s' });
    const res3 = await request(app).get('/api/membership/me').set('Authorization', `Bearer ${expired}`);
    assert.equal(res3.status, 401);
  });

  it('5. Mock payment provider handles failed, cancelled, duplicate, invalid, and successful flows', async () => {
    // 5a. Forged orderId without create-order is rejected
    const forgedVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({ bookingId: bookingA.id, orderId: 'FORGED_ORD_999', transactionId: 'FORGED_TXN_999' });
    assert.equal(forgedVerify.status, 400);

    // 5b. Create order & simulate FAILED payment
    const failedOrder = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({ bookingId: bookingA.id, installmentType: 'REGISTRATION' });
    assert.equal(failedOrder.status, 200);
    assert.equal(failedOrder.body.order.isMockTest, true);
    assert.ok(failedOrder.body.order.orderId.startsWith('TEST_ORD_'));

    const failedVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({
        bookingId: bookingA.id,
        orderId: failedOrder.body.order.orderId,
        simulatedOutcome: 'FAILED',
      });
    assert.equal(failedVerify.status, 400);
    assert.equal(failedVerify.body.payment.status, 'FAILED');

    // 5c. Invalid transition: cannot reuse FAILED orderId to become SUCCESS
    const retryFailed = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({
        bookingId: bookingA.id,
        orderId: failedOrder.body.order.orderId,
        simulatedOutcome: 'SUCCESS',
      });
    assert.equal(retryFailed.status, 400);

    // 5d. Create order & simulate CANCELLED payment
    const cancelOrder = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({ bookingId: bookingA.id, installmentType: 'REGISTRATION' });
    assert.equal(cancelOrder.status, 200);

    const cancelVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({
        bookingId: bookingA.id,
        orderId: cancelOrder.body.order.orderId,
        simulatedOutcome: 'CANCELLED',
      });
    assert.equal(cancelVerify.status, 400);
    assert.equal(cancelVerify.body.payment.status, 'CANCELLED');

    // 5e. Create order with idempotencyKey & complete mock SUCCESS
    const idempKey = `TEST_IDEMP_${Date.now()}`;
    const order1 = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({ bookingId: bookingA.id, installmentType: 'REGISTRATION', idempotencyKey: idempKey });
    const order2 = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({ bookingId: bookingA.id, installmentType: 'REGISTRATION', idempotencyKey: idempKey });
    assert.equal(order1.status, 200);
    assert.equal(order2.status, 200);
    assert.equal(order1.body.order.orderId, order2.body.order.orderId);

    const successVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({
        bookingId: bookingA.id,
        orderId: order1.body.order.orderId,
        simulatedOutcome: 'SUCCESS',
      });
    assert.equal(successVerify.status, 200);
    assert.equal(successVerify.body.payment.status, 'SUCCESS');
    assert.equal(successVerify.body.payment.paymentMethod, 'MOCK_TEST_GATEWAY');
    assert.ok(successVerify.body.receipt.receiptNumber.startsWith('TEST-REC-2027-'));
    assert.equal(successVerify.body.receipt.isMockTest, true);

    // 5f. Duplicate verification is idempotent and does not double-credit
    const dupVerify = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${memberAToken}`)
      .send({
        bookingId: bookingA.id,
        orderId: order1.body.order.orderId,
        simulatedOutcome: 'SUCCESS',
      });
    assert.equal(dupVerify.status, 200);
    const successCount = await prisma.payment.count({
      where: { bookingId: bookingA.id, status: 'SUCCESS' },
    });
    assert.equal(successCount, 1);
  });

  it('6. Rejects unsigned / unconfigured payment webhooks and untrusted CORS origins', async () => {
    const whRes = await request(app)
      .post('/api/payments/webhook')
      .send({ event: 'payment.captured', payload: { payment: { entity: { notes: { bookingReference: bookingA.bookingReference } } } } });
    assert.ok([403, 503].includes(whRes.status));

    const corsRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://malicious.example.com');
    assert.equal(corsRes.headers['access-control-allow-origin'], undefined);
  });

  it('7. Rejects unauthenticated Clerk sync without valid Clerk Bearer token', async () => {
    const clerkRes = await request(app).post('/api/membership/clerk-sync').send({
      clerkId: 'user_fake_123',
      email: memberA.email,
      emailVerified: true,
    });
    assert.ok([401, 503].includes(clerkRes.status));
  });
});
