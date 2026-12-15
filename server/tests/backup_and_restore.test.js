import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import {
  backupDatabase,
  backupDocuments,
  verifyDatabaseBackupIntegrity,
  restoreDatabase,
  restoreDocuments,
  runFullBackup,
} from '../src/services/backup.service.js';

describe('Priority 1: Automated Database & Document Backup and Restore Verification', () => {
  const scratchRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sy-p1-backup-test-'));
  const backupRoot = path.join(scratchRoot, 'backups');
  const restoreRoot = path.join(scratchRoot, 'restored');
  const sampleUploadsDir = path.join(scratchRoot, 'sample-uploads');

  after(() => {
    fs.rmSync(scratchRoot, { recursive: true, force: true });
  });

  it('1. Creates consistent database and document backups with SHA-256 manifests and restores to disposable targets', async () => {
    // Prepare isolated sample uploads directory (never mutating real server/uploads)
    const docsSub = path.join(sampleUploadsDir, 'documents');
    fs.mkdirSync(docsSub, { recursive: true });
    const samplePdf = path.join(docsSub, 'passport_scan_test.pdf');
    const sampleMed = path.join(docsSub, 'medical_clearance_test.pdf');
    fs.writeFileSync(samplePdf, '%PDF-1.4\n% Sample Passport Content\n', 'utf8');
    fs.writeFileSync(sampleMed, '%PDF-1.4\n% Sample Medical Content\n', 'utf8');

    // Run full backup into isolated backupRoot
    const full = await runFullBackup({
      backupRoot,
      uploadsDir: sampleUploadsDir,
    });

    assert.equal(full.database.status, 'SUCCESS');
    assert.equal(full.database.engine, 'sqlite');
    assert.ok(full.database.sizeBytes > 0);
    assert.ok(fs.existsSync(full.database.backupPath));

    assert.equal(full.documents.status, 'SUCCESS');
    assert.equal(full.documents.fileCount, 2);
    assert.ok(fs.existsSync(full.documents.backupDir));

    // Verify integrity check passes
    const dbManifestPath = `${full.database.backupPath}.manifest.json`;
    const integrity = verifyDatabaseBackupIntegrity(full.database.backupPath, dbManifestPath);
    assert.equal(integrity.valid, true);
    assert.equal(integrity.sha256, full.database.sha256);

    // Restore database into a separate disposable SQLite file
    const disposableDbPath = path.join(restoreRoot, 'disposable_restored.db');
    const dbRestoreRes = await restoreDatabase({
      backupFilePath: full.database.backupPath,
      manifestFilePath: dbManifestPath,
      targetSqlitePath: disposableDbPath,
      overwrite: false,
    });
    assert.equal(dbRestoreRes.restored, true);
    assert.ok(fs.existsSync(disposableDbPath));

    // Verify restored database records, relationships, and SQLite integrity via a separate PrismaClient
    const restoredPrisma = new PrismaClient({
      datasources: { db: { url: `file:${disposableDbPath.replace(/\\/g, '/')}` } },
    });
    try {
      const integrityRows = await restoredPrisma.$queryRawUnsafe('PRAGMA integrity_check;');
      assert.equal(integrityRows[0].integrity_check, 'ok');
      const fkViolations = await restoredPrisma.$queryRawUnsafe('PRAGMA foreign_key_check;');
      assert.equal(fkViolations.length, 0);
      const userCount = await restoredPrisma.user.count();
      assert.ok(userCount >= 1, 'Restored database must contain admin user records');
    } finally {
      await restoredPrisma.$disconnect();
    }

    // Verify overwrite protection: restoring again without overwrite=true must fail
    await assert.rejects(
      () =>
        restoreDatabase({
          backupFilePath: full.database.backupPath,
          manifestFilePath: dbManifestPath,
          targetSqlitePath: disposableDbPath,
          overwrite: false,
        }),
      /already exists/
    );

    // Restore documents independently into a separate disposable directory
    const docsManifestPath = `${full.documents.backupDir}.manifest.json`;
    const disposableDocsDir = path.join(restoreRoot, 'disposable-uploads');
    const docRestoreRes = await restoreDocuments({
      backupDir: full.documents.backupDir,
      manifestFilePath: docsManifestPath,
      targetDir: disposableDocsDir,
      overwrite: false,
    });
    assert.equal(docRestoreRes.restored, true);
    assert.equal(docRestoreRes.restoredCount, 2);
    assert.equal(
      fs.readFileSync(path.join(disposableDocsDir, 'documents', 'passport_scan_test.pdf'), 'utf8'),
      '%PDF-1.4\n% Sample Passport Content\n'
    );
    assert.equal(
      fs.readFileSync(path.join(disposableDocsDir, 'documents', 'medical_clearance_test.pdf'), 'utf8'),
      '%PDF-1.4\n% Sample Medical Content\n'
    );

    // Verify corrupted backup is rejected by integrity check
    const corruptedCopy = path.join(scratchRoot, 'corrupted.sqlite');
    fs.copyFileSync(full.database.backupPath, corruptedCopy);
    fs.appendFileSync(corruptedCopy, 'CORRUPTED_BYTES');
    assert.throws(
      () => verifyDatabaseBackupIntegrity(corruptedCopy, dbManifestPath),
      /checksum verification failed/i
    );
  });
});
