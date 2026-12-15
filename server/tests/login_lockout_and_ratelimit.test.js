import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../src/index.js';
import prisma from '../src/prisma.js';
import { normalizeThrottleKey } from '../src/services/securityThrottle.service.js';

describe('Priority 2: DB-Backed Login Lockout & Rate-Limiting Security', () => {
  const ts = Date.now();
  const testEmail = `lockout.test.${ts}@example.com`;
  const testMobile = `+9198222${String(ts).slice(-5)}`;
  let member;

  before(async () => {
    const hash = await bcrypt.hash('CorrectPass@123', 10);
    member = await prisma.member.create({
      data: {
        membershipReference: `SHL-LOCK-${ts}`,
        firstName: 'Lockout',
        lastName: 'Tester',
        email: testEmail,
        mobile: testMobile,
        passwordHash: hash,
        status: 'ACTIVE',
        isVerified: true,
      },
    });
  });

  after(async () => {
    await prisma.securityThrottle.deleteMany({
      where: {
        OR: [
          { key: { contains: testEmail } },
          { key: { contains: testMobile } },
          { key: { contains: testMobile.slice(-10) } },
          { key: { contains: `forgot.${ts}` } },
        ],
      },
    });
    await prisma.memberOtp.deleteMany({ where: { mobile: testMobile } });
    if (member?.id) {
      await prisma.member.delete({ where: { id: member.id } }).catch(() => {});
    }
  });

  it('1. Locks account after 5 failed login attempts, blocks 6th attempt, persists in DB, and resets after expiry + success', async () => {
    // Attempts 1..4 fail with 401
    for (let i = 1; i <= 4; i++) {
      const res = await request(app).post('/api/membership/login').send({
        identifier: testEmail,
        password: 'WrongPassword!1',
      });
      assert.equal(res.status, 401, `Attempt ${i} should return 401`);
    }

    // 5th failed attempt triggers temporary lockout (429)
    const fifth = await request(app).post('/api/membership/login').send({
      identifier: testEmail,
      password: 'WrongPassword!1',
    });
    assert.equal(fifth.status, 429);
    assert.ok(fifth.headers['retry-after']);

    // 6th attempt even with correct password is blocked while locked
    const sixth = await request(app).post('/api/membership/login').send({
      identifier: testEmail,
      password: 'CorrectPass@123',
    });
    assert.equal(sixth.status, 429);

    // Verify DB persistence (survives backend restart)
    const key = normalizeThrottleKey('MEMBER_LOGIN', testEmail);
    const dbRecord = await prisma.securityThrottle.findUnique({ where: { key } });
    assert.ok(dbRecord && dbRecord.lockedUntil && dbRecord.lockedUntil > new Date());

    // Simulate lockout expiry
    await prisma.securityThrottle.update({
      where: { key },
      data: { lockedUntil: new Date(Date.now() - 1000) },
    });

    // Successful login after expiry succeeds and resets counter
    const successRes = await request(app).post('/api/membership/login').send({
      identifier: testEmail,
      password: 'CorrectPass@123',
    });
    assert.equal(successRes.status, 200);
    assert.ok(successRes.body.token);

    const afterReset = await prisma.securityThrottle.findUnique({ where: { key } });
    assert.equal(afterReset.attempts, 0);
    assert.equal(afterReset.lockedUntil, null);
  });

  it('2. Handles concurrent failed login attempts atomically without race bypass', async () => {
    const concurrentEmail = `concurrent.${ts}@example.com`;
    const attempts = await Promise.all(
      Array.from({ length: 6 }, () =>
        request(app).post('/api/membership/login').send({
          identifier: concurrentEmail,
          password: 'WrongPassword!1',
        })
      )
    );
    const statuses = attempts.map((r) => r.status);
    assert.ok(statuses.some((s) => s === 429), `Expected at least one 429 lockout, got ${statuses.join(',')}`);
    await prisma.securityThrottle.deleteMany({ where: { key: { contains: concurrentEmail } } });
  });

  it('3. Enforces OTP request and failed OTP verification limits', async () => {
    const otpMobile = `+9198333${String(ts).slice(-5)}`;
    // Consume 5 OTP requests (bypassing 30s MemberOtp cooldown by clearing MemberOtp rows between sends)
    for (let i = 1; i <= 5; i++) {
      await prisma.memberOtp.deleteMany({ where: { mobile: otpMobile } });
      const res = await request(app).post('/api/membership/request-mobile-otp').send({
        mobile: otpMobile,
        countryCode: '+91',
      });
      assert.equal(res.status, 200, `OTP request ${i} should succeed`);
    }
    // 6th OTP request within 15 minutes must be blocked
    await prisma.memberOtp.deleteMany({ where: { mobile: otpMobile } });
    const blockedOtpReq = await request(app).post('/api/membership/request-mobile-otp').send({
      mobile: otpMobile,
      countryCode: '+91',
    });
    assert.equal(blockedOtpReq.status, 429);

    // Verify inline OTP brute-force lockout (clear OTP_REQUEST throttle & MemberOtp, issue 1 OTP, try 5 wrong codes)
    await prisma.securityThrottle.deleteMany({ where: { key: { contains: otpMobile.slice(-10) } } });
    await prisma.memberOtp.deleteMany({ where: { mobile: otpMobile } });
    const issued = await request(app).post('/api/membership/request-mobile-otp').send({
      mobile: otpMobile,
      countryCode: '+91',
    });
    assert.equal(issued.status, 200);

    for (let i = 1; i <= 4; i++) {
      const bad = await request(app).post('/api/membership/verify-inline-otp').send({
        mobile: otpMobile,
        countryCode: '+91',
        otp: '000000',
      });
      assert.equal(bad.status, 400);
    }
    const fifthBad = await request(app).post('/api/membership/verify-inline-otp').send({
      mobile: otpMobile,
      countryCode: '+91',
      otp: '000000',
    });
    assert.equal(fifthBad.status, 429);

    await prisma.memberOtp.deleteMany({ where: { mobile: otpMobile } });
    await prisma.securityThrottle.deleteMany({ where: { key: { contains: otpMobile.slice(-10) } } });
  });

  it('4. Enforces non-enumerating forgot-password rate limits', async () => {
    const unknownEmail = `forgot.${ts}@example.com`;
    for (let i = 1; i <= 5; i++) {
      const res = await request(app).post('/api/auth/forgot-password').send({ email: unknownEmail });
      assert.equal(res.status, 200);
      assert.ok(!res.body.message.toLowerCase().includes('not found'));
    }
    const sixth = await request(app).post('/api/auth/forgot-password').send({ email: unknownEmail });
    assert.equal(sixth.status, 429);
  });
});
