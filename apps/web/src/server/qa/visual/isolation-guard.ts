import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export interface QaIsolationAttestation {
  schemaVersion: 1;
  status: "PASS";
  verifiedAt: string;
  baseOrigin: string;
  databaseUrlSha256: string;
  databaseName: string;
  runtimeRole: string;
  roleIsSuperuser: false;
  roleBypassesRls: false;
  roleInheritsPrivilegedMembership: false;
  storageRoot: string;
  redisDbIndex: number;
}

function isLoopback(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

export async function requireFreshQaIsolationAttestation(input: {
  attestationPath: string;
  baseUrl: string;
  databaseUrl: string | undefined;
  now?: number;
}): Promise<QaIsolationAttestation> {
  if (!input.databaseUrl)
    throw new Error("DATABASE_URL is not explicitly set in the visual test process.");
  const appUrl = new URL(input.baseUrl);
  if (!isLoopback(appUrl.hostname))
    throw new Error("Visual browser scenarios may only target a loopback QA application.");

  const attestation = JSON.parse(
    await fs.readFile(input.attestationPath, "utf8"),
  ) as QaIsolationAttestation;
  const verifiedAt = Date.parse(attestation.verifiedAt);
  const ageMs = (input.now ?? Date.now()) - verifiedAt;
  if (
    attestation.schemaVersion !== 1 ||
    attestation.status !== "PASS" ||
    !Number.isFinite(verifiedAt) ||
    ageMs < -60_000 ||
    ageMs > 10 * 60_000
  ) {
    throw new Error("QA isolation attestation is absent, invalid, or older than ten minutes.");
  }
  if (attestation.baseOrigin !== appUrl.origin)
    throw new Error("QA attestation is for a different application origin.");
  const databaseUrlSha256 = createHash("sha256").update(input.databaseUrl).digest("hex");
  if (attestation.databaseUrlSha256 !== databaseUrlSha256)
    throw new Error("QA attestation does not match this process database configuration.");
  if (
    attestation.roleIsSuperuser ||
    attestation.roleBypassesRls ||
    attestation.roleInheritsPrivilegedMembership
  ) {
    throw new Error("QA runtime database role is privileged; visual execution is blocked.");
  }
  const storageRoot = path.resolve(attestation.storageRoot);
  if (!storageRoot.toLowerCase().includes(`${path.sep}storage${path.sep}qa`.toLowerCase())) {
    throw new Error("QA storage is not rooted in the isolated storage/qa directory.");
  }
  if (
    !Number.isInteger(attestation.redisDbIndex) ||
    attestation.redisDbIndex < 1 ||
    attestation.redisDbIndex > 15
  ) {
    throw new Error("QA Redis database is not isolated from the default database.");
  }
  return attestation;
}
