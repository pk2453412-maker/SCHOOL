import { createHash } from "node:crypto";
import { open, realpath } from "node:fs/promises";
import path from "node:path";

export interface ApkIntegrityRecord {
  schoolId: string;
  relativePath: string;
  fileSizeBytes: bigint;
  sha256: string;
}

export async function openVerifiedApk(apk: ApkIntegrityRecord) {
  const location = /^app-artifacts\/([a-f0-9-]{36})\/android\/([a-f0-9-]{36})\/school-app\.apk$/i.exec(apk.relativePath);
  if (!location || location[1] !== apk.schoolId) throw new Error("Invalid artifact path.");
  const root = await realpath(path.resolve(process.env.MOBILE_ARTIFACT_ROOT ?? "../../storage/app-artifacts"));
  const expected = path.join(root, location[1], "android", location[2]!, "school-app.apk");
  const physicalPath = await realpath(expected);
  if (path.relative(expected, physicalPath)) throw new Error("Unexpected artifact location.");
  const handle = await open(physicalPath, "r");
  try {
    const info = await handle.stat();
    const configuredMax = Number(process.env.MOBILE_ARTIFACT_MAX_BYTES ?? 268_435_456);
    if (!Number.isSafeInteger(configuredMax) || configuredMax < 1 || !info.isFile() || info.size === 0 ||
        info.size > configuredMax || BigInt(info.size) !== apk.fileSizeBytes) throw new Error("Artifact size outside approval limits.");
    const hash = createHash("sha256");
    for await (const chunk of handle.createReadStream({ start: 0, autoClose: false })) hash.update(chunk);
    if (hash.digest("hex") !== apk.sha256) throw new Error("Artifact checksum mismatch.");
    return { handle, size: info.size };
  } catch (error) {
    await handle.close();
    throw error;
  }
}

export async function checkApkIntegrity(artifact: ApkIntegrityRecord): Promise<boolean> {
  const checked = await openVerifiedApk(artifact).catch(() => null);
  if (!checked) return false;
  await checked.handle.close();
  return true;
}
