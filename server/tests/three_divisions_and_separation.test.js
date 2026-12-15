import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import app from '../src/index.js';
import prisma from '../src/prisma.js';
import { signAppToken } from '../src/config/jwt.js';

const request = supertest(app);

describe('Three Divisions Architecture, Data Separation, and Automation Suite', () => {
  let adminToken;
  let newYatraPkgId;
  let newYatraDepId;
  let newYatraRouteId;
  let newYatraWebBookingId;
  let newYatraManualBookingId;
  let retreatPkgId;
  let retreatDepId;
  let retreatBookingId;

  after(async () => {
    // Clean up test records created in test.db
    const bookingIds = [newYatraWebBookingId, newYatraManualBookingId, retreatBookingId].filter(Boolean);
    if (bookingIds.length > 0) {
      await prisma.payment.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await prisma.traveller.deleteMany({ where: { bookingId: { in: bookingIds } } });
      await prisma.booking.deleteMany({ where: { id: { in: bookingIds } } });
    }
    const depIds = [newYatraDepId, retreatDepId].filter(Boolean);
    if (depIds.length > 0) {
      await prisma.departure.deleteMany({ where: { id: { in: depIds } } });
    }
    const pkgIds = [newYatraPkgId, retreatPkgId].filter(Boolean);
    if (pkgIds.length > 0) {
      await prisma.route.deleteMany({ where: { packageId: { in: pkgIds } } });
      await prisma.package.deleteMany({ where: { id: { in: pkgIds } } });
    }
  });

  it('Setup: Authenticate Super Admin', async () => {
    const admin = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
    assert.ok(admin, 'Super Admin must exist');
    adminToken = signAppToken(
      { userId: admin.id, email: admin.email, role: 'SUPER_ADMIN' },
      { expiresIn: '1h' }
    );
  });

  it('1. Unauthenticated requests and invalid divisions are rejected', async () => {
    const unauth = await request.get('/api/admin/packages?division=NEW_YATRAS');
    assert.equal(unauth.status, 401);

    const invalidDiv = await request
      .get('/api/admin/bookings?division=UNKNOWN_DIV')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(invalidDiv.status, 400);
  });

  it('2. Create New Yatras programme & departure, then test website + manual booking seat automation', async () => {
    const pkgRes = await request
      .post('/api/admin/packages')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Test Char Dham Yatra 2027',
        destination: 'Uttarakhand',
        duration: '6 Days / 5 Nights',
        description: 'Sacred pilgrimage test programme.',
        startingPriceInr: 45000,
        division: 'NEW_YATRAS',
      });
    assert.equal(pkgRes.status, 201);
    assert.equal(pkgRes.body.package.division, 'NEW_YATRAS');
    newYatraPkgId = pkgRes.body.package.id;
    newYatraRouteId = pkgRes.body.route.id;

    const depRes = await request
      .post('/api/admin/departures')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Char Dham Batch May 2027',
        packageId: newYatraPkgId,
        arrivalDate: '2027-05-10',
        departureDate: '2027-05-15',
        totalCapacity: 5,
        division: 'NEW_YATRAS',
      });
    assert.equal(depRes.status, 201);
    assert.equal(depRes.body.departure.division, 'NEW_YATRAS');
    newYatraDepId = depRes.body.departure.id;

    // Website booking with 2 travellers
    const webRes = await request.post('/api/bookings').send({
      departureId: newYatraDepId,
      routeId: newYatraRouteId,
      packageId: newYatraPkgId,
      passportType: 'INDIAN',
      contactName: 'Web Pilgrim',
      contactEmail: 'webpilgrim@test.com',
      contactPhone: '+919900001111',
      paymentMethod: 'ONLINE',
      travellers: [
        {
          fullName: 'Web Pilgrim One',
          passportNumber: 'A1111111',
          nationality: 'Indian',
          age: 40,
          gender: 'MALE',
          emergencyContactName: 'Kin One',
          emergencyContactPhone: '+919900001112',
        },
        {
          fullName: 'Web Pilgrim Two',
          passportNumber: 'A2222222',
          nationality: 'Indian',
          age: 38,
          gender: 'FEMALE',
          emergencyContactName: 'Kin One',
          emergencyContactPhone: '+919900001112',
        },
      ],
    });
    assert.equal(webRes.status, 201);
    assert.equal(webRes.body.booking.division, 'NEW_YATRAS');
    newYatraWebBookingId = webRes.body.booking.id;

    // Manual booking with 2 travellers
    const manRes = await request
      .post('/api/admin/bookings?division=NEW_YATRAS')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        contactName: 'Manual Pilgrim',
        contactEmail: 'manualpilgrim@test.com',
        contactPhone: '+919900002222',
        departureId: newYatraDepId,
        packageId: newYatraPkgId,
        totalTravellers: 2,
        totalAmount: 90000,
        paidAmount: 45000,
        paymentStatus: 'PARTIALLY_PAID',
        division: 'NEW_YATRAS',
      });
    assert.equal(manRes.status, 201);
    assert.equal(manRes.body.booking.division, 'NEW_YATRAS');
    newYatraManualBookingId = manRes.body.booking.id;

    // Verify seat breakdown: 2 website + 2 manual = 4 booked, 1 available
    const depCheck = await request
      .get('/api/admin/departures?division=NEW_YATRAS')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(depCheck.status, 200);
    const dep = depCheck.body.departures.find((d) => d.id === newYatraDepId);
    assert.ok(dep);
    assert.equal(dep.websiteBookedSeats, 2);
    assert.equal(dep.manualBookedSeats, 2);
    assert.equal(dep.bookedSeats, 4);
    assert.equal(dep.availableSeats, 1);

    // Overbooking (2 more when only 1 left) must be rejected
    const overRes = await request
      .post('/api/admin/bookings?division=NEW_YATRAS')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        contactName: 'Overflow Pilgrim',
        contactEmail: 'overflow@test.com',
        contactPhone: '+919900003333',
        departureId: newYatraDepId,
        packageId: newYatraPkgId,
        totalTravellers: 2,
        division: 'NEW_YATRAS',
      });
    assert.equal(overRes.status, 400);
  });

  it('3. Create Retreats programme, schedule, and booking, and verify strict cross-division isolation', async () => {
    const pkgRes = await request
      .post('/api/admin/packages')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Test Rishikesh Silence Retreat',
        destination: 'Rishikesh',
        duration: '4 Days / 3 Nights',
        description: 'Silent meditation retreat.',
        startingPriceInr: 25000,
        division: 'RETREATS',
      });
    assert.equal(pkgRes.status, 201);
    retreatPkgId = pkgRes.body.package.id;

    const depRes = await request
      .post('/api/admin/departures')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Rishikesh Oct 2027 Retreat',
        packageId: retreatPkgId,
        arrivalDate: '2027-10-05',
        departureDate: '2027-10-08',
        totalCapacity: 12,
        division: 'RETREATS',
      });
    assert.equal(depRes.status, 201);
    retreatDepId = depRes.body.departure.id;

    const bookRes = await request
      .post('/api/admin/bookings?division=RETREATS')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        contactName: 'Retreat Guest',
        contactEmail: 'retreatguest@test.com',
        contactPhone: '+919900004444',
        departureId: retreatDepId,
        packageId: retreatPkgId,
        totalTravellers: 1,
        totalAmount: 25000,
        paidAmount: 25000,
        paymentStatus: 'PAID',
        division: 'RETREATS',
      });
    assert.equal(bookRes.status, 201);
    retreatBookingId = bookRes.body.booking.id;

    // Cross-division isolation checks:
    // 1. Kailash bookings must NOT include NEW_YATRAS or RETREATS bookings
    const kailashBookings = await request
      .get('/api/admin/bookings?division=KAILASH')
      .set('Authorization', `Bearer ${adminToken}`);
    const kailashIds = kailashBookings.body.bookings.map((b) => b.id);
    assert.ok(!kailashIds.includes(newYatraWebBookingId));
    assert.ok(!kailashIds.includes(retreatBookingId));

    // 2. NEW_YATRAS bookings must include its 2 bookings and NOT retreatBookingId
    const nyBookings = await request
      .get('/api/admin/bookings?division=NEW_YATRAS')
      .set('Authorization', `Bearer ${adminToken}`);
    const nyIds = nyBookings.body.bookings.map((b) => b.id);
    assert.ok(nyIds.includes(newYatraWebBookingId));
    assert.ok(nyIds.includes(newYatraManualBookingId));
    assert.ok(!nyIds.includes(retreatBookingId));

    // 3. Direct cross-division detail access must return 403
    const crossDetail = await request
      .get(`/api/admin/bookings/${retreatBookingId}?division=NEW_YATRAS`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(crossDetail.status, 403);

    // 4. Payments isolation
    const retreatPayments = await request
      .get('/api/admin/payments?division=RETREATS')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(retreatPayments.status, 200);
    assert.equal(retreatPayments.body.totalCollected, 25000);
    assert.equal(retreatPayments.body.payments.length, 1);

    // 5. CSV export isolation
    const retreatCsv = await request
      .get('/api/admin/reports/export/csv?type=bookings&division=RETREATS')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(retreatCsv.status, 200);
    assert.match(retreatCsv.text, /Retreat Guest/);
    assert.doesNotMatch(retreatCsv.text, /Manual Pilgrim/);
  });

  it('4. Refund requests are strictly isolated across Kailash, New Yatras, and Retreats divisions', async () => {
    const kailashRefunds = await request
      .get('/api/admin/refunds?division=KAILASH')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(kailashRefunds.status, 200);
    assert.ok((kailashRefunds.body.refunds || []).every((r) => r.division === 'KAILASH'));

    const newYatrasRefunds = await request
      .get('/api/admin/refunds?division=NEW_YATRAS')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(newYatrasRefunds.status, 200);
    assert.ok((newYatrasRefunds.body.refunds || []).every((r) => r.division === 'NEW_YATRAS'));

    const retreatsRefunds = await request
      .get('/api/admin/refunds?division=RETREATS')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(retreatsRefunds.status, 200);
    assert.ok((retreatsRefunds.body.refunds || []).every((r) => r.division === 'RETREATS'));
  });
});
