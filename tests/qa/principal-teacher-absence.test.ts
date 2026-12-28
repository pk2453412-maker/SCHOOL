import { expect, it, vi } from "vitest";
import { listAbsentTeachersForDay } from "../../apps/web/src/server/attendance/attendance-employee.service";

const findMany = vi.hoisted(() => vi.fn());
vi.mock("@/server/attendance/attendance-auth", () => ({
  runAttendanceTransaction: (permission: string, run: (tx: unknown, scope: unknown) => unknown) => {
    expect(permission).toBe("attendance.view");
    return run({ employeeDailyAttendance: { findMany } }, { schoolId: "school" });
  },
  getAllowedAttendanceBranchFilterList: () => ["north"],
}));
vi.mock("../../packages/database/src/client", () => ({}));
vi.mock("../../packages/database/src/tenant", () => ({}));

it("reads every absent teacher including both leave types beyond the first 50 employees", async () => {
  const statuses = ["ABSENT", "PAID_LEAVE", "UNPAID_LEAVE"];
  const rows = Array.from({ length: 63 }, (_, i) => ({
    employeeId: String(i), employee: { displayName: "Teacher " + i }, status: statuses[i % 3],
  }));
  findMany.mockResolvedValueOnce(rows);
  const result = await listAbsentTeachersForDay({ attendanceDate: "2026-07-15", branchId: "north" });
  const query = findMany.mock.calls[0]![0];
  expect(query).not.toHaveProperty("take");
  expect(query).not.toHaveProperty("skip");
  expect(query.where).toMatchObject({
    schoolId: "school", branchId: { in: ["north"] },
    attendanceDate: new Date("2026-07-15T00:00:00Z"),
    status: { in: statuses },
    employee: { is: { schoolId: "school", isTeacher: true, currentBranchId: { in: ["north"] } } },
  });
  expect(result).toHaveLength(63);
  expect(result[61]?.status).toBe("PAID_LEAVE");
  expect(result[62]?.status).toBe("UNPAID_LEAVE");
});
