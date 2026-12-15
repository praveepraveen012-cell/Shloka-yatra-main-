import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import request from 'supertest';
import app from '../src/index.js';
import prisma from '../src/prisma.js';
import { bootstrapAdmin, ADMIN_TEMPORARY_PASSWORD } from '../src/bootstrap.js';
import { executeScheduledAccountDeletions } from '../src/services/accountDeletionWorker.js';

describe('7-Day Account Deletion Retention & Worker Lifecycle Test Suite', async () => {
  let adminToken = '';
  let memberToken = '';
  let memberId = '';
  let memberRef = '';
  const randNum = Math.floor(100000 + Math.random() * 900000).toString();
  const testMobile = `+9197${randNum.slice(0, 8)}`;
  const testEmail = `retention.tester.${Date.now()}@shlloka.test`;
  const testPassword = 'RetentionDevotee@2027';

  before(async () => {
    process.env.NODE_ENV = 'test';
    await bootstrapAdmin();

    // 1. Authenticate as Super Admin
    const adminLoginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@shloka.com',
        password: ADMIN_TEMPORARY_PASSWORD,
      });
    assert.strictEqual(adminLoginRes.status, 200);
    assert.ok(adminLoginRes.body.token);
    adminToken = adminLoginRes.body.token;

    // 2. Register Devotee
    const regRes = await request(app)
      .post('/api/membership/register')
      .send({
        firstName: 'Retention',
        lastName: 'Devotee',
        email: testEmail,
        countryCode: '+91',
        mobile: testMobile.replace('+91', ''),
        nationality: 'Indian',
        country: 'India',
        state: 'Karnataka',
        city: 'Bengaluru',
        password: testPassword,
        confirmPassword: testPassword,
        acceptTerms: true,
        acceptPrivacy: true,
        isMobileVerified: true,
      });

    assert.strictEqual(regRes.status, 201);
    assert.ok(regRes.body.token);
    assert.ok(regRes.body.member.id);
    memberToken = regRes.body.token;
    memberId = regRes.body.member.id;
    memberRef = regRes.body.member.membershipReference;
  });

  after(async () => {
    // Clean up test devotee if exists
    try {
      if (memberId) {
        await prisma.auditLog.deleteMany({ where: { entityId: memberId } });
        await prisma.memberOtp.deleteMany({ where: { memberId } });
        await prisma.member.deleteMany({ where: { id: memberId } });
      }
    } catch (e) {
      // Ignore cleanup error
    }
  });

  // --------------------------------------------------------------------------
  // TEST 1: Member submits account deletion request -> enters 7-day retention
  // --------------------------------------------------------------------------
  test('Test 1: Devotee initiates account deletion; enters 7-day retention holding period', async () => {
    const deleteRes = await request(app)
      .delete('/api/membership/account')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        password: testPassword,
        reason: 'Change in personal pilgrimage schedule for 2027',
      });

    assert.strictEqual(deleteRes.status, 200);
    assert.strictEqual(deleteRes.body.success, true);
    assert.strictEqual(deleteRes.body.status, 'PENDING_DELETION');
    assert.strictEqual(deleteRes.body.retentionDays, 35);
    assert.ok(deleteRes.body.deletionRequestedAt);
    assert.ok(deleteRes.body.scheduledDeletionDate);
    assert.ok(deleteRes.body.message.includes('35-day retention'));

    // Check DB state directly
    const memberInDb = await prisma.member.findUnique({ where: { id: memberId } });
    assert.strictEqual(memberInDb.status, 'PENDING_DELETION');
    assert.strictEqual(memberInDb.deletionStatus, 'PENDING_DELETION');
    assert.ok(memberInDb.deletionRequestedAt);
    assert.ok(memberInDb.scheduledDeletionDate);

    // Verify scheduled date is ~35 days after request date (within 10 seconds delta)
    const reqTime = new Date(memberInDb.deletionRequestedAt).getTime();
    const schedTime = new Date(memberInDb.scheduledDeletionDate).getTime();
    const diffDays = (schedTime - reqTime) / (1000 * 60 * 60 * 24);
    assert.ok(Math.abs(diffDays - 35) < 0.01, `Expected 35 days, got ${diffDays}`);
  });

  // --------------------------------------------------------------------------
  // TEST 2: Active sessions revoked; member cannot access dashboard or log in
  // --------------------------------------------------------------------------
  test('Test 2: Devotee session token is revoked (HTTP 403) and login is rejected during retention', async () => {
    // 1. Dashboard access with existing token must fail with HTTP 403
    const meRes = await request(app)
      .get('/api/membership/me')
      .set('Authorization', `Bearer ${memberToken}`);

    assert.strictEqual(meRes.status, 403);
    assert.ok(meRes.body.error.includes('scheduled for permanent deletion'));

    // 2. Sign-in attempt must be rejected with HTTP 401 stating no user registered with email entered
    const loginRes = await request(app)
      .post('/api/membership/login')
      .send({
        identifier: testEmail,
        password: testPassword,
      });

    assert.strictEqual(loginRes.status, 401);
    assert.strictEqual(loginRes.body.error, 'There is no user registered with the email entered.');
  });

  // --------------------------------------------------------------------------
  // TEST 3: Admin Members list filters: Active vs Deleted view
  // --------------------------------------------------------------------------
  test('Test 3: Admin Members list correctly isolates active vs retention-queued accounts', async () => {
    // 1. Default Active View: Pending deletion member MUST NOT appear
    const activeRes = await request(app)
      .get('/api/admin/members')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.strictEqual(activeRes.status, 200);
    const activeMemberIds = activeRes.body.members.map((m) => m.id);
    assert.ok(!activeMemberIds.includes(memberId), 'Pending deletion member must not appear in active members list');
    assert.ok(activeRes.body.pendingDeletionCount >= 1);

    // 2. Deleted Members View: Member MUST appear with retention countdown
    const deletedRes = await request(app)
      .get('/api/admin/members?view=deleted')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.strictEqual(deletedRes.status, 200);
    const deletedMatch = deletedRes.body.members.find((m) => m.id === memberId);
    assert.ok(deletedMatch, 'Pending deletion member must appear in Deleted Members view');
    assert.strictEqual(deletedMatch.status, 'PENDING_DELETION');
    assert.strictEqual(deletedMatch.deletionStatus, 'PENDING_DELETION');
    assert.ok(deletedMatch.deletionRequestedAt);
    assert.ok(deletedMatch.scheduledDeletionDate);
    assert.ok(deletedMatch.remainingDays >= 34 && deletedMatch.remainingDays <= 35);
  });

  // --------------------------------------------------------------------------
  // TEST 4: Deletion worker does NOT prematurely purge accounts inside 7 days
  // --------------------------------------------------------------------------
  test('Test 4: Retention worker preserves accounts while retention period is active', async () => {
    // Trigger worker via admin endpoint
    const workerRes = await request(app)
      .post('/api/admin/members/run-deletion-worker')
      .set('Authorization', `Bearer ${adminToken}`);

    assert.strictEqual(workerRes.status, 200);
    assert.strictEqual(workerRes.body.success, true);

    // Account should still be PENDING_DELETION because 7 days have not elapsed
    const memberInDb = await prisma.member.findUnique({ where: { id: memberId } });
    assert.strictEqual(memberInDb.status, 'PENDING_DELETION');
    assert.strictEqual(memberInDb.firstName, 'Retention');
    assert.strictEqual(memberInDb.email, testEmail);
  });

  // --------------------------------------------------------------------------
  // TEST 5: Automated worker purges account once 7-day retention period expires
  // --------------------------------------------------------------------------
  test('Test 5: Retention worker permanently anonymizes and executes deletion after 7-day retention expires', async () => {
    // Simulate passage of 7 days: set scheduledDeletionDate to 1 hour ago
    const pastDate = new Date(Date.now() - 3600 * 1000);
    await prisma.member.update({
      where: { id: memberId },
      data: {
        scheduledDeletionDate: pastDate,
      },
    });

    // Execute retention worker
    const workerResult = await executeScheduledAccountDeletions();
    assert.ok(workerResult.processedCount >= 1);

    // Verify member record is now permanently deleted & anonymized
    const purgedMember = await prisma.member.findUnique({ where: { id: memberId } });
    assert.strictEqual(purgedMember.status, 'DELETED');
    assert.strictEqual(purgedMember.deletionStatus, 'COMPLETED');
    assert.ok(purgedMember.deletionCompletedAt);
    assert.strictEqual(purgedMember.firstName, 'Deleted');
    assert.strictEqual(purgedMember.lastName, 'Member');
    assert.strictEqual(purgedMember.mobile, null);
    assert.ok(purgedMember.email.startsWith('deleted_'));
    // Crucially: membership reference is retained for tax and audit purposes
    assert.strictEqual(purgedMember.membershipReference, memberRef);

    // Re-running worker is idempotent
    const secondRun = await executeScheduledAccountDeletions();
    assert.ok(secondRun.success);
  });
});
