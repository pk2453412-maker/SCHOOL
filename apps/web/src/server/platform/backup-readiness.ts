import type { ReadinessCheckItem } from "./readiness.service";

const MAX_BACKUP_AGE_HOURS = 24;
const BACKUP_STAMP = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/;

export function evaluateBackupFreshness({
  manifestText,
  databaseBackupExists,
  storageBackupExists,
  nowMs,
}: {
  manifestText: string | null;
  databaseBackupExists: boolean;
  storageBackupExists: boolean;
  nowMs: number;
}): ReadinessCheckItem {
  const unavailable = (summary: string): ReadinessCheckItem => ({
    key: "backup_manifest",
    label: "Encrypted Backup Freshness",
    status: "ATTENTION",
    summary,
  });

  if (!manifestText) return unavailable("The latest backup manifest is missing or unreadable.");
  if (!databaseBackupExists || !storageBackupExists) {
    return unavailable(
      "The latest backup is missing a non-empty encrypted database or storage archive.",
    );
  }

  let manifest: unknown;
  try {
    manifest = JSON.parse(manifestText);
  } catch {
    return unavailable("The latest backup manifest is not valid JSON.");
  }

  if (
    typeof manifest !== "object" ||
    manifest === null ||
    !("timestamp" in manifest) ||
    !("verified" in manifest)
  ) {
    return unavailable(
      "The latest backup manifest is missing its timestamp or restore-verification state.",
    );
  }

  const { timestamp, verified } = manifest;
  if (typeof timestamp !== "string" || typeof verified !== "boolean") {
    return unavailable("The latest backup manifest has invalid timestamp or verification fields.");
  }

  const stamp = BACKUP_STAMP.exec(timestamp);
  if (!stamp) return unavailable("The latest backup manifest timestamp is invalid.");
  const backupTime = Date.parse(
    `${stamp[1]}-${stamp[2]}-${stamp[3]}T${stamp[4]}:${stamp[5]}:${stamp[6]}Z`,
  );
  if (!Number.isFinite(backupTime) || backupTime > nowMs + 5 * 60_000) {
    return unavailable("The latest backup manifest timestamp is invalid or in the future.");
  }
  if (!verified)
    return unavailable("The latest backup has not passed isolated restore verification.");

  const ageHours = Math.floor((nowMs - backupTime) / 3_600_000);
  if (ageHours > MAX_BACKUP_AGE_HOURS) {
    return unavailable(`The latest restore-verified backup is approximately ${ageHours}h old.`);
  }

  return {
    key: "backup_manifest",
    label: "Encrypted Backup Freshness",
    status: "PASS",
    summary: `A restore-verified encrypted database and storage backup is approximately ${ageHours}h old.`,
  };
}
