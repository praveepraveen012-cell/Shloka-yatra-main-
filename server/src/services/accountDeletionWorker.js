import prisma from '../prisma.js';

/**
 * Executes automatic permanent deletion for all accounts whose 7-day retention period has expired.
 * Idempotent: Can be safely run repeatedly.
 * 
 * Retention & Deletion Policy:
 * 1. Eligible accounts: status === 'PENDING_DELETION' and scheduledDeletionDate <= referenceDate.
 * 2. Unconfirmed bookings: Marked CANCELLED so inventory is unlocked.
 * 3. Private files & compliance documents: Purged to protect devotee privacy.
 * 4. Devotee PII: Anonymized (name, email, mobile, DOB, avatar, password hash, clerkId cleared).
 * 5. Financial & Tax Records: Preserved (booking reference, payment amounts, transaction IDs, audit history).
 * 6. Audit Trail: A permanent log of the deletion event is recorded.
 * 
 * @param {Date} [referenceDate=new Date()]
 * @returns {Promise<{ processedCount: number, deletedMembers: Array<{ id: string, reference: string, originalEmail: string }> }>}
 */
export async function executeScheduledAccountDeletions(referenceDate = new Date()) {
  const eligibleMembers = await prisma.member.findMany({
    where: {
      status: 'PENDING_DELETION',
      scheduledDeletionDate: {
        lte: referenceDate,
      },
    },
    include: {
      bookings: {
        select: { id: true, bookingReference: true, status: true },
      },
    },
  });

  if (eligibleMembers.length === 0) {
    return { success: true, processedCount: 0, deletedMembers: [] };
  }

  const deletedMembers = [];

  for (const member of eligibleMembers) {
    const completionTimestamp = new Date();

    await prisma.$transaction(async (tx) => {
      // 1. Cancel unconfirmed/pending bookings
      await tx.booking.updateMany({
        where: {
          memberId: member.id,
          status: { in: ['PENDING', 'PENDING_CONFIRMATION'] },
        },
        data: {
          status: 'CANCELLED',
          cancellationReason: 'Permanent account deletion executed automatically after 35-day retention period.',
          cancelledAt: completionTimestamp,
        },
      });

      // 2. Remove private uploaded compliance documents to protect privacy
      await tx.uploadedDocument.deleteMany({
        where: {
          booking: {
            memberId: member.id,
          },
        },
      });

      // 3. Anonymize personal identifiable information (PII)
      // Retain unique ID and membership reference for financial audit and tax compliance
      const anonymizedEmail = `deleted_${member.id.slice(0, 8)}_${Date.now()}@deleted.shlloka.test`;

      await tx.member.update({
        where: { id: member.id },
        data: {
          status: 'DELETED',
          deletionStatus: 'COMPLETED',
          deletionCompletedAt: completionTimestamp,
          firstName: 'Deleted',
          lastName: 'Member',
          email: anonymizedEmail,
          mobile: null,
          whatsapp: null,
          avatarUrl: null,
          dateOfBirth: null,
          gender: null,
          state: '',
          city: '',
          passwordHash: null,
          clerkId: null,
          internalNotes: `Permanent account deletion completed on ${completionTimestamp.toISOString()} following 35-day retention schedule. Original Reference: ${member.membershipReference}. Personal contact records permanently purged per privacy compliance guidelines.`,
        },
      });

      // 4. Record permanent audit trail
      await tx.auditLog.create({
        data: {
          userEmail: 'system@shlloka.com',
          action: 'MEMBER_PERMANENT_DELETION_EXECUTED',
          entity: 'MEMBER',
          entityId: member.id,
          details: JSON.stringify({
            memberId: member.id,
            reference: member.membershipReference,
            requestedAt: member.deletionRequestedAt,
            scheduledFor: member.scheduledDeletionDate,
            completedAt: completionTimestamp.toISOString(),
          }),
        },
      });
    });

    deletedMembers.push({
      id: member.id,
      reference: member.membershipReference,
      originalEmail: member.email,
    });
  }

  console.log(`[RETENTION_WORKER] Successfully permanently deleted and anonymized ${deletedMembers.length} expired member account(s).`);
  return { success: true, processedCount: deletedMembers.length, deletedMembers };
}

/**
 * Starts the recurring background interval for scheduled account deletions.
 * @param {number} [intervalMs=3600000] - Default every 1 hour (3600000 ms)
 */
export function startAccountDeletionScheduler(intervalMs = 60 * 60 * 1000) {
  // Run once on startup
  executeScheduledAccountDeletions().catch((err) => {
    console.error('[RETENTION_WORKER] Startup execution error:', err.message);
  });

  const timer = setInterval(() => {
    executeScheduledAccountDeletions().catch((err) => {
      console.error('[RETENTION_WORKER] Scheduled execution error:', err.message);
    });
  }, intervalMs);

  if (timer.unref) timer.unref();
  return timer;
}
