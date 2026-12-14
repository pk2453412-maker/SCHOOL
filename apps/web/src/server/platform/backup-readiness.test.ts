import { describe, expect, it } from "vitest";
import { evaluateBackupFreshness } from "./backup-readiness";

const nowMs = Date.parse("2026-12-13T12:00:00Z");
const recentManifest = JSON.stringify({
  timestamp: "20261213T110000Z",
  retentionDays: 7,
  verified: true,
});

function evaluate(overrides: Partial<Parameters<typeof evaluateBackupFreshness>[0]> = {}) {
  return evaluateBackupFreshness({
    manifestText: recentManifest,
    databaseBackupExists: true,
    storageBackupExists: true,
    nowMs,
    ...overrides,
  });
}

describe("platform backup readiness", () => {
  it("passes only a recent restore-verified backup with both encrypted archives", () => {
    expect(evaluate().status).toBe("PASS");
  });

  it("does not call a recent but unverified backup healthy", () => {
    const report = evaluate({
      manifestText: JSON.stringify({
        timestamp: "20261213T110000Z",
        retentionDays: 7,
        verified: false,
      }),
    });
    expect(report.status).toBe("ATTENTION");
    expect(report.summary).toContain("not passed isolated restore verification");
  });

  it("rejects missing archives, stale backups, and invalid timestamps", () => {
    expect(evaluate({ storageBackupExists: false }).status).toBe("ATTENTION");
    expect(
      evaluate({ manifestText: JSON.stringify({ timestamp: "20261211T000000Z", verified: true }) })
        .status,
    ).toBe("ATTENTION");
    expect(
      evaluate({ manifestText: JSON.stringify({ timestamp: "yesterday", verified: true }) }).status,
    ).toBe("ATTENTION");
  });
});
