import { beforeEach, describe, expect, it } from "vitest";
import { parseAndValidateDeepLink } from "@/security/deep-link";
import { sanitizeScannedCodeInput } from "@/security/qr-validator";
import {
  purgeAllSafeOfflineCache,
  readSafeOfflineCache,
  writeSafeOfflineCache,
} from "@/offline/safe-cache";
import { validateThemeAccentHex } from "@/theme/ThemeProvider";
import { buildSanitizedDiagnosticBody, sanitizeDiagnosticPayload } from "@/utils/diagnostics";
import { useOfflineQueueStore } from "@/stores/offline.store";

describe("mobile security boundaries, deep links, QR sanitization, and offline isolation", () => {
  beforeEach(async () => {
    await purgeAllSafeOfflineCache();
    useOfflineQueueStore.getState().purgeAllOperations();
  });

  it("blocks dangerous deep links, untrusted origins, and sensitive URL query params", () => {
    expect(
      parseAndValidateDeepLink("https://evil.invalid/assignments/hw-1").accepted,
    ).toBe(false);
    expect(parseAndValidateDeepLink("javascript:alert(1)").accepted).toBe(false);
    expect(
      parseAndValidateDeepLink(
        "https://portal.school.arclivolabs.com/results?access_token=secret123",
      ).accepted,
    ).toBe(false);

    const validAssign = parseAndValidateDeepLink(
      "https://portal.school.arclivolabs.com/assignments/hw_2026_math",
    );
    expect(validAssign).toEqual({
      accepted: true,
      targetPath: "/(student)/homework/hw_2026_math",
    });

    const validInvite = parseAndValidateDeepLink(
      "https://portal.school.arclivolabs.com/invite?code=INVITE123456",
    );
    expect(validInvite.accepted).toBe(true);
    expect(validInvite.inviteToken).toBe("INVITE123456");
  });

  it("blocks external URLs and script schemes in scanned QR/barcodes", () => {
    expect(sanitizeScannedCodeInput("https://phishing.test/login").valid).toBe(false);
    expect(sanitizeScannedCodeInput("javascript:fetch('/')").valid).toBe(false);
    expect(sanitizeScannedCodeInput("<script>alert(1)</script>").valid).toBe(false);
    expect(sanitizeScannedCodeInput("LIB-10042").valid).toBe(true);
    expect(sanitizeScannedCodeInput("VISITOR:PASS-2026-09").valid).toBe(true);
  });

  it("blocks persisting sensitive data categories in offline storage and isolates caches across users/schools", async () => {
    for (const forbidden of [
      "auth_token",
      "refresh_token",
      "salary",
      "payslip",
      "fee_ledger",
      "medical",
      "guardian_restricted",
      "quiz_answers",
      "admin_report",
    ]) {
      await expect(
        writeSafeOfflineCache({
          category: forbidden,
          schoolId: "s1",
          userId: "u1",
          data: { secret: "x" },
        }),
      ).rejects.toThrow(/blocks offline persistence/);
    }

    await writeSafeOfflineCache({
      category: "timetable_non_sensitive",
      schoolId: "s1",
      userId: "u1",
      data: { slots: [{ subjectName: "Math" }] },
    });

    const user1Hit = await readSafeOfflineCache({
      category: "timetable_non_sensitive",
      schoolId: "s1",
      userId: "u1",
    });
    expect(user1Hit).not.toBeNull();

    // User 2 or School 2 cannot read User 1's cached timetable
    const crossUserMiss = await readSafeOfflineCache({
      category: "timetable_non_sensitive",
      schoolId: "s1",
      userId: "u2",
    });
    expect(crossUserMiss).toBeNull();
  });

  it("purges previous user's offline drafts on shared device login", () => {
    const store = useOfflineQueueStore.getState();
    store.upsertDraftOperation({
      userId: "user-A",
      schoolId: "school-1",
      operationType: "HOMEWORK_DRAFT",
      resourceId: "00000000-0000-4000-8000-000000000001",
      expectedVersion: 1,
      readyToSync: true,
      payload: { responseText: "Student A answer" },
    });

    expect(useOfflineQueueStore.getState().operations).toHaveLength(1);
    store.purgeAllOtherUsersOperations("user-B");
    expect(useOfflineQueueStore.getState().operations).toHaveLength(0);
  });

  it("redacts tokens, emails, and confidential params from mobile crash diagnostics", () => {
    const sanitized = sanitizeDiagnosticPayload(
      "Bearer eyJhbGci.12345 failed for Priya.sharma@school.edu salary=95000",
    );
    expect(sanitized).not.toContain("eyJhbGci");
    expect(sanitized).not.toContain("Priya.sharma@school.edu");
    expect(sanitized).not.toContain("95000");

    const built = buildSanitizedDiagnosticBody({
      report: {
        level: "ERROR",
        category: "sync error!",
        message: "Failed with token=abc12345",
      },
      appVersion: "1.0.0",
      platform: "ANDROID",
      osVersion: "15",
    });
    expect(built.category).toBe("sync_error_");
    expect(built.message).toContain("token=[REDACTED]");
  });

  it("strictly validates school hex theme tokens", () => {
    expect(validateThemeAccentHex("#4F46E5")).toBe("#4F46E5");
    expect(validateThemeAccentHex("red; background:url(x)")).toBeNull();
    expect(validateThemeAccentHex("#GGGGGG")).toBeNull();
  });
});
