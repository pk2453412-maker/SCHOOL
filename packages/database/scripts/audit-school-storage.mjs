import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, readdir, statfs } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import pg from "pg";

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const chargeable = new Set(["ACTIVE", "UPLOADING"]);

async function directory(path) {
  const stat = await lstat(path).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
  if (!stat) return false;
  if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error("Unsafe storage directory");
  return true;
}

async function* files(path, key) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const child = join(path, entry.name);
    const name = key + "/" + entry.name;
    const stat = await lstat(child, { bigint: true });
    if (stat.isSymbolicLink() || (!stat.isDirectory() && !stat.isFile()))
      throw new Error("Unsafe storage entry");
    if (stat.isDirectory()) yield* files(child, name);
    else yield { key: name, path: child, bytes: stat.size };
  }
}

async function sha256(path) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

// Read each school's two subtrees, never a path supplied by a database row.
// Report counts only. The operator can investigate discrepancies separately.
export async function compareSchool(root, schoolId, assets, verify = false) {
  if (!uuid.test(schoolId) || !(await directory(root))) throw new Error("Invalid scope");
  const pending = new Map();
  let recordedBytes = 0n,
    diskBytes = 0n,
    extraBytes = 0n,
    retainedBytes = 0n;
  const counts = {
    files: 0,
    missing: 0,
    wrongSize: 0,
    wrongChecksum: 0,
    unchecked: 0,
    invalidKeys: 0,
    untracked: 0,
    retained: 0,
  };
  for (const asset of assets) {
    if (chargeable.has(asset.status)) recordedBytes += BigInt(asset.bytes);
    const parts = asset.key.split("/");
    if (
      !["private", "public"].includes(parts[0]) ||
      parts[1] !== "schools" ||
      parts[2] !== schoolId ||
      parts.length < 4 ||
      parts.some((part) => !part || part === "." || part === ".." || part.includes("\\")) ||
      pending.has(asset.key)
    ) {
      counts.invalidKeys++;
      continue;
    }
    pending.set(asset.key, asset);
  }
  for (const visibility of ["public", "private"]) {
    const area = join(root, visibility),
      schools = join(area, "schools"),
      scope = join(schools, schoolId);
    if (!(await directory(area)) || !(await directory(schools)) || !(await directory(scope)))
      continue;
    for await (const file of files(scope, visibility + "/schools/" + schoolId)) {
      counts.files++;
      diskBytes += file.bytes;
      const asset = pending.get(file.key);
      if (!asset) {
        counts.untracked++;
        extraBytes += file.bytes;
        continue;
      }
      pending.delete(file.key);
      if (!chargeable.has(asset.status)) {
        counts.retained++;
        retainedBytes += file.bytes;
        continue;
      }
      if (file.bytes !== BigInt(asset.bytes)) counts.wrongSize++;
      else if (!verify || !asset.checksum) counts.unchecked++;
      else if ((await sha256(file.path)) !== asset.checksum.toLowerCase()) counts.wrongChecksum++;
    }
  }
  for (const asset of pending.values()) if (chargeable.has(asset.status)) counts.missing++;
  return {
    schoolId,
    recordedBytes: String(recordedBytes),
    diskBytes: String(diskBytes),
    untrackedBytes: String(extraBytes),
    retainedBytes: String(retainedBytes),
    ...counts,
  };
}

async function snapshot(client, schoolId) {
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  try {
    await client.query("SELECT set_config('app.current_school_id',$1,true)", [schoolId]);
    const school = await client.query("SELECT id FROM schools WHERE id=$1", [schoolId]);
    if (school.rowCount !== 1) throw new Error("School unavailable");
    const { rows: assets } = await client.query(
      `
      SELECT storage_key AS key, lifecycle_status::text AS status, size_bytes::text AS bytes, checksum_sha256 AS checksum
      FROM file_assets WHERE school_id=$1`,
      [schoolId],
    );
    const {
      rows: [usage],
    } = await client.query(
      `
      SELECT (SELECT used_value FROM usage_counters WHERE school_id=$1 AND resource_key='storageBytes') AS used,
        (SELECT reserved_value FROM usage_counters WHERE school_id=$1 AND resource_key='storageBytes') AS held,
        coalesce(sum(amount::numeric),0)::text AS reserved FROM usage_reservations
        WHERE school_id=$1 AND resource_key='storageBytes' AND status='RESERVED' AND expires_at>now()`,
      [schoolId],
    );
    return { assets, usage };
  } finally {
    await client.query("ROLLBACK");
  }
}

export async function auditSchool(client, root, id, verify) {
  const { assets, usage } = await snapshot(client, id);
  const result = await compareSchool(root, id, assets, verify);
  const counterMismatch =
    usage.used !== null && (usage.used !== result.recordedBytes || usage.held !== usage.reserved);
  const review = Boolean(
    counterMismatch ||
    result.invalidKeys ||
    result.missing ||
    result.wrongSize ||
    result.wrongChecksum ||
    result.untracked ||
    (verify && result.unchecked),
  );
  return {
    ...result,
    reservedBytes: usage.reserved,
    counterUsed: usage.used,
    counterReserved: usage.held,
    counterMismatch,
    review,
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      root: { type: "string" },
      school: { type: "string" },
      all: { type: "boolean" },
      verify: { type: "boolean" },
      "disk-only": { type: "boolean" },
    },
  });
  if (
    !values.root ||
    !isAbsolute(values.root) ||
    [values.school, values.all, values["disk-only"]].filter(Boolean).length !== 1 ||
    (values.school && !uuid.test(values.school))
  ) {
    console.error(
      "Use --root <absolute storage mount> with --school <uuid>, --all or --disk-only. Add --verify to check recorded checksums.",
    );
    process.exitCode = 1;
    return;
  }
  const root = resolve(values.root);
  if (!(await directory(root))) throw new Error("Missing storage root");
  const stats = await statfs(root, { bigint: true });
  if (stats.blocks <= 0n || stats.bsize <= 0n) throw new Error("Storage volume unavailable");
  const percent = Number(((stats.blocks - stats.bavail) * 100n) / stats.blocks);
  console.log(
    JSON.stringify({
      volumeBytes: String(stats.blocks * stats.bsize),
      availableBytes: String(stats.bavail * stats.bsize),
      percent,
    }),
  );
  if (percent >= 80) process.exitCode = 2;
  if (values["disk-only"]) return;
  const connectionString = process.env.STORAGE_AUDIT_DATABASE_URL;
  if (!connectionString) {
    console.error("Set STORAGE_AUDIT_DATABASE_URL to the matching read-only database.");
    process.exitCode = 1;
    return;
  }
  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 10000,
    statement_timeout: 60000,
  });
  await client.connect();
  try {
    let ids = [values.school];
    if (values.all) {
      // Fail instead of accepting an incomplete inventory under row security.
      await client.query("SET row_security = off");
      ids = (await client.query("SELECT id FROM schools ORDER BY id")).rows.map((row) => row.id);
      if (!ids.length) throw new Error("Empty school inventory");
      const known = new Set(ids);
      for (const area of ["private", "public"]) {
        const base = join(root, area),
          schools = join(base, "schools");
        if (!(await directory(base)) || !(await directory(schools))) continue;
        for (const entry of await readdir(schools, { withFileTypes: true })) {
          if (entry.isSymbolicLink()) throw new Error("Unsafe storage entry");
          if (entry.isDirectory() && !known.has(entry.name)) {
            console.log(JSON.stringify({ unmatchedSchoolDirectory: true, area }));
            process.exitCode = 2;
          }
        }
      }
    }
    for (const id of ids) {
      const report = await auditSchool(client, root, id, values.verify);
      console.log(JSON.stringify(report));
      if (report.review) process.exitCode = 2;
    }
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(
      "Storage audit incomplete. Check the selected mount, database access and filesystem permissions.",
      error.code ?? "",
    );
    process.exitCode = 1;
  });
}
