import { createHash, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { assertSafeUuid, getWhiteLabelStorageRoots, resolveUnderRoot } from "../storage/paths";

export interface ProvisionedSigningReference {
  provider: "LOCAL_VPS" | "HSM_REFERENCE";
  encryptedSecretKeyRef: string;
  certificateFingerprint: string;
  ownershipDocumented: true;
  keystoreFilePath: string;
  keyAlias: string;
}

export function formatSha256Fingerprint(hex64: string): string {
  const clean = hex64.replace(/[^a-fA-F0-9]/g, "").toUpperCase();
  if (clean.length !== 64) {
    throw new Error("SHA-256 fingerprint must contain exactly 64 hex characters.");
  }
  return clean.match(/.{2}/g)!.join(":");
}

export function generateProvisionedSigningReference(input: {
  schoolId: string;
  applicationId: string;
  androidPackage: string;
  provider?: "LOCAL_VPS" | "HSM_REFERENCE";
  revision?: number;
}): ProvisionedSigningReference {
  const safeSchool = assertSafeUuid(input.schoolId, "schoolId");
  const safeApp = assertSafeUuid(input.applicationId, "applicationId");
  const provider = input.provider ?? "LOCAL_VPS";
  const revision = Math.max(1, input.revision ?? 1);
  const keyAlias = `arclivo_${safeSchool.slice(0, 8)}_r${revision}`;
  const keystoreRel = `${safeSchool}/${safeApp}/release-r${revision}.keystore.enc`;
  const keystoreFilePath = resolveUnderRoot(
    getWhiteLabelStorageRoots().signingRoot,
    safeSchool,
    safeApp,
    `release-r${revision}.keystore.enc`,
  );
  const digest = createHash("sha256")
    .update(`arclivo-signing-identity:${safeSchool}:${safeApp}:${input.androidPackage}:r${revision}`)
    .digest("hex");

  return {
    provider,
    encryptedSecretKeyRef:
      provider === "HSM_REFERENCE"
        ? `hsm://arclivo-signing/${keystoreRel}`
        : `vps-keystore://${keystoreRel}`,
    certificateFingerprint: formatSha256Fingerprint(digest),
    ownershipDocumented: true,
    keystoreFilePath,
    keyAlias,
  };
}

export function buildKeytoolGenArgs(input: {
  keystorePath: string;
  alias: string;
  storePass: string;
  keyPass: string;
  schoolName: string;
  androidPackage: string;
}): string[] {
  const safeCn = input.schoolName.replace(/[^a-zA-Z0-9 ._-]/g, " ").trim().slice(0, 80) || "Arclivo School";
  return [
    "-genkeypair",
    "-v",
    "-storetype",
    "PKCS12",
    "-keystore",
    path.resolve(input.keystorePath),
    "-alias",
    input.alias.replace(/[^a-zA-Z0-9_-]/g, "_"),
    "-keyalg",
    "RSA",
    "-keysize",
    "4096",
    "-validity",
    "9125",
    "-storepass",
    input.storePass,
    "-keypass",
    input.keyPass,
    "-dname",
    `CN=${safeCn}, OU=${input.androidPackage}, O=Arclivo School Cloud, C=IN`,
  ];
}

export function buildApksignerVerifyArgs(apkPath: string): string[] {
  return ["verify", "--print-certs", "--verbose", path.resolve(apkPath)];
}

export function verifySigningCertificateMatch(
  expectedFingerprint: string,
  actualFingerprint: string,
): boolean {
  const left = Buffer.from(expectedFingerprint.trim().toUpperCase(), "utf8");
  const right = Buffer.from(actualFingerprint.trim().toUpperCase(), "utf8");
  if (left.length !== right.length || left.length === 0) return false;
  return timingSafeEqual(left, right);
}
