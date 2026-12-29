# Phase 5 · Verification and rollout

## Readiness checks

1. Apply database migrations and regenerate the Prisma client.
2. Review **Admin → System → Storage** as an authorized company administrator. The report includes active and uploading metadata, unexpired holds, current subscription storage, bonuses, paid packs, warnings, and volume free space.
3. Investigate the counter and untracked file findings. A smaller limit blocks uploads after existing data exceeds it. It does not delete files.
4. Compare a database snapshot with a storage snapshot using the matching school database and mount.

   `node packages/database/scripts/audit-school-storage.mjs --root /absolute/path/to/storage --all --verify`

   This read-only command checks checksums where recorded and reports totals, missing and extra files, old retained files, counter differences, and volume space. The all schools option requires the selected database role to read the full school inventory. Use a read-only account granted complete inventory access. The output contains aggregate counts, not filenames or checksums. Exit code 2 asks the operator to review a finding. Exit code 1 means the comparison could not finish.

5. Make an encrypted backup using the existing [backup procedure](../deployment/backup-recovery.md). Restore the database and file archive to an isolated host or volume. Run the comparison against the restored school data and resolve missing files before switching traffic. The existing restore process changes its selected target, so only use it with an explicitly isolated destination.
6. Check available bytes on the persistent storage mount. The application health page reports the host volume. At or above 80% it calls for review. Set local disk alert and capacity targets from your actual VPS and provider.

## Staged sales

New storage sales are disabled when SCHOOL_STORAGE_SALES is absent or set to off. Existing entitlements, checkout and files continue to work. To allow sales, set all or a comma-separated list of school IDs on the web service. Include an ID after reviewing that school's usage and the physical storage budget. Reductions and removal of recurring packs remain available during a pilot. Review capacity regularly before adding schools.

No subscription, sale or payment has been created for this phase. The local audit found eight schools and no subscriptions. Sixty-three private files share one school's directory. Five file records match exactly by storage key and file size, with correct checksums. Fifty-eight physical files have no exact database storage key. Thirty-seven share a checksum with an existing recorded file, eighteen are duplicates, and three have no matching active checksum. Review their application history and retention requirements before changing records or deleting them.

## Checks run

- All pending migrations passed against an isolated database restored from the local backup.
- The storage report, restricted school role checks, five file checksums, and a separate directory copy passed in the isolated restore.
- Local logical usage reports 3,115 bytes across five active files. Local disk inventory reports 39,191 bytes across 63 files. Local volume use is 80%, with about 91 GiB free.
- Tests cover quota concurrency and rollback, tenant isolation, invoice activation and refunds, storage pilot gating, physical inventory, and backup comparison. These checks do not replace production permissions, workload measurements, off-site backup, or actual host capacity verification.
