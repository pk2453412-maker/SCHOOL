import { describe, expect, it } from "vitest";
import { getServerEnv } from "../../packages/config/src/server-env";
import { assertUploadSize, resolveSafeStoragePath, sanitizeFilename } from "../../packages/storage/src/index";
import { compareSemverVersions } from "../../packages/api-client/src/index";
import { getExaminationQrSigningSecret } from "../../apps/web/src/server/examinations/examinations-auth";

describe("Phase 30 Security Release Gates", () => {
  it("blocks path traversal and absolute segments in storage paths", () => {
    const root = "/tmp/arclivo-test-root";
    expect(() => resolveSafeStoragePath(root, "..", "etc", "passwd")).toThrow();
    expect(() => resolveSafeStoragePath(root, "/abs/path")).toThrow();
    expect(sanitizeFilename("../../../secret<script>.pdf")).toBe("secret_script_.pdf");
    expect(() => assertUploadSize(100 * 1024 * 1024, 20)).toThrow();
  });

  it("rejects hardcoded finance export signing secret default and fails closed on missing production QR key", () => {
    const parsed = getServerEnv({ NODE_ENV: "production" });
    expect(parsed.FINANCE_EXPORT_SIGNING_SECRET).toBeUndefined();
    expect(parsed.BILLING_GATEWAY_ENABLED).toBe("false");
    expect(parsed.FINANCE_GATEWAY_ENABLED).toBe("false");
    expect(parsed.COMMUNICATION_LIVE_DELIVERY_ENABLED).toBe("false");

    const prevNodeEnv = process.env.NODE_ENV;
    const prevQr = process.env.EXAM_QR_SIGNING_SECRET;
    const prevAuth = process.env.AUTH_SESSION_SECRET;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.EXAM_QR_SIGNING_SECRET;
      delete process.env.AUTH_SESSION_SECRET;
      expect(() => getExaminationQrSigningSecret()).toThrow(/must be configured/i);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      if (prevQr !== undefined) process.env.EXAM_QR_SIGNING_SECRET = prevQr;
      if (prevAuth !== undefined) process.env.AUTH_SESSION_SECRET = prevAuth;
    }
  });

  it("evaluates mobile minimum supported SemVer policy deterministically", () => {
    expect(compareSemverVersions("1.0.0", "1.0.1")).toBe(-1);
    expect(compareSemverVersions("1.2.0", "1.2.0")).toBe(0);
    expect(compareSemverVersions("2.0.0", "1.9.9")).toBe(1);
  });
});
