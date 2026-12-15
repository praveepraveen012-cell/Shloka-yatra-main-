import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import app from '../src/index.js';
import prisma from '../src/prisma.js';
import { bootstrapAdmin, ADMIN_TEMPORARY_PASSWORD } from '../src/bootstrap.js';

describe('SHLOKA YATRA 2027 — Automatic Departure Management & Admin Integration Suite', () => {
  let adminToken;
  let testDeparture;
  let testRoute;
  let testPricingTier;
  let websiteBooking1;
  let websiteBooking2;
  let manualBooking1;

  function makeTraveller(name, age = 35, gender = 'MALE') {
    return {
      fullName: name,
      age,
      gender,
      passportNumber: 'Z' + Math.floor(100000 + Math.random() * 900000),
      nationality: 'Indian',
      emergencyContactName: 'Family Contact',
      emergencyContactPhone: '+91 9876543200',
    };
  }

  before(async () => {
    await bootstrapAdmin();

    // Authenticate Admin
    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@shloka.com', password: ADMIN_TEMPORARY_PASSWORD });

    assert.equal(adminRes.status, 200);
    adminToken = adminRes.body.token;
    assert.ok(adminToken, 'Admin token should be acquired');

    // Create a dedicated departure batch for testing seat allocation
    const ts = Date.now();
    const batchNum = Math.floor(20000 + Math.random() * 70000);
    testDeparture = await prisma.departure.create({
      data: {
        batchNumber: batchNum,
        name: `Automated Test Batch ${batchNum}`,
        slug: `auto-test-batch-${ts}`,
        arrivalDate: new Date('2027-06-01T00:00:00.000Z'),
        departureDate: new Date('2027-06-15T00:00:00.000Z'),
        totalCapacity: 10, // Small capacity to easily test limits
        bookedSeats: 0,
        totalDays: 14,
        status: 'AVAILABLE',
      },
    });

    testRoute = await prisma.route.findFirst({ where: { code: 'bus-both-ways' } });
    if (!testRoute) testRoute = await prisma.route.findFirst();
    testPricingTier = await prisma.pricingTier.findFirst({
      where: { routeId: testRoute.id, passportType: 'INDIAN' },
    });
  });

  after(async () => {
    // Cleanup created test records
    try {
      if (testDeparture) {
        await prisma.traveller.deleteMany({
          where: { booking: { departureId: testDeparture.id } },
        });
        await prisma.payment.deleteMany({
          where: { booking: { departureId: testDeparture.id } },
        });
        await prisma.refundRequest.deleteMany({
          where: { booking: { departureId: testDeparture.id } },
        });
        await prisma.booking.deleteMany({
          where: { departureId: testDeparture.id },
        });
        await prisma.departure.delete({
          where: { id: testDeparture.id },
        });
      }
    } catch (e) {
      // ignore cleanup errors
    }
  });

  // TEST 1: Website Booking Automatically Reserves Seats
  test('1. Website Booking Automatically Increments Booked Seats and Decrements Available Seats', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .send({
        departureId: testDeparture.id,
        routeId: testRoute.id,
        passportType: 'INDIAN',
        contactName: 'Devotee Online 1',
        contactEmail: `devotee.online1.${Date.now()}@test.com`,
        contactPhone: '+91 9876543210',
        paymentMethod: 'OFFLINE_TEST',
        travellers: [
          makeTraveller('Devotee Online 1', 40, 'MALE'),
          makeTraveller('Devotee Online 2', 38, 'FEMALE'),
        ],
      });

    assert.equal(res.status, 201, 'Booking should be created successfully');
    websiteBooking1 = res.body.booking;
    assert.equal(websiteBooking1.totalTravellers, 2);
    assert.equal(websiteBooking1.bookingSource, 'WEBSITE');

    // Query departure via admin API
    const depRes = await request(app)
      .get('/api/admin/departures')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(depRes.status, 200);
    const dep = depRes.body.departures.find((d) => d.id === testDeparture.id);
    assert.ok(dep, 'Test departure should exist');
    assert.equal(dep.bookedSeats, 2, 'Booked seats should be 2');
    assert.equal(dep.availableSeats, 8, 'Available seats should be 8 (10 - 2)');
    assert.equal(dep.websiteBookedSeats, 2);
    assert.equal(dep.manualBookedSeats, 0);
  });

  // TEST 2: Multiple Website Bookings
  test('2. Multiple Website Bookings Accurately Increment from Actual Records', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .send({
        departureId: testDeparture.id,
        routeId: testRoute.id,
        passportType: 'INDIAN',
        contactName: 'Devotee Online 2',
        contactEmail: `devotee.online2.${Date.now()}@test.com`,
        contactPhone: '+91 9876543211',
        paymentMethod: 'OFFLINE_TEST',
        travellers: [
          makeTraveller('Yatri 1', 45, 'MALE'),
          makeTraveller('Yatri 2', 42, 'FEMALE'),
          makeTraveller('Yatri 3', 18, 'MALE'),
        ],
      });

    assert.equal(res.status, 201);
    websiteBooking2 = res.body.booking;
    assert.equal(websiteBooking2.totalTravellers, 3);

    const depRes = await request(app)
      .get('/api/admin/departures')
      .set('Authorization', `Bearer ${adminToken}`);

    const dep = depRes.body.departures.find((d) => d.id === testDeparture.id);
    assert.equal(dep.bookedSeats, 5, 'Booked seats should be 5 (2 + 3)');
    assert.equal(dep.availableSeats, 5, 'Available seats should be 5 (10 - 5)');
    assert.equal(dep.websiteBookedSeats, 5);
  });

  // TEST 3: Manual Booking Creation via Admin
  test('3. Manual Booking Creation Increments manualBookedSeats and totalBookedSeats', async () => {
    const res = await request(app)
      .post('/api/admin/bookings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        contactName: 'Ramesh Sharma Offline',
        contactEmail: `ramesh.offline.${Date.now()}@shloka.com`,
        contactPhone: '+91 9845012345',
        routeId: testRoute.id,
        departureId: testDeparture.id,
        passportType: 'INDIAN',
        totalTravellers: 2,
        totalAmount: 367500 * 2,
        amountPaid: 50000,
        paymentMethod: 'OFFLINE',
        paymentStatus: 'PARTIALLY_PAID',
        status: 'CONFIRMED',
        notes: 'Phone registration through Delhi branch office',
        travellers: [
          { fullName: 'Ramesh Sharma', age: 52, gender: 'MALE' },
          { fullName: 'Sunita Sharma', age: 48, gender: 'FEMALE' },
        ],
      });

    assert.equal(res.status, 201);
    manualBooking1 = res.body.booking;
    assert.equal(manualBooking1.bookingSource, 'MANUAL');
    assert.equal(manualBooking1.totalTravellers, 2);

    const depRes = await request(app)
      .get('/api/admin/departures')
      .set('Authorization', `Bearer ${adminToken}`);

    const dep = depRes.body.departures.find((d) => d.id === testDeparture.id);
    assert.equal(dep.bookedSeats, 7, 'Booked seats should now be 7 (5 web + 2 manual)');
    assert.equal(dep.availableSeats, 3, 'Available seats should be 3');
    assert.equal(dep.websiteBookedSeats, 5);
    assert.equal(dep.manualBookedSeats, 2);
  });

  // TEST 4: Manual Booking Edit (Traveller count changes)
  test('4. Manual Booking Edit Increases/Decreases Allocated Seats Correctly', async () => {
    const res = await request(app)
      .put(`/api/admin/bookings/${manualBooking1.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        totalTravellers: 4, // Increasing by 2 travellers
        notes: 'Devotee added two family members',
      });

    assert.equal(res.status, 200);

    const depRes = await request(app)
      .get('/api/admin/departures')
      .set('Authorization', `Bearer ${adminToken}`);

    const dep = depRes.body.departures.find((d) => d.id === testDeparture.id);
    assert.equal(dep.bookedSeats, 9, 'Booked seats should now be 9 (5 web + 4 manual)');
    assert.equal(dep.availableSeats, 1, 'Available seats should now be 1');
    assert.equal(dep.manualBookedSeats, 4);
  });

  // TEST 5: Manual Booking Cancellation Releases Reserved Seats
  test('5. Manual Booking Cancellation Releases Reserved Seats Back to Departure', async () => {
    const res = await request(app)
      .post(`/api/admin/bookings/${manualBooking1.id}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        cancellationReason: 'Devotee requested cancellation due to knee surgery',
        refundAmount: 50000,
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.booking.status, 'CANCELLED');

    const depRes = await request(app)
      .get('/api/admin/departures')
      .set('Authorization', `Bearer ${adminToken}`);

    const dep = depRes.body.departures.find((d) => d.id === testDeparture.id);
    assert.equal(dep.bookedSeats, 5, 'Booked seats should drop back to 5 after cancellation');
    assert.equal(dep.availableSeats, 5, 'Available seats should return to 5');
    assert.equal(dep.manualBookedSeats, 0);
  });

  // TEST 6: Online Booking Cancellation Releases Reserved Seats
  test('6. Online Booking Cancellation Releases Reserved Seats Back to Departure', async () => {
    // Admin cancels websiteBooking2 (3 seats)
    const res = await request(app)
      .post(`/api/admin/bookings/${websiteBooking2.id}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        cancellationReason: 'Devotee cancelled online booking',
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.booking.status, 'CANCELLED');

    const depRes = await request(app)
      .get('/api/admin/departures')
      .set('Authorization', `Bearer ${adminToken}`);

    const dep = depRes.body.departures.find((d) => d.id === testDeparture.id);
    assert.equal(dep.bookedSeats, 2, 'Booked seats should drop to 2 (only websiteBooking1 remains)');
    assert.equal(dep.availableSeats, 8, 'Available seats should be 8');
    assert.equal(dep.websiteBookedSeats, 2);
  });

  // TEST 7: Capacity Limit & Full/Sold Out Status
  test('7. Capacity Limit Check: Reaching Total Capacity Marks Batch FULL and Rejects Excess Bookings', async () => {
    // Current booked seats = 2. Total capacity = 10. Available = 8.
    // Book exactly 8 seats
    const fullRes = await request(app)
      .post('/api/bookings')
      .send({
        departureId: testDeparture.id,
        routeId: testRoute.id,
        passportType: 'INDIAN',
        contactName: 'Group Devotees',
        contactEmail: `group.${Date.now()}@test.com`,
        contactPhone: '+91 9876543222',
        paymentMethod: 'OFFLINE_TEST',
        travellers: Array.from({ length: 8 }, (_, i) => makeTraveller(`Group Yatri ${i + 1}`, 30 + i)),
      });

    assert.equal(fullRes.status, 201);

    const depRes = await request(app)
      .get('/api/admin/departures')
      .set('Authorization', `Bearer ${adminToken}`);

    const dep = depRes.body.departures.find((d) => d.id === testDeparture.id);
    assert.equal(dep.bookedSeats, 10, 'Booked seats should reach 10');
    assert.equal(dep.availableSeats, 0, 'Available seats should be 0');
    assert.ok(dep.status === 'FULL' || dep.status === 'SOLD_OUT', 'Status should be FULL or SOLD_OUT');

    // Attempting another booking should be rejected with 400
    const overRes = await request(app)
      .post('/api/bookings')
      .send({
        departureId: testDeparture.id,
        routeId: testRoute.id,
        passportType: 'INDIAN',
        contactName: 'Excess Devotee',
        contactEmail: `excess.${Date.now()}@test.com`,
        contactPhone: '+91 9876543233',
        paymentMethod: 'OFFLINE_TEST',
        travellers: [makeTraveller('Excess Yatri', 30, 'MALE')],
      });

    assert.equal(overRes.status, 400, 'Overcapacity booking should be rejected');
    assert.ok(
      overRes.body.error?.toLowerCase().includes('seat') ||
      overRes.body.error?.toLowerCase().includes('capacity') ||
      overRes.body.error?.toLowerCase().includes('available')
    );
  });

  // TEST 8: Cannot Lower Departure Capacity Below Already Allocated Seats
  test('8. Admin Cannot Set Total Capacity Below Current Allocated Seats', async () => {
    const res = await request(app)
      .put(`/api/admin/departures/${testDeparture.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        totalCapacity: 5, // Currently 10 seats are booked!
      });

    assert.equal(res.status, 400, 'Lowering capacity below allocated seats must fail');
    assert.ok(res.body.error.includes('cannot be less than current allocated seats'));
  });

  // TEST 9: Super Admin Profile Validation
  test('9. Super Admin Profile Updates with International Phone & Rejects Invalid Inputs', async () => {
    // 1. Valid update with international format phone
    const validRes = await request(app)
      .put('/api/admin/profile')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Master Admin',
        phone: '+91 6366852888',
      });

    assert.equal(validRes.status, 200);
    assert.equal(validRes.body.user.name, 'Master Admin');
    assert.equal(validRes.body.user.phone, '+91 6366852888');

    // 2. Valid update with empty phone
    const emptyPhoneRes = await request(app)
      .put('/api/admin/profile')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Master Admin',
        phone: '',
      });

    assert.equal(emptyPhoneRes.status, 200);

    // 3. Invalid name (too short)
    const badNameRes = await request(app)
      .put('/api/admin/profile')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'A',
      });

    assert.equal(badNameRes.status, 400);
    assert.ok(badNameRes.body.details?.[0]?.message?.includes('2 characters'));

    // 4. Invalid phone (too short)
    const badPhoneRes = await request(app)
      .put('/api/admin/profile')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Master Admin',
        phone: '123',
      });

    assert.equal(badPhoneRes.status, 400);
    assert.ok(badPhoneRes.body.details?.[0]?.message?.includes('8 digits'));
  });

  // TEST 10: Route Pricing Removal from Sidebar and Route Redirect
  test('10. Route Pricing Navigation Removed from Admin Sidebar and Route Redirects', () => {
    const rootDir = fs.existsSync(path.resolve('client', 'src'))
      ? process.cwd()
      : path.resolve(process.cwd(), '..');

    const layoutContent = fs.readFileSync(
      path.join(rootDir, 'client', 'src', 'components', 'AdminLayout.jsx'),
      'utf8'
    );
    assert.ok(!layoutContent.includes("path: '/admin/pricing'"), 'Route Pricing must not exist in menuItems');
    assert.ok(!layoutContent.includes('Route Pricing'), 'Route Pricing label must be removed from sidebar');

    const appContent = fs.readFileSync(
      path.join(rootDir, 'client', 'src', 'App.jsx'),
      'utf8'
    );
    assert.ok(
      appContent.includes('/admin/dashboard') && appContent.includes('/admin/pricing'),
      '/admin/pricing should redirect to /admin/dashboard'
    );
  });

  // TEST 11: Pricing Tables & Calculation APIs Remain Fully Functional
  test('11. Pricing Calculation APIs and Underlying Database Records Remain Intact', async () => {
    // Verify pricing route calculation endpoint works
    const calcRes = await request(app)
      .post('/api/pricing/calculate')
      .send({
        routeId: testRoute.id,
        passportType: 'INDIAN',
        travellersCount: 2,
      });

    assert.equal(calcRes.status, 200);
    assert.ok(calcRes.body.calculation);
    assert.equal(calcRes.body.calculation.gstRatePercent, 5);
    assert.ok(calcRes.body.calculation.totalAmount > 0);

    // Verify underlying Prisma pricing tier exists
    const pricingCount = await prisma.pricingTier.count();
    assert.ok(pricingCount > 0, 'PricingTier records must not be deleted');
  });
});
