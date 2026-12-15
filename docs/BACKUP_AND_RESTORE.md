# Shloka Yatra 2027 — Automated Database & Document Backup and Restore Guide

## 1. Overview
The backup service ([server/src/services/backup.service.js](../server/src/services/backup.service.js)) provides consistent, checksum-verified backups for both the database and private uploaded documents (`server/uploads/documents/`).

- **Backup Directory (`BACKUP_DIR`):** Defaults to `<OS_TEMP>/shloka-yatra-backups` (outside the application source tree). In Linux production, set `BACKUP_DIR=/var/backups/shloka-yatra` with `chmod 700`.
- **Retention (`BACKUP_RETENTION_DAYS`):** Defaults to `30` days. Expired backups are pruned only after a new backup completes successfully.
- **Database Credentials:** Read exclusively from `DATABASE_URL` (`MYSQL_PWD` passed via child process environment for `mysqldump`/`mysql`, never on the CLI).

## 2. Running Backups
### Manual / Cron Execution
```bash
cd server
npm run backup
```
### Daily Cron (Linux EC2 Example — 02:00 AM IST)
```cron
0 20 * * * cd /opt/shloka-yatra/server && /usr/bin/node src/scripts/backup.js >> /var/log/shloka-backup.log 2>&1
```
*(Or set `BACKUP_SCHEDULER_ENABLED=true` in `server/.env` for in-process daily scheduling.)*

## 3. Integrity & Atomicity Guarantees
- Database backups write to a `.tmp` file (`VACUUM INTO` for SQLite; `mysqldump --single-transaction` for MySQL), validate the output, compute SHA-256, and atomically rename on success.
- Document backups copy all uploaded files into a `.tmp` staging directory, verify per-file SHA-256 checksums, preserve original relative paths and `mtime` timestamps, and write a `.manifest.json`.
- Incomplete or failed backups never produce a `SUCCESS` manifest and are cleaned up.

## 4. Restore Procedure (Disposable Staging / Recovery)
1. **Verify integrity** using the manifest SHA-256 before restoring.
2. **Restore Database (SQLite or MySQL):**
   ```bash
   node src/scripts/restore.js --dbBackup <path-to-backup> --dbManifest <path-to-manifest> --targetSqlite <disposable-db-path>
   # Or for MySQL:
   node src/scripts/restore.js --dbBackup <path-to-sql> --dbManifest <path-to-manifest> --targetMysqlUrl "$TARGET_DATABASE_URL"
   ```
3. **Restore Documents Independently:**
   ```bash
   node src/scripts/restore.js --docsBackup <path-to-docs-folder> --docsManifest <path-to-manifest> --targetDocs <disposable-docs-dir>
   ```
4. **Preventing Accidental Overwrite:** Existing target databases and document files are **never** overwritten unless `--overwrite true` is explicitly supplied.

## 5. Production AWS Requirements (Not Yet Provisioned)
- Enable **Amazon RDS MySQL** automated daily snapshots (7–35 day retention) and Point-In-Time Recovery (PITR) in `ap-south-1`.
- Migrate `server/uploads/documents/` to a private **Amazon S3** bucket with **Bucket Versioning**, **SSE-KMS/SSE-S3 encryption**, and **Cross-Region Replication** or lifecycle rules.
