#!/usr/bin/env bash
set -euo pipefail
umask 077

if [[ "$#" -ne 2 ]]; then
  echo "Usage: verify-vps-backup.sh <postgres.dump.age> <storage.tar.gz.age>" >&2
  exit 2
fi
: "${BACKUP_AGE_IDENTITY:?BACKUP_AGE_IDENTITY must point to a decryption identity file}"

database_archive="$1"
storage_archive="$2"
[[ -f "$database_archive" && -f "$database_archive.sha256" ]] || {
  echo "Database backup or checksum file is missing" >&2
  exit 1
}
[[ -f "$storage_archive" && -f "$storage_archive.sha256" ]] || {
  echo "Storage backup or checksum file is missing" >&2
  exit 1
}
[[ -f "$BACKUP_AGE_IDENTITY" ]] || {
  echo "Backup decryption identity file is missing" >&2
  exit 1
}

for command in age pg_restore tar sha256sum; do
  command -v "$command" >/dev/null 2>&1 || {
    echo "Required verification command is unavailable: $command" >&2
    exit 1
  }
done

(
  cd "$(dirname "$database_archive")"
  sha256sum --check "$(basename "$database_archive").sha256"
)
(
  cd "$(dirname "$storage_archive")"
  sha256sum --check "$(basename "$storage_archive").sha256"
)
age --decrypt --identity "$BACKUP_AGE_IDENTITY" "$database_archive" | pg_restore --list -
age --decrypt --identity "$BACKUP_AGE_IDENTITY" "$storage_archive" | tar --list --gzip --file=- >/dev/null

echo "Encrypted database and storage archives passed checksum and format verification."
