import { afterEach, expect, it, vi } from "vitest";
import { getAuthorizedDashboardPayload } from "@/server/dashboard/dashboard.service";
import type { ResolvedSchoolWorkspaceReady } from "@/server/workspace/workspace.service";

const { query, policy } = vi.hoisted(() => ({ query: vi.fn(), policy: vi.fn() }));
vi.mock("../../packages/database/src/client", () => ({ getPrismaClient: () => ({}) }));
vi.mock("../../packages/database/src/tenant", () => ({
  withTenantTransaction: (_client: unknown, _scope: unknown, run: (tx: unknown) => unknown) =>
    run({ $queryRaw: query }),
}));
vi.mock("@/server/attendance/attendance-auth", () => ({ resolveEffectiveAttendancePolicyInTx: policy }));
vi.mock("@/server/workspace/workspace.service", () => ({}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

it("uses the school day, branch and session policy in the shared website/PWA widget", async () => {
  vi.stubEnv("REDIS_URL", "");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-31T20:00:00Z"));
  const workspace = {
    status: "READY",
    context: {
      schoolId: "s", schoolStatus: "ACTIVE", roleKeys: ["PRINCIPAL"],
      permissions: ["school.dashboard.view", "attendance.view"], schoolWidePermissions: [],
      enabledFeatures: ["attendance"], timezone: "Asia/Kolkata",
      branchScopeMode: "SINGLE_BRANCH", branchId: "north", authorizedBranchIds: ["north"],
      academicSessionId: "term",
    },
  } as unknown as ResolvedSchoolWorkspaceReady;
  query.mockResolvedValueOnce([{
    preset_key: "PRINCIPAL",
    layout_config: { widgets: [{ widgetKey: "attendance.student_today", visible: true }] },
  }]).mockResolvedValueOnce([
    { status: "PRESENT", cnt: 1n }, { status: "HALF_DAY", cnt: 1n }, { status: "NOT_MARKED", cnt: 1n },
  ]);
  policy.mockResolvedValue({ halfDayWeightHundredths: 25 });
  const dashboard = await getAuthorizedDashboardPayload({ workspace });
  expect(policy).toHaveBeenCalledWith(expect.anything(), "s", {
    audience: "STUDENT", branchId: "north", academicSessionId: "term", onDate: "2027-01-01",
  });
  expect(query.mock.calls[1]).toContain("2027-01-01");
  expect(dashboard.widgets.find((w) => w.widgetKey === "attendance.student_today")?.metric)
    .toMatchObject({ status: "AVAILABLE", value: 62.5, displayValue: "62.5%", subtitle: expect.stringContaining("1 unmarked") });
});
