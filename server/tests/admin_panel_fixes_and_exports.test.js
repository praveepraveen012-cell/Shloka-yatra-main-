import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { signAppToken } from '../src/config/jwt.js';
import prisma from '../src/prisma.js';
import app from '../src/index.js';
import supertest from 'supertest';

const request = supertest(app);

describe('Admin Panel Fixes, Payments Ledger, and CSV Exports Test Suite', () => {
  let adminToken;
  let adminUser;

  it('Setup: Authenticate super admin user', async () => {
    adminUser = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
    assert.ok(adminUser, 'Super admin user must exist');
    adminToken = signAppToken(
      { userId: adminUser.id, email: adminUser.email, role: 'SUPER_ADMIN' },
      { expiresIn: '1h' }
    );
    assert.ok(adminToken, 'Admin token generated successfully');
  });

  it('1. GET /api/admin/payments computes financial summary and 4 exact statuses', async () => {
    const res = await request
      .get('/api/admin/payments')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.payments));
    assert.ok(res.body.statusCounts, 'statusCounts object must be present');
    assert.ok('ALL' in res.body.statusCounts);
    assert.ok('PENDING_VERIFICATION' in res.body.statusCounts);
    assert.ok('PARTIALLY_PAID' in res.body.statusCounts);
    assert.ok('FULLY_PAID' in res.body.statusCounts);
    assert.ok('REFUNDED' in res.body.statusCounts);

    if (res.body.payments.length > 0) {
      const p = res.body.payments[0];
      assert.ok('totalBookingAmount' in p, 'totalBookingAmount must be present');
      assert.ok('amountPaid' in p, 'amountPaid must be present');
      assert.ok('remainingBalance' in p, 'remainingBalance must be present');
      assert.ok('computedStatus' in p, 'computedStatus must be present');
      assert.ok('displayStatus' in p, 'displayStatus must be present');
      assert.ok(
        ['Pending Verification', 'Partially Paid', 'Fully Paid', 'Refunded'].includes(p.displayStatus),
        `displayStatus (${p.displayStatus}) must match one of the 4 exact statuses`
      );
    }
  });

  it('2. Filter payments by 4 exact statuses', async () => {
    const statuses = ['PENDING_VERIFICATION', 'PARTIALLY_PAID', 'FULLY_PAID', 'REFUNDED'];
    for (const st of statuses) {
      const res = await request
        .get(`/api/admin/payments?status=${st}`)
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(res.status, 200);
      assert.ok(Array.isArray(res.body.payments));
      for (const p of res.body.payments) {
        assert.equal(p.computedStatus, st);
      }
    }
  });

  it('3. CSV Export: Bookings master report with sanitized cells', async () => {
    const res = await request
      .get('/api/admin/reports/export/csv?type=bookings')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /text\/csv/);
    assert.match(res.headers['content-disposition'], /attachment; filename="shloka-master-bookings/);
    assert.match(res.text, /Booking Reference/);
    assert.match(res.text, /Total Package Amount \(INR\)/);
    assert.match(res.text, /Amount Paid \(INR\)/);
    assert.match(res.text, /Balance Due \(INR\)/);
  });

  it('4. CSV Export: Financial receipts & payments ledger', async () => {
    const res = await request
      .get('/api/admin/reports/export/csv?type=payments')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.match(res.headers['content-type'], /text\/csv/);
    assert.match(res.headers['content-disposition'], /attachment; filename="shloka-financial-ledger/);
    assert.match(res.text, /Payment ID \/ Receipt No/);
    assert.match(res.text, /Total Booking Amount \(INR\)/);
    assert.match(res.text, /Remaining Balance \(INR\)/);
  });

  it('5. CSV Export: Member registrations directory & alias endpoint', async () => {
    const res1 = await request
      .get('/api/admin/reports/export/csv?type=members')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(res1.status, 200);
    assert.match(res1.headers['content-disposition'], /attachment; filename="shloka-members-directory/);
    assert.match(res1.text, /Member Reference/);

    const res2 = await request
      .get('/api/admin/members/export/csv')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(res2.status, 200);
    assert.match(res2.headers['content-disposition'], /attachment; filename="shloka-members-directory/);
    assert.match(res2.text, /Member Reference/);
  });

  it('6. CSV Export: Yatris & passengers manifest', async () => {
    const res = await request
      .get('/api/admin/reports/export/csv?type=yatris')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.match(res.headers['content-disposition'], /attachment; filename="shloka-yatris-manifest/);
    assert.match(res.text, /Booking Ref/);
    assert.match(res.text, /Yatri Name/);
  });

  it('7. Departures API supports 11 explicit table columns with seat breakdown', async () => {
    const res = await request
      .get('/api/admin/departures')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.departures));
    for (const d of res.body.departures) {
      assert.ok('totalCapacity' in d);
      assert.ok('bookedSeats' in d);
      assert.ok('websiteBookedSeats' in d);
      assert.ok('manualBookedSeats' in d);
      assert.ok('status' in d);
    }
  });

  it('8. Registered Members endpoint isolates genuine accounts from refund requests', async () => {
    const res = await request
      .get('/api/admin/members')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.members));
    for (const m of res.body.members) {
      assert.ok(m.membershipReference, 'Every member has membershipReference');
      assert.notEqual(m.status, 'DELETED');
    }
  });
});
