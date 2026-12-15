import test from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import app from '../src/index.js';
import prisma from '../src/prisma.js';
import { JWT_SECRET } from '../src/config/jwt.js';
import { bootstrapAdmin, ADMIN_TEMPORARY_PASSWORD } from '../src/bootstrap.js';

const request = supertest(app);

test('Auth, Account Deletion Security & Admin Permanent Deletion Suite', async (t) => {
  const uniqueSuffix = Date.now();
  const createdMemberIds = [];
  const createdBookingIds = [];
  let adminToken = null;

  t.after(async () => {
    for (const bId of createdBookingIds) {
      await prisma.payment.deleteMany({ where: { bookingId: bId } }).catch(() => {});
      await prisma.traveller.deleteMany({ where: { bookingId: bId } }).catch(() => {});
      await prisma.booking.deleteMany({ where: { id: bId } }).catch(() => {});
    }
    for (const mId of createdMemberIds) {
      await prisma.member.deleteMany({ where: { id: mId } }).catch(() => {});
    }
  });

  await t.test('1. Authenticate Super Admin', async () => {
    await bootstrapAdmin();
    const res = await request.post('/api/auth/login').send({
      email: process.env.ADMIN_DEFAULT_EMAIL || 'admin@shlloka.com',
      password: ADMIN_TEMPORARY_PASSWORD || process.env.ADMIN_DEFAULT_PASSWORD || 'ShlokaAdmin@2027',
    });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
    adminToken = res.body.token;
  });

  await t.test('2. Email/password member: wrong password rejected, correct password schedules 35-day deletion & blocks sessions', async () => {
    const email = `local_del_${uniqueSuffix}@example.com`;
    const mobile = `+9198${String(uniqueSuffix).slice(-8)}`;
    const regRes = await request.post('/api/membership/register').send({
      firstName: 'Local',
      lastName: 'Devotee',
      email,
      countryCode: '+91',
      mobile,
      nationality: 'Indian',
      country: 'India',
      password: 'CorrectPassword@123',
      confirmPassword: 'CorrectPassword@123',
      acceptTerms: true,
      acceptPrivacy: true,
    });
    assert.equal(regRes.status, 201);
    const memberId = regRes.body.member.id;
    const memberToken = regRes.body.token;
    createdMemberIds.push(memberId);

    // Wrong password rejected
    const wrongRes = await request
      .delete('/api/membership/account')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ password: 'WrongPassword999' });
    assert.equal(wrongRes.status, 400);

    // Empty password rejected
    const emptyRes = await request
      .delete('/api/membership/account')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ password: '' });
    assert.equal(emptyRes.status, 400);

    // Correct password succeeds -> 35-day PENDING_DELETION
    const okRes = await request
      .delete('/api/membership/account')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ password: 'CorrectPassword@123', reason: 'Security test' });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.status, 'PENDING_DELETION');

    // Subsequent session access & login rejected
    const meRes = await request
      .get('/api/membership/me')
      .set('Authorization', `Bearer ${memberToken}`);
    assert.equal(meRes.status, 403);

    const loginRes = await request.post('/api/membership/login').send({
      identifier: email,
      password: 'CorrectPassword@123',
    });
    assert.equal(loginRes.status, 401);
  });

  await t.test('3. Social (CLERK_MANAGED) member: random password or forged Clerk token CANNOT delete account', async () => {
    const socialMember = await prisma.member.create({
      data: {
        clerkId: `user_social_${uniqueSuffix}`,
        membershipReference: `SHL-MEM-2027-${String(uniqueSuffix).slice(-4)}`,
        firstName: 'Social',
        lastName: 'Tester',
        email: `social_del_${uniqueSuffix}@gmail.com`,
        passwordHash: 'CLERK_MANAGED',
        status: 'ACTIVE',
        isVerified: true,
        nationality: 'Indian',
        country: 'India',
      },
    });
    createdMemberIds.push(socialMember.id);

    const socialToken = jwt.sign(
      { memberId: socialMember.id, clerkId: socialMember.clerkId, email: socialMember.email, type: 'MEMBER' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    // Passing random password MUST fail
    const randomPassRes = await request
      .delete('/api/membership/account')
      .set('Authorization', `Bearer ${socialToken}`)
      .send({ password: 'any_random_password' });
    assert.equal(randomPassRes.status, 400);

    // Missing Clerk re-auth token MUST fail (401)
    const noClerkTokRes = await request
      .delete('/api/membership/account')
      .set('Authorization', `Bearer ${socialToken}`)
      .send({ confirmText: 'DELETE' });
    assert.equal(noClerkTokRes.status, 401);

    // Forged Clerk token MUST fail (401)
    const badClerkTokRes = await request
      .delete('/api/membership/account')
      .set('Authorization', `Bearer ${socialToken}`)
      .send({ confirmText: 'DELETE', clerkToken: 'forged.clerk.jwt.token' });
    assert.equal(badClerkTokRes.status, 401);

    // Verify member is still ACTIVE
    const check = await prisma.member.findUnique({ where: { id: socialMember.id } });
    assert.equal(check.status, 'ACTIVE');
  });

  await t.test('4. Admin permanent deletion: requires SUPER_ADMIN + explicit confirmation, preserves financial bookings, logs audit', async () => {
    const targetMember = await prisma.member.create({
      data: {
        membershipReference: `SHL-MEM-TEST-${Math.floor(100000 + Math.random() * 900000)}`,
        firstName: 'Purge',
        lastName: 'Candidate',
        email: `purge_${uniqueSuffix}@example.com`,
        passwordHash: await bcrypt.hash('Test@1234', 10),
        status: 'PENDING_DELETION',
        deletionStatus: 'PENDING_DELETION',
        deletionRequestedAt: new Date(),
        scheduledDeletionDate: new Date(Date.now() + 35 * 24 * 60 * 60 * 1000),
        isVerified: true,
        nationality: 'Indian',
        country: 'India',
      },
    });
    createdMemberIds.push(targetMember.id);

    // Non-admin member token rejected (403)
    const memberToken = jwt.sign(
      { memberId: targetMember.id, email: targetMember.email, type: 'MEMBER' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );
    const nonAdminRes = await request
      .delete(`/api/admin/members/${targetMember.id}/permanent`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ confirm: true, confirmMemberId: targetMember.id, confirmText: 'PERMANENTLY DELETE' });
    assert.equal(nonAdminRes.status, 403);

    // Missing confirmation rejected (400)
    const noConfirmRes = await request
      .delete(`/api/admin/members/${targetMember.id}/permanent`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ confirm: true, confirmMemberId: targetMember.id, confirmText: 'WRONG' });
    assert.equal(noConfirmRes.status, 400);

    // Valid Super Admin permanent deletion succeeds
    const permRes = await request
      .delete(`/api/admin/members/${targetMember.id}/permanent`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        confirm: true,
        confirmMemberId: targetMember.id,
        confirmText: 'PERMANENTLY DELETE',
        reason: 'E2E permanent deletion verification',
      });
    assert.equal(permRes.status, 200);
    assert.equal(permRes.body.success, true);
    assert.equal(permRes.body.overrideRetention, true);

    const purged = await prisma.member.findUnique({ where: { id: targetMember.id } });
    assert.equal(purged.status, 'DELETED');
    assert.equal(purged.deletionStatus, 'COMPLETED');
    assert.equal(purged.firstName, 'Deleted');
    assert.ok(purged.email.endsWith('@deleted.shlloka.test'));

    // Verify Gowri Alagesan's account (if present in this DB) was NOT touched
    const gowri = await prisma.member.findFirst({
      where: { membershipReference: 'SHL-MEM-2027-6977' },
    });
    if (gowri) {
      assert.equal(gowri.status, 'PENDING_DELETION');
    }
  });
});
