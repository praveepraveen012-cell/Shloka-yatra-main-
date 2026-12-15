import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import prisma from '../prisma.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function getDefaultBackupRoot() {
  return process.env.BACKUP_DIR
    ? path.resolve(process.env.BACKUP_DIR)
    : path.join(os.tmpdir(), 'shloka-yatra-backups');
}

export function getDefaultUploadsDir() {
  return process.env.UPLOADS_DIR
    ? path.resolve(process.env.UPLOADS_DIR)
    : path.resolve(__dirname, '../../uploads');
}

export function getRetentionDays() {
  const parsed = Number.parseInt(process.env.BACKUP_RETENTION_DAYS || '30', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30;
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  const data = fs.readFileSync(filePath);
  hash.update(data);
  return hash.digest('hex');
}

function formatTimestamp(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, '-');
}

function appendBackupLog(backupRoot, entry) {
  try {
    fs.mkdirSync(backupRoot, { recursive: true });
    const logPath = path.join(backupRoot, 'backup.log');
    const line = `[${new Date().toISOString()}] ${JSON.stringify(entry)}\n`;
    fs.appendFileSync(logPath, line, 'utf8');
  } catch {
    // Non-fatal if log file cannot be written
  }
}

function resolveSqlitePathFromUrl(dbUrl) {
  const raw = dbUrl.replace(/^file:/, '');
  if (path.isAbsolute(raw)) return raw;
  return path.resolve(__dirname, '../../prisma', raw.replace(/^\.\//, ''));
}

/**
 * Consistent database backup (SQLite via VACUUM INTO, MySQL via mysqldump).
 * Writes atomically via .tmp file so incomplete backups are never treated as valid.
 */
export async function backupDatabase({
  backupRoot = getDefaultBackupRoot(),
  databaseUrl = process.env.DATABASE_URL || 'file:../prisma/dev.db',
  timestamp = formatTimestamp(),
} = {}) {
  const dbBackupsDir = path.join(backupRoot, 'database');
  fs.mkdirSync(dbBackupsDir, { recursive: true });

  const isMysql = databaseUrl.startsWith('mysql://');
  const ext = isMysql ? 'sql' : 'sqlite';
  const finalFilename = `shloka_yatra_db_${timestamp}.${ext}`;
  const tmpPath = path.join(dbBackupsDir, `${finalFilename}.tmp`);
  const finalPath = path.join(dbBackupsDir, finalFilename);
  const manifestPath = path.join(dbBackupsDir, `${finalFilename}.manifest.json`);

  const startedAt = Date.now();
  try {
    if (isMysql) {
      const parsed = new URL(databaseUrl);
      const dbName = parsed.pathname.replace(/^\//, '');
      const args = [
        `--host=${parsed.hostname}`,
        `--port=${parsed.port || '3306'}`,
        `--user=${decodeURIComponent(parsed.username)}`,
        '--single-transaction',
        '--routines',
        '--triggers',
        '--quick',
        `--result-file=${tmpPath}`,
        dbName,
      ];
      await execFileAsync('mysqldump', args, {
        env: {
          ...process.env,
          MYSQL_PWD: decodeURIComponent(parsed.password || ''),
        },
      });
      const stat = fs.statSync(tmpPath);
      if (stat.size === 0) {
        throw new Error('mysqldump produced an empty backup file.');
      }
    } else {
      // Consistent SQLite online snapshot via VACUUM INTO
      const escapedTmp = tmpPath.replace(/'/g, "''");
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      await prisma.$executeRawUnsafe(`VACUUM INTO '${escapedTmp}'`);

      const header = Buffer.alloc(16);
      const fd = fs.openSync(tmpPath, 'r');
      try {
        fs.readSync(fd, header, 0, 16, 0);
      } finally {
        fs.closeSync(fd);
      }
      if (!header.toString('utf8', 0, 15).startsWith('SQLite format 3')) {
        throw new Error('SQLite backup failed header validation.');
      }
    }

    fs.renameSync(tmpPath, finalPath);
    const sizeBytes = fs.statSync(finalPath).size;
    const sha256 = sha256File(finalPath);

    const manifest = {
      type: 'DATABASE_BACKUP',
      engine: isMysql ? 'mysql' : 'sqlite',
      status: 'SUCCESS',
      filename: finalFilename,
      backupPath: finalPath,
      sizeBytes,
      sha256,
      createdAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      retentionDays: getRetentionDays(),
    };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
    appendBackupLog(backupRoot, { event: 'DATABASE_BACKUP_SUCCESS', filename: finalFilename, sizeBytes, sha256 });
    return manifest;
  } catch (err) {
    if (fs.existsSync(tmpPath)) {
      try {
        fs.unlinkSync(tmpPath);
      } catch {}
    }
    appendBackupLog(backupRoot, { event: 'DATABASE_BACKUP_FAILED', error: err.message });
    throw err;
  }
}

function collectFilesRecursive(dir, baseDir = dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(full, baseDir));
    } else if (entry.isFile() && entry.name !== '.gitkeep') {
      results.push({
        fullPath: full,
        relativePath: path.relative(baseDir, full),
      });
    }
  }
  return results;
}

/**
 * Atomic document backup preserving folder hierarchy, filenames, and mtime metadata.
 */
export async function backupDocuments({
  backupRoot = getDefaultBackupRoot(),
  uploadsDir = getDefaultUploadsDir(),
  timestamp = formatTimestamp(),
} = {}) {
  const docsBackupsDir = path.join(backupRoot, 'documents');
  fs.mkdirSync(docsBackupsDir, { recursive: true });

  const folderName = `shloka_yatra_docs_${timestamp}`;
  const tmpDir = path.join(docsBackupsDir, `${folderName}.tmp`);
  const finalDir = path.join(docsBackupsDir, folderName);
  const manifestPath = path.join(docsBackupsDir, `${folderName}.manifest.json`);

  const startedAt = Date.now();
  try {
    fs.mkdirSync(tmpDir, { recursive: true });
    const files = collectFilesRecursive(uploadsDir);
    const fileRecords = [];
    let totalBytes = 0;

    for (const file of files) {
      const destPath = path.join(tmpDir, file.relativePath);
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.copyFileSync(file.fullPath, destPath);
      const srcStat = fs.statSync(file.fullPath);
      fs.utimesSync(destPath, srcStat.atime, srcStat.mtime);

      const checksum = sha256File(destPath);
      if (checksum !== sha256File(file.fullPath)) {
        throw new Error(`Checksum mismatch during document backup for ${file.relativePath}`);
      }
      totalBytes += srcStat.size;
      fileRecords.push({
        relativePath: file.relativePath.replace(/\\/g, '/'),
        sizeBytes: srcStat.size,
        mtimeIso: srcStat.mtime.toISOString(),
        sha256: checksum,
      });
    }

    fs.renameSync(tmpDir, finalDir);
    const manifest = {
      type: 'DOCUMENT_BACKUP',
      status: 'SUCCESS',
      folderName,
      backupDir: finalDir,
      fileCount: fileRecords.length,
      totalBytes,
      createdAt: new Date().toISOString(),
      durationMs: Date.now() - startedAt,
      retentionDays: getRetentionDays(),
      files: fileRecords,
    };
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
    appendBackupLog(backupRoot, {
      event: 'DOCUMENT_BACKUP_SUCCESS',
      folderName,
      fileCount: fileRecords.length,
      totalBytes,
    });
    return manifest;
  } catch (err) {
    if (fs.existsSync(tmpDir)) {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {}
    }
    appendBackupLog(backupRoot, { event: 'DOCUMENT_BACKUP_FAILED', error: err.message });
    throw err;
  }
}

export function verifyDatabaseBackupIntegrity(backupFilePath, manifestFilePath) {
  if (!fs.existsSync(backupFilePath)) {
    throw new Error(`Backup file not found: ${backupFilePath}`);
  }
  const actualSha = sha256File(backupFilePath);
  if (manifestFilePath && fs.existsSync(manifestFilePath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestFilePath, 'utf8'));
    if (manifest.status !== 'SUCCESS') {
      throw new Error('Cannot restore from an incomplete or failed backup manifest.');
    }
    if (manifest.sha256 !== actualSha) {
      throw new Error('Database backup checksum verification failed.');
    }
  }
  return { valid: true, sha256: actualSha, sizeBytes: fs.statSync(backupFilePath).size };
}

export async function restoreDatabase({
  backupFilePath,
  manifestFilePath,
  targetSqlitePath,
  targetMysqlUrl,
  overwrite = false,
} = {}) {
  verifyDatabaseBackupIntegrity(backupFilePath, manifestFilePath);

  if (targetMysqlUrl) {
    const parsed = new URL(targetMysqlUrl);
    const dbName = parsed.pathname.replace(/^\//, '');
    const sqlContent = fs.readFileSync(backupFilePath, 'utf8');
    await execFileAsync(
      'mysql',
      [
        `--host=${parsed.hostname}`,
        `--port=${parsed.port || '3306'}`,
        `--user=${decodeURIComponent(parsed.username)}`,
        dbName,
      ],
      {
        input: sqlContent,
        env: { ...process.env, MYSQL_PWD: decodeURIComponent(parsed.password || '') },
      }
    );
    return { restored: true, engine: 'mysql', target: dbName };
  }

  if (!targetSqlitePath) {
    throw new Error('targetSqlitePath or targetMysqlUrl is required for restore.');
  }
  if (fs.existsSync(targetSqlitePath) && !overwrite) {
    throw new Error(`Target database already exists (${targetSqlitePath}). Pass overwrite=true to replace.`);
  }
  fs.mkdirSync(path.dirname(targetSqlitePath), { recursive: true });
  fs.copyFileSync(backupFilePath, targetSqlitePath);

  return {
    restored: true,
    engine: 'sqlite',
    target: targetSqlitePath,
    sha256: sha256File(targetSqlitePath),
  };
}

export async function restoreDocuments({
  backupDir,
  manifestFilePath,
  targetDir,
  overwrite = false,
} = {}) {
  if (!fs.existsSync(backupDir)) {
    throw new Error(`Document backup directory not found: ${backupDir}`);
  }
  if (!targetDir) {
    throw new Error('targetDir is required for document restore.');
  }
  const manifest = manifestFilePath
    ? JSON.parse(fs.readFileSync(manifestFilePath, 'utf8'))
    : null;
  if (manifest && manifest.status !== 'SUCCESS') {
    throw new Error('Cannot restore from an incomplete document backup.');
  }

  fs.mkdirSync(targetDir, { recursive: true });
  const entries = manifest
    ? manifest.files
    : collectFilesRecursive(backupDir).map((f) => ({ relativePath: f.relativePath.replace(/\\/g, '/') }));

  let restoredCount = 0;
  for (const item of entries) {
    const safeRel = path.normalize(item.relativePath).replace(/^(\.\.(\/|\\|$))+/, '');
    const srcPath = path.join(backupDir, safeRel);
    const destPath = path.join(targetDir, safeRel);

    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing file in document backup: ${safeRel}`);
    }
    if (item.sha256 && sha256File(srcPath) !== item.sha256) {
      throw new Error(`Corrupted file in document backup: ${safeRel}`);
    }
    if (fs.existsSync(destPath) && !overwrite) {
      continue; // Prevent accidental overwrite of existing uploads
    }

    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(srcPath, destPath);
    if (item.mtimeIso) {
      const dt = new Date(item.mtimeIso);
      fs.utimesSync(destPath, dt, dt);
    }
    restoredCount += 1;
  }

  return { restored: true, restoredCount, targetDir };
}

export function pruneExpiredBackups({
  backupRoot = getDefaultBackupRoot(),
  retentionDays = getRetentionDays(),
} = {}) {
  const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const sub of ['database', 'documents']) {
    const dir = path.join(backupRoot, sub);
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      const stat = fs.statSync(full);
      if (stat.mtimeMs < cutoffMs) {
        fs.rmSync(full, { recursive: true, force: true });
        removed += 1;
      }
    }
  }
  return { removed };
}

export async function runFullBackup(options = {}) {
  const timestamp = formatTimestamp();
  const dbManifest = await backupDatabase({ ...options, timestamp });
  const docManifest = await backupDocuments({ ...options, timestamp });
  const pruned = pruneExpiredBackups(options);
  return { timestamp, database: dbManifest, documents: docManifest, pruned };
}

export function startBackupScheduler() {
  if (process.env.BACKUP_SCHEDULER_ENABLED !== 'true') return null;
  const intervalMs = 24 * 60 * 60 * 1000; // Daily
  const timer = setInterval(() => {
    runFullBackup().catch((err) => {
      console.error('[BACKUP_SCHEDULER] Daily backup failed:', err.message);
    });
  }, intervalMs);
  if (timer.unref) timer.unref();
  return timer;
}
