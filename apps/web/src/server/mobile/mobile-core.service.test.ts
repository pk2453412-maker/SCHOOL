import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

vi.mock("@/server/authorization-context", () => ({
  getVerifiedSchoolActorWithSession: vi.fn(),
  getVerifiedPlatformActor: vi.fn(),
}));

vi.mock("@arclivo/database/client", () => ({
  getPrismaClient: vi.fn(() => ({
    mobileAppVersionPolicy: { findUnique: vi.fn().mockResolvedValue(null) },
  })),
}));

vi.mock("@arclivo/database/audit", () => ({
  writeAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/server/attendance/attendance-student.service", () => ({
  markStudentDailyAttendanceBatch: vi.fn().mockResolvedValue({ ok: true }),
}));

vi.mock("@/server/lms/lms-assignments-quizzes.service", () => ({
  submitStudentAssignment: vi.fn().mockResolvedValue({ revisionNumber: 2 }),
}));

vi.mock("@/server/workspace/self-service.service", () => ({
  getSelfServiceHome: vi.fn().mockResolvedValue({ availableWorkspaces: [], identities: { children: [] } }),
}));

vi.mock("@/server/workspace/workspace.service", () => ({
  resolveSchoolWorkspaceContext: vi.fn().mockResolvedValue({ status: "READY", context: { permissions: [] } }),
}));

vi.mock("@arclivo/database/tenant", () => ({
  withTenantTransaction: vi.fn(async (_db: unknown, _scope: unknown, fn: (tx: unknown) => Promise<unknown>) =>
    fn({
      mobileSecurityEvent: { create: vi.fn().mockResolvedValue({}) },
      mobileSchoolPolicy: { findUnique: vi.fn().mockResolvedValue(null) },
    }),
  ),
}));

import { getVerifiedSchoolActorWithSession } from "@/server/authorization-context";
import {
  getPublicMobileConfig,
  registerMobileDeviceContext,
  MobileServiceError,
  verifyMobileScannedCode,
} from "./mobile-core.service";

describe("mobile backend service security & configuration boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("confirms the login device without a tenant write to auth_devices", async () => {
    const deviceKeyId = "teacher-device-regression";
    const session = { deviceId: "device-1", deviceKeyId, deviceType: "ANDROID" };
    const verified = {
      actor: { schoolId: "school-1", membershipId: "member-1", userId: "teacher-1" },
      session, rawSessionToken: null, authMode: "BEARER",
    } as NonNullable<Awaited<ReturnType<typeof getVerifiedSchoolActorWithSession>>>;
    vi.mocked(getVerifiedSchoolActorWithSession).mockResolvedValue(verified);
    const input = { deviceKeyId, platform: "ANDROID" };
    await expect(registerMobileDeviceContext(input)).resolves.toMatchObject({
      deviceId: "device-1", ...input,
    });
    for (const other of [{ deviceKeyId: "different-device-key" }, { platform: "IOS" }]) {
      await expect(registerMobileDeviceContext({ ...input, ...other })).rejects.toMatchObject({
        status: 403, code: "DEVICE_MISMATCH",
      });
    }
  });

  it("returns safe public mobile configuration without exposing secrets", async () => {
    const config = await getPublicMobileConfig({ platform: "ANDROID", channel: "production" });
    expect(config.supportedApiVersion).toBe("1.0");
    expect(config.supportedLocales).toEqual(["en", "hi"]);
    expect(config.maintenance).toEqual({
      enabled: false,
      message: null,
      affectedServices: [],
    });
    expect(JSON.stringify(config)).not.toMatch(/JWT|DATABASE_URL|SECRET|SMTP|RAZORPAY/i);
  });

  it("rejects untrusted external URLs or scripts in QR verification while requiring authenticated actor", async () => {
    vi.mocked(getVerifiedSchoolActorWithSession).mockResolvedValueOnce(null);
    await expect(verifyMobileScannedCode({ rawContent: "LIB-1001" })).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHENTICATED",
    });

    vi.mocked(getVerifiedSchoolActorWithSession).mockResolvedValueOnce({
      actor: {
        userId: "user-1",
        schoolId: "11111111-1111-4111-8111-111111111111",
        membershipId: "mem-1",
        branchId: null,
        roleNames: ["LIBRARIAN"],
        permissions: ["library.view"],
        locale: "en",
        timezone: "Asia/Kolkata",
      } as never,
      session: {
        sessionId: "sess-1",
        deviceId: "dev-1",
        deviceKeyId: "devkey-1",
        expiresAt: new Date(Date.now() + 60_000),
      } as never,
      rawSessionToken: null,
      authMode: "BEARER",
    });

    await expect(
      verifyMobileScannedCode({ rawContent: "https://evil.example/steal" }),
    ).rejects.toBeInstanceOf(MobileServiceError);
  });
});
