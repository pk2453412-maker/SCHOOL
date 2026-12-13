# Backup and recovery

`infrastructure/scripts/backup-vps.sh` streams a PostgreSQL custom-format dump
and the VPS `storage/public` and `storage/private` trees through `age`
encryption. It uses `umask 077`, a mode-`0700` backup directory, SHA-256
checksums, and configurable local retention. It does not back up temporary
uploads or recursively include its own backup directory.

## Required configuration

Install PostgreSQL client tools, GNU tar/coreutils, `age`, and a scheduler on
the Linux VPS. Configure:

- `BACKUP_DATABASE_URL`: dedicated `arclivo_backup` connection string. This
  role is read-only and has `BYPASSRLS` only to produce a complete database
  dump; never reuse it in the web runtime. Use a PostgreSQL/libpq connection
  URI without Prisma-only query parameters such as `schema=public`.
- `STORAGE_ROOT`: absolute persistent VPS storage path.
- `BACKUP_ROOT`: absolute path outside public/private/temp directories; prefer
  a dedicated encrypted backup filesystem.
- `BACKUP_AGE_RECIPIENT`: age public recipient; never store the private
  identity on the VPS.
- `BACKUP_RETENTION_DAYS`: positive retention period (default 30).

Schedule the script with a protected environment and logs. Copy encrypted
artifacts and checksum files off-server using an operator-managed secure
transfer. Never expose the backup directory through Nginx.

```sh
bash infrastructure/scripts/backup-vps.sh
```

## Verification and recovery

`verify-vps-backup.sh` checks checksums, decrypts to pipes, validates the dump
with `pg_restore --list`, and lists the storage archive without extracting it.
It requires `BACKUP_AGE_IDENTITY` to refer to a separately protected recovery
identity file.

```sh
bash infrastructure/scripts/verify-vps-backup.sh \
  /secure-backups/postgres-<timestamp>.dump.age \
  /secure-backups/storage-<timestamp>.tar.gz.age
```

For legacy OpenSSL-encrypted `backup.sh` archives, `verify-backup.sh` invokes
`restore.sh`, which starts a uniquely named project from
`docker-compose.restore.yml` on an isolated internal network and restores only
to its disposable PostgreSQL volume. Create `.env.restore` from
`.env.restore.example`; its password is independent of every production
credential. The script cleans up only that unique restore project. Storage is
expanded under a temporary directory, never the live storage root.

The age-based `backup-vps.sh` format is checksum/format-verified by
`verify-vps-backup.sh`. It is not accepted by the legacy `restore.sh`; perform
its full database and file recovery drill in an isolated recovery host, then
run tenant-isolation and critical workflow checks there. No format check or
successful dump command alone proves recoverability.

Keep the age private identity and off-server copies under separate access
controls. Document key rotation and ensure at least one recovery operator can
decrypt archives without relying on the production VPS.

No backup or restore has been executed in this development environment.
