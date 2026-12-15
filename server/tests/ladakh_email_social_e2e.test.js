import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import supertest from 'supertest';
import app from '../src/index.js';
import prisma from '../src/prisma.js';
import { JWT_SECRET } from '../src/config/jwt.js';
import { ensureLadakhRetreat } from '../src/utils/ensureLadakhRetreat.js';
import { syncDepartureSeats } from '../src/services/departureSeats.service.js';

const request = supertest(app);

describe('Ladakh Retreat, Division Routing, Transactional Emails & Social Auth E2E Suite', async () => {
  let adminToken;
  const createdBookingIds = [];
  const createdMemberIds = [];
  const createdTempPkgIds = [];
  const createdTempDepIds = [];
  const affectedDepIds = new Set();

  before(async () => {
    await ensureLadakhRetreat();
    const admin = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
    assert.ok(admin, 'Super Admin must exist');
    adminToken = jwt.sign(
      { userId: admin.id, email: admin.email, role: 'SUPER_ADMIN' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
  });

  after(async () => {
    for (const bId of createdBookingIds) {
      await prisma.auditLog.deleteMany({ where: { entity: 'EMAIL_NOTIFICATION', entityId: bId } });
      await prisma.booking.deleteMany({ where: { id: bId } });
    }
    for (const dId of affectedDepIds) {
      await syncDepartureSeats(dId, prisma);
    }
    for (const dId of createdTempDepIds) {
      await prisma.departure.deleteMany({ where: { id: dId } });
    }
    for (const pId of createdTempPkgIds) {
      await prisma.route.deleteMany({ where: { packageId: pId } });
      await prisma.package.deleteMany({ where: { id: pId } });
    }
    for (const mId of createdMemberIds) {
      await prisma.member.deleteMany({ where: { id: mId } });
    }
  });

  const makeTraveller = (name) => ({
    fullName: name,
    passportNumber: 'L8877665',
    nationality: 'Indian',
    age: 34,
    gender: 'FEMALE',
    medicalFitnessCertified: true,
    dietaryPreference: 'PURE_VEGETARIAN',
    emergencyContactName: 'Guardian',
    emergencyContactPhone: '+919876512345',
    isPrimary: true,
  });

  it('1. Ladakh Retreat exists in RETREATS division and is returned by /api/packages', async () => {
    const res = await request.get('/api/packages');
    assert.equal(res.status, 200);
    const ladakh = (res.body.packages || []).find((p) => p.packageId === 'ladakh-retreat-2027');
    assert.ok(ladakh, 'Ladakh Retreat must be present in /api/packages');
    assert.equal(ladakh.division, 'RETREATS');
    assert.ok((ladakh.departures || []).length >= 1, 'Ladakh Retreat must have a schedule in RETREATS');
  });

  it('2. Website bookings route automatically to KAILASH, NEW_YATRAS, and RETREATS Admin divisions & trigger emails', async () => {
    let routes = await prisma.route.findMany();
    let deps = await prisma.departure.findMany();

    let nyRoute = routes.find((r) => r.code === 'dwaraka-somnath' || r.division === 'NEW_YATRAS');
    let nyDep = deps.find((d) => d.division === 'NEW_YATRAS');
    let nyPkgId = 'dwaraka-somnath-2027';

    if (!nyRoute || !nyDep) {
      const pkgRes = await request
        .post('/api/admin/packages?division=NEW_YATRAS')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Dwaraka E2E Test',
          destination: 'Dwarka & Somnath',
          duration: '6 Days',
          startingPriceInr: 66000,
          description: 'E2E isolated New Yatras test package',
          division: 'NEW_YATRAS',
        });
      assert.equal(pkgRes.status, 201);
      createdTempPkgIds.push(pkgRes.body.package.id);
      nyPkgId = pkgRes.body.package.packageId;

      const depRes = await request
        .post('/api/admin/departures?division=NEW_YATRAS')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Dwaraka E2E Batch',
          arrivalDate: '2027-01-10',
          departureDate: '2027-01-15',
          totalCapacity: 20,
          packageId: pkgRes.body.package.id,
          division: 'NEW_YATRAS',
        });
      assert.equal(depRes.status, 201);
      createdTempDepIds.push(depRes.body.departure.id);

      routes = await prisma.route.findMany();
      deps = await prisma.departure.findMany();
      nyRoute = routes.find((r) => r.packageId === pkgRes.body.package.id);
      nyDep = deps.find((d) => d.id === depRes.body.departure.id);
    }

    const cases = [
      {
        pkg: 'kailash-mansarovar-2027',
        route: routes.find((r) => r.code === 'bus-both-ways'),
        dep: deps.find((d) => d.batchNumber === 1),
        expectedDiv: 'KAILASH',
        email: 'kailash.e2e@shloka.test',
      },
      {
        pkg: nyPkgId,
        route: nyRoute,
        dep: nyDep,
        expectedDiv: 'NEW_YATRAS',
        email: 'dwaraka.e2e@shloka.test',
      },
      {
        pkg: 'ladakh-retreat-2027',
        route: routes.find((r) => r.code === 'ladakh-retreat'),
        dep: deps.find((d) => d.division === 'RETREATS'),
        expectedDiv: 'RETREATS',
        email: 'ladakh.e2e@shloka.test',
      },
    ];

    for (const c of cases) {
      const { route, dep } = c;
      assert.ok(route && dep, `Missing route (${Boolean(route)}) or departure (${Boolean(dep)}) for ${c.pkg}`);

      const res = await request.post('/api/bookings').send({
        departureId: dep.id,
        routeId: route.id,
        packageId: c.pkg,
        passportType: 'INDIAN',
        contactName: `E2E ${c.expectedDiv}`,
        contactEmail: c.email,
        contactPhone: '+919988776655',
        paymentMethod: 'OFFLINE_TEST',
        travellers: [makeTraveller(`E2E ${c.expectedDiv}`)],
      });

      assert.equal(res.status, 201, `Booking failed for ${c.pkg}: ${JSON.stringify(res.body)}`);
      const created = res.body.booking;
      createdBookingIds.push(created.id);
      affectedDepIds.add(dep.id);

      assert.equal(created.division, c.expectedDiv);

      // Verify appears in its own division admin list and NOT in other divisions
      const ownList = await request
        .get(`/api/admin/bookings?division=${c.expectedDiv}`)
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(ownList.status, 200);
      assert.ok(
        ownList.body.bookings.some((b) => b.id === created.id),
        `Booking ${created.id} must appear in ${c.expectedDiv} Admin`
      );

      for (const otherDiv of ['KAILASH', 'NEW_YATRAS', 'RETREATS'].filter((d) => d !== c.expectedDiv)) {
        const otherList = await request
          .get(`/api/admin/bookings?division=${otherDiv}`)
          .set('Authorization', `Bearer ${adminToken}`);
        assert.ok(
          !otherList.body.bookings.some((b) => b.id === created.id),
          `Booking ${created.id} must NOT appear in ${otherDiv} Admin`
        );
      }

      // Verify customer email + volunteer@shloka.com notification logs were created
      const emailLogs = await prisma.auditLog.findMany({
        where: { entity: 'EMAIL_NOTIFICATION', entityId: created.id },
      });
      assert.ok(emailLogs.some((l) => l.userEmail === c.email), 'Customer email must be logged');
      assert.ok(emailLogs.some((l) => l.userEmail === 'volunteer@shloka.com'), 'Admin volunteer@shloka.com email must be logged');
    }
  });

  it('3. Social OAuth sync supports Google/Facebook/LinkedIn, links verified emails without duplicates, rejects unverified, and blocks Admin access', async () => {
    const testEmail = `social.e2e.${Date.now()}@shloka.test`;

    // 1. Unverified email rejected
    const unverifiedRes = await request.post('/api/membership/clerk-sync').send({
      clerkId: `user_unverified_${Date.now()}`,
      email: testEmail,
      emailVerified: false,
      provider: 'facebook',
      firstName: 'Unverified',
      lastName: 'User',
    });
    assert.equal(unverifiedRes.status, 403);

    // 2. First sign-up via Google
    const googleRes = await request.post('/api/membership/clerk-sync').send({
      clerkId: `user_google_${Date.now()}`,
      email: testEmail,
      emailVerified: true,
      provider: 'google',
      firstName: 'Social',
      lastName: 'Devotee',
    });
    assert.equal(googleRes.status, 200);
    assert.ok(googleRes.body.token);
    assert.ok(googleRes.body.member?.id);
    createdMemberIds.push(googleRes.body.member.id);

    // 3. Returning sign-in with Facebook using same verified email -> links without duplicate member
    const fbRes = await request.post('/api/membership/clerk-sync').send({
      clerkId: `user_fb_${Date.now()}`,
      email: testEmail,
      emailVerified: true,
      provider: 'facebook',
      firstName: 'Social',
      lastName: 'Devotee',
    });
    assert.equal(fbRes.status, 200);
    assert.equal(fbRes.body.member.id, googleRes.body.member.id, 'Must link existing member without creating duplicate');

    // 4. Returning sign-in with LinkedIn using same verified email -> links without duplicate member
    const liRes = await request.post('/api/membership/clerk-sync').send({
      clerkId: `user_li_${Date.now()}`,
      email: testEmail,
      emailVerified: true,
      provider: 'linkedin_oidc',
      firstName: 'Social',
      lastName: 'Devotee',
    });
    assert.equal(liRes.status, 200);
    assert.equal(liRes.body.member.id, googleRes.body.member.id);

    // 5. Verify Member social token CANNOT access Admin Panel endpoints
    const adminAttempt = await request
      .get('/api/admin/bookings?division=KAILASH')
      .set('Authorization', `Bearer ${liRes.body.token}`);
    assert.equal(adminAttempt.status, 403);
  });
});
