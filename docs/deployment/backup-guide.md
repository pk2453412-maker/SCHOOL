# Backup Guide

The repository contains `infrastructure/scripts/backup.sh`, `verify-backup.sh`, `restore.sh`, and systemd timer/service units. The backup script writes encrypted PostgreSQL and local storage archives beneath `BACKUP_ROOT`; it requires `BACKUP_ENCRYPTION_PASSPHRASE` in the job environment. Do not put the passphrase in shell history, a checked-in file, or a normal web/worker environment.

On an authorized Linux staging/backup host, after configuring an isolated restore database and checking the script configuration:

```bash
bash infrastructure/scripts/backup.sh
bash infrastructure/scripts/verify-backup.sh <backup-directory>
```

`verify-backup.sh` verifies checksums, decrypts the archives, restores PostgreSQL into `RESTORE_TARGET_DB` (default `arclivo_restore_check`), and checks the storage archive. It then marks the manifest `verified: true`. Run verification only against a dedicated restore environment; the script creates/drops its target database on the Compose PostgreSQL service.

No backup or restore was executed here. A fresh directory alone is not evidence of a recoverable backup. See [disaster recovery](disaster-recovery.md) and the existing [backup recovery notes](backup-recovery.md).
