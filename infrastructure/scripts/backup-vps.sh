#!/usr/bin/env bash
set -euo pipefail
umask 077

: "${BACKUP_DATABASE_URL:?BACKUP_DATABASE_URL must be set}"
: "${STORAGE_ROOT:?STORAGE_ROOT must be set}"
: "${BACKUP_ROOT:?BACKUP_ROOT must be set}"
: "${BACKUP_AGE_RECIPIENT:?BACKUP_AGE_RECIPIENT must be set}"

BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
if [[ ! "$BACKUP_RETENTION_DAYS" =~ ^[0-9]+$ ]] || (( BACKUP_RETENTION_DAYS < 1 )); then
  echo "BACKUP_RETENTION_DAYS must be a positive integer" >&2
  exit 1
fi

for command in pg_dump age tar sha256sum find realpath; do
  command -v "$command" >/dev/null 2>&1 || {
    echo "Required backup command is unavailable: $command" >&2
    exit 1
  }
done

[[ "$STORAGE_ROOT" = /* && "$BACKUP_ROOT" = /* ]] || {
  echo "STORAGE_ROOT and BACKUP_ROOT must be absolute paths" >&2
  exit 1
}
STORAGE_ROOT="$(realpath "$STORAGE_ROOT")"
[[ "$STORAGE_ROOT" != "/" && -d "$STORAGE_ROOT/public" && -d "$STORAGE_ROOT/private" ]] || {
  echo "STORAGE_ROOT must be a dedicated storage directory containing public and private roots" >&2
  exit 1
}
mkdir -p -- "$BACKUP_ROOT"
BACKUP_ROOT="$(realpath "$BACKUP_ROOT")"
[[ "$BACKUP_ROOT" != "/" && "$BACKUP_ROOT" != "$STORAGE_ROOT" ]] || {
  echo "BACKUP_ROOT must be a dedicated directory, not the filesystem or storage root" >&2
  exit 1
}
case "$BACKUP_ROOT/" in
  "$STORAGE_ROOT/public/"*|"$STORAGE_ROOT/private/"*|"$STORAGE_ROOT/temp/"*)
    echo "BACKUP_ROOT must not be inside public, private, or temp storage" >&2
    exit 1
    ;;
esac
chmod 700 "$BACKUP_ROOT"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)-$$"
database_archive="$BACKUP_ROOT/postgres-$timestamp.dump.age"
storage_archive="$BACKUP_ROOT/storage-$timestamp.tar.gz.age"
database_partial="$database_archive.part"
storage_partial="$storage_archive.part"
trap 'rm -f -- "$database_partial" "$storage_partial"' EXIT

storage_dirs=(public private)
if [[ -d "$STORAGE_ROOT/app-artifacts" ]]; then
  storage_dirs+=(app-artifacts)
fi
pg_dump --format=custom --no-owner --no-acl "$BACKUP_DATABASE_URL" \
  | age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" > "$database_partial"
tar --directory="$STORAGE_ROOT" --create --gzip --file=- "${storage_dirs[@]}" \
  | age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" > "$storage_partial"
mv -- "$database_partial" "$database_archive"
mv -- "$storage_partial" "$storage_archive"

(
  cd "$BACKUP_ROOT"
  sha256sum "$(basename "$database_archive")" > "$(basename "$database_archive").sha256"
  sha256sum "$(basename "$storage_archive")" > "$(basename "$storage_archive").sha256"
)

find "$BACKUP_ROOT" -maxdepth 1 -type f \
  \( -name 'postgres-*.dump.age' -o -name 'postgres-*.dump.age.sha256' \
     -o -name 'storage-*.tar.gz.age' -o -name 'storage-*.tar.gz.age.sha256' \) \
  -mtime "+$BACKUP_RETENTION_DAYS" -delete

printf 'Encrypted backups created: %s and %s\n' "$database_archive" "$storage_archive"
