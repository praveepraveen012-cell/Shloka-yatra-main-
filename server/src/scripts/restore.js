import path from 'node:path';
import { restoreDatabase, restoreDocuments } from '../services/backup.service.js';

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
      args[key] = val;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const overwrite = args.overwrite === 'true';

  if (args.dbBackup) {
    const dbRes = await restoreDatabase({
      backupFilePath: path.resolve(args.dbBackup),
      manifestFilePath: args.dbManifest ? path.resolve(args.dbManifest) : undefined,
      targetSqlitePath: args.targetSqlite ? path.resolve(args.targetSqlite) : undefined,
      targetMysqlUrl: args.targetMysqlUrl,
      overwrite,
    });
    console.log('Database restore result:', JSON.stringify(dbRes, null, 2));
  }

  if (args.docsBackup && args.targetDocs) {
    const docRes = await restoreDocuments({
      backupDir: path.resolve(args.docsBackup),
      manifestFilePath: args.docsManifest ? path.resolve(args.docsManifest) : undefined,
      targetDir: path.resolve(args.targetDocs),
      overwrite,
    });
    console.log('Document restore result:', JSON.stringify(docRes, null, 2));
  }

  if (!args.dbBackup && !args.docsBackup) {
    console.log(
      'Usage: node src/scripts/restore.js --dbBackup <file> --targetSqlite <path> [--dbManifest <file>] [--docsBackup <dir> --targetDocs <dir> --docsManifest <file>] [--overwrite true]'
    );
  }
}

main().catch((err) => {
  console.error('Restore failed:', err.message);
  process.exitCode = 1;
});
