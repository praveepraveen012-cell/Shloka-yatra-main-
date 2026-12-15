import prisma from '../prisma.js';
import { executeScheduledAccountDeletions } from '../services/accountDeletionWorker.js';

async function main() {
  console.log('[CLI_RUNNER] Running Account Deletion Retention Worker...');
  const result = await executeScheduledAccountDeletions();
  console.log(`[CLI_RUNNER] Completed. Processed: ${result.processedCount} account(s).`);
  if (result.deletedMembers.length > 0) {
    console.log('[CLI_RUNNER] Processed members:', result.deletedMembers.map(m => m.reference));
  }
}

main()
  .catch((err) => {
    console.error('[CLI_RUNNER] Worker failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
