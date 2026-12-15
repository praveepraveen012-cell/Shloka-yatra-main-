/**
 * Controlled Non-Destructive SQLite -> MySQL Data Migration Script
 *
 * Usage:
 *   SOURCE_DATABASE_URL="file:../prisma/dev.db" \
 *   TARGET_DATABASE_URL="mysql://user:pass@host:3306/shloka_yatra" \
 *   node src/scripts/migrate_sqlite_to_mysql.js
 *
 * Prerequisites:
 *   1. Run `npm run backup` first to back up SQLite & documents.
 *   2. Create target MySQL database and deploy schema:
 *      `npx prisma migrate deploy --schema=../prisma/schema.mysql.prisma`
 *   3. Generate MySQL Prisma client if running against MySQL directly.
 */
import { PrismaClient } from '@prisma/client';

const TABLE_ORDER = [
  'user',
  'package',
  'departure',
  'route',
  'pricingTier',
  'member',
  'booking',
  'traveller',
  'payment',
  'refund',
  'uploadedDocument',
  'consentRecord',
  'legalDocument',
  'supportTicket',
  'enquiry',
  'faq',
  'galleryItem',
  'memberOtp',
  'whatsAppMessage',
  'bookingNote',
  'documentTemplate',
  'documentSubmission',
  'documentReview',
  'auditLog',
  'securityThrottle',
];

async function main() {
  const sourceUrl = process.env.SOURCE_DATABASE_URL;
  const targetUrl = process.env.TARGET_DATABASE_URL;

  if (!sourceUrl || !targetUrl) {
    throw new Error('Both SOURCE_DATABASE_URL and TARGET_DATABASE_URL environment variables are required.');
  }
  if (!targetUrl.startsWith('mysql://')) {
    throw new Error('TARGET_DATABASE_URL must be a valid mysql:// connection string.');
  }

  const source = new PrismaClient({ datasources: { db: { url: sourceUrl } } });
  const target = new PrismaClient({ datasources: { db: { url: targetUrl } } });

  try {
    console.log('Starting non-destructive SQLite -> MySQL migration...');
    for (const model of TABLE_ORDER) {
      const rows = await source[model].findMany();
      if (rows.length === 0) {
        console.log(`- ${model}: 0 rows (skipped)`);
        continue;
      }

      await target.$transaction(async (tx) => {
        for (const row of rows) {
          await tx[model].upsert({
            where: { id: row.id },
            update: {},
            create: row,
          });
        }
      });

      const targetCount = await target[model].count();
      if (targetCount < rows.length) {
        throw new Error(`Row count mismatch on ${model}: source=${rows.length}, target=${targetCount}`);
      }
      console.log(`✓ ${model}: migrated & verified ${rows.length} rows (target total: ${targetCount})`);
    }
    console.log('Migration and row-count validation completed successfully.');
  } finally {
    await source.$disconnect();
    await target.$disconnect();
  }
}

main().catch((err) => {
  console.error('Migration aborted:', err.message);
  process.exitCode = 1;
});
