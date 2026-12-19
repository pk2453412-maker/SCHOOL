# Backup, Restore & Disaster Recovery Verification

## Configured Backup Scripts

1. **Encrypted VPS Backup ([backup-vps.sh](file:///C:/Users/i-Windows/Documents/BOT/infrastructure/scripts/backup-vps.sh)):**
   - Dumps PostgreSQL via `pg_dump --format=custom --no-owner --no-acl`.
   - Encrypts both database and storage archives using **`age`** (`BACKUP_AGE_RECIPIENT`) with `umask 077` and SHA-256 checksum sidecar files.
   - Archives `public`, `private`, and (Phase 7 update) **`app-artifacts`** when `$STORAGE_ROOT/app-artifacts` exists, ensuring published school APKs and release artifacts are backed up alongside school files.
   - Enforces retention cleanup (`BACKUP_RETENTION_DAYS`, default 30 days).
2. **Backup Verification Script ([verify-vps-backup.sh](file:///C:/Users/i-Windows/Documents/BOT/infrastructure/scripts/verify-vps-backup.sh)):**
   - Checks SHA-256 sidecars, decrypts with `BACKUP_AGE_IDENTITY`, validates `pg_restore --list`, and lists the storage tarball.
3. **Keystore Security:**
   - Release signing keystores are read from runtime env vars (`ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) or `MOBILE_SIGNING_ROOT` inside the build script, never committed to Git.

## Live Restore Verification Status

**NOT VERIFIED in this Windows local run.** Execution of `backup-vps.sh`, `verify-vps-backup.sh`, and isolated container restore (`docker-compose.restore.yml`) requires a Linux VPS / Docker host with `age`, `pg_dump`, and `pg_restore` configured.
