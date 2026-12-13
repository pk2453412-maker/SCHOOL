import crypto from "node:crypto";

export function buildAnalyticsPermissionScopeHash(input: {
  permissions: ReadonlySet<string>;
  branchScope: string;
}): string {
  const sorted = [...input.permissions].sort().join(",");
  return crypto
    .createHash("sha256")
    .update(`${input.branchScope}|${sorted}`)
    .digest("hex")
    .slice(0, 32);
}
