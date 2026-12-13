import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { __getPhase20Store, __resetPhase20Mocks } from "./db-mock";
import {
  assignEmployeeShift,
  createEmployeeWorkShift,
  ingestAttendanceDeviceEvent,
  listEmployeeAttendanceRegister,
  recordEmployeePunch,
  registerAttendanceDevice,
  revokeAttendanceDevice,
} from "@/server/attendance/attendance-employee.service";
import { issueQrAttendanceSession, verifyAndRecordQrScan } from "@/server/attendance/attendance-student.service";

const SCHOOL_ID = "00000000-0000-4000-8000-000000000010";
const BRANCH_ID = "00000000-0000-4000-8000-000000000101";
const EMP_ID = "00000000-0000-4000-8000-000000000701";
const EMP_2 = "00000000-0000-4000-8000-000000000702";
const origNodeEnv = process.env.NODE_ENV;

describe("Phase 20 Employee Shifts, Check-In/Out, Signed QR & Simulated Device Security", () => {
  beforeEach(() => {
    __resetPhase20Mocks();
    const store = __getPhase20Store();
    store.employees.push(
      {
        id: EMP_ID,
        schoolId: SCHOOL_ID,
        employeeCode: "SEC-001",
        displayName: "Ramesh Kumar (Security)",
        categoryKey: "SECURITY",
        isTeacher: false,
        currentBranchId: BRANCH_ID,
        status: "ACTIVE",
        joiningDate: new Date("2025-01-10T00:00:00.000Z"),
      },
      {
        id: EMP_2,
        schoolId: SCHOOL_ID,
        employeeCode: "TCH-002",
        displayName: "Ananya Iyer",
        categoryKey: "TEACHING",
        isTeacher: true,
        currentBranchId: BRANCH_ID,
        status: "ACTIVE",
        joiningDate: new Date("2025-01-10T00:00:00.000Z"),
      },
    );
  });

  afterEach(() => {
    (process.env as Record<string, string | undefined>).NODE_ENV = origNodeEnv;
  });

  it("handles overnight shift boundaries accurately, prevents duplicate sourceEventId punches, and never fabricates missing check-out", async () => {
    const nightShift = await createEmployeeWorkShift({
      branchId: BRANCH_ID,
      code: "SEC-NIGHT",
      name: "Security Night Shift",
      startTime: "20:00",
      endTime: "08:00",
      isOvernight: true,
      breakMinutes: 30,
      graceMinutes: 10,
      workingWeekdays: [1, 2, 3, 4, 5],
    });
    expect(nightShift.isOvernight).toBe(true);

    await assignEmployeeShift({
      branchId: BRANCH_ID,
      employeeId: EMP_ID,
      workShiftId: nightShift.id,
      assignmentKind: "PERMANENT",
      effectiveFrom: "2026-05-01",
    });

    // Reject overlapping PERMANENT assignment for same employee
    await expect(
      assignEmployeeShift({
        branchId: BRANCH_ID,
        employeeId: EMP_ID,
        workShiftId: nightShift.id,
        assignmentKind: "PERMANENT",
        effectiveFrom: "2026-05-03",
      }),
    ).rejects.toMatchObject({ code: "SHIFT_ASSIGNMENT_OVERLAP", status: 409 });

    // Punch CHECK_IN without CHECK_OUT -> status must be INCOMPLETE_CHECK_OUT with lastCheckOutAt: null (never fabricated!)
    const inRes = await recordEmployeePunch({
      branchId: BRANCH_ID,
      employeeId: EMP_ID,
      attendanceDate: "2026-05-04",
      eventType: "CHECK_IN",
      source: "MANUAL_HR",
      sourceEventId: "evt-in-001",
      deviceRecordedAt: "2026-05-04T20:02:00.000Z",
    });
    expect(inRes.summary?.status).toBe("INCOMPLETE_CHECK_OUT");
    expect(inRes.summary?.isIncompleteCheckout).toBe(true);
    expect(inRes.summary?.lastCheckOutAt).toBeNull();

    // Idempotent duplicate punch retry does NOT add duplicate event rows
    const retryIn = await recordEmployeePunch({
      branchId: BRANCH_ID,
      employeeId: EMP_ID,
      attendanceDate: "2026-05-04",
      eventType: "CHECK_IN",
      source: "MANUAL_HR",
      sourceEventId: "evt-in-001",
      deviceRecordedAt: "2026-05-04T20:02:00.000Z",
    });
    expect(retryIn.deduplicated).toBe(true);
    expect(__getPhase20Store().employeeAttendanceEvents).toHaveLength(1);

    // Check out next morning 07:58 -> full overnight span computed accurately across midnight!
    const outRes = await recordEmployeePunch({
      branchId: BRANCH_ID,
      employeeId: EMP_ID,
      attendanceDate: "2026-05-04",
      eventType: "CHECK_OUT",
      source: "MANUAL_HR",
      sourceEventId: "evt-out-001",
      deviceRecordedAt: "2026-05-05T07:58:00.000Z",
    });
    expect(outRes.summary?.status).toBe("PRESENT");
    expect(outRes.summary?.isIncompleteCheckout).toBe(false);
    expect(outRes.summary?.workedMinutes).toBe(716);

    const register = await listEmployeeAttendanceRegister({ branchId: BRANCH_ID, attendanceDate: "2026-05-04" });
    expect(register.rows.find((r) => r.employeeId === EMP_ID)?.workedMinutes).toBe(716);
  });

  it("issues short-lived signed QR sessions, rejects tampered/revoked tokens, and deduplicates scans", async () => {
    const issued = await issueQrAttendanceSession({
      branchId: BRANCH_ID,
      targetKind: "EMPLOYEE",
      ttlSeconds: 300,
    });
    expect(issued.token.split(".")).toHaveLength(2);

    const firstScan = await verifyAndRecordQrScan({ token: issued.token, entityId: EMP_2 });
    expect(firstScan.deduplicated).toBe(false);

    const secondScan = await verifyAndRecordQrScan({ token: issued.token, entityId: EMP_2 });
    expect(secondScan.deduplicated).toBe(true);

    // Tampered token rejected
    await expect(
      verifyAndRecordQrScan({ token: `${issued.token}tampered`, entityId: EMP_2 }),
    ).rejects.toMatchObject({ code: "QR_INVALID", status: 400 });

    // Revoked session rejected
    __getPhase20Store().qrAttendanceSessions[0]!.isRevoked = true;
    await expect(
      verifyAndRecordQrScan({ token: issued.token, entityId: EMP_ID }),
    ).rejects.toMatchObject({ code: "QR_REVOKED", status: 403 });
  });

  it("registers dev-only simulated attendance devices, blocks replay & revoked credentials, and blocks simulated adapters in production", async () => {
    const reg = await registerAttendanceDevice({
      branchId: BRANCH_ID,
      deviceCode: "SIM-GATE-1",
      name: "Dev Simulator Gate",
      isSimulated: true,
    });

    const ingest1 = await ingestAttendanceDeviceEvent({
      schoolId: SCHOOL_ID,
      deviceCode: "SIM-GATE-1",
      rawApiKey: reg.oneTimeApiKey,
      payload: {
        deviceCode: "SIM-GATE-1",
        sourceEventId: "sim-punch-100",
        employeeCode: "TCH-002",
        eventType: "CHECK_IN",
        deviceRecordedAt: "2026-05-05T08:05:00.000Z",
      },
    });
    expect(ingest1.deduplicated).toBe(false);
    expect(ingest1.isSimulated).toBe(true);

    // Replay with same sourceEventId is strictly deduplicated
    const replay = await ingestAttendanceDeviceEvent({
      schoolId: SCHOOL_ID,
      deviceCode: "SIM-GATE-1",
      rawApiKey: reg.oneTimeApiKey,
      payload: {
        deviceCode: "SIM-GATE-1",
        sourceEventId: "sim-punch-100",
        employeeCode: "TCH-002",
        eventType: "CHECK_IN",
        deviceRecordedAt: "2026-05-05T08:05:00.000Z",
      },
    });
    expect(replay.deduplicated).toBe(true);

    // Revoked device key immediately returns DEVICE_REVOKED
    await revokeAttendanceDevice(reg.device.id);
    await expect(
      ingestAttendanceDeviceEvent({
        schoolId: SCHOOL_ID,
        deviceCode: "SIM-GATE-1",
        rawApiKey: reg.oneTimeApiKey,
        payload: {
          deviceCode: "SIM-GATE-1",
          sourceEventId: "sim-punch-101",
          employeeCode: "TCH-002",
          eventType: "CHECK_OUT",
          deviceRecordedAt: "2026-05-05T14:30:00.000Z",
        },
      }),
    ).rejects.toMatchObject({ code: "DEVICE_REVOKED", status: 403 });

    // Simulated devices strictly disabled when NODE_ENV === "production"
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    await expect(
      registerAttendanceDevice({
        branchId: BRANCH_ID,
        deviceCode: "SIM-GATE-PROD",
        name: "Should Fail In Prod",
        isSimulated: true,
      }),
    ).rejects.toMatchObject({ code: "SIMULATED_DEVICE_PRODUCTION_BLOCKED", status: 403 });
  });
});
