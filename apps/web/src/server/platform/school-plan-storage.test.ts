// @vitest-environment node
import { expect, it, vi } from "vitest";
import { saveSchoolPlan } from "./school-plan.service";

const fixture = vi.hoisted(() => ({
  permission: vi.fn(),
  raw: vi.fn(),
}));
vi.mock("./company-access", () => ({ hasCompanyPermission: fixture.permission }));
vi.mock("./school-control.service", () => ({
  lockSchool: async () => ({}),
  schoolControl: (
    _actor: unknown,
    id: string,
    _permission: string,
    work: (tx: unknown, id: string, membership: string) => unknown,
  ) =>
    work(
      {
        schoolSubscription: { findFirst: vi.fn().mockResolvedValue(null) },
        $executeRaw: vi.fn(),
        $queryRaw: fixture.raw,
      },
      id,
      "membership",
    ),
}));
vi.mock("./platform-reporting.service", () => ({ PlatformReportingError: class extends Error {} }));
vi.mock("../dashboard/dashboard.service", () => ({ invalidateDashboardCacheForSchool: vi.fn() }));
vi.mock("./school-plan-roles", () => ({}));
vi.mock("./school-module-control.service", () => ({}));
vi.mock("./school-plan-billing", async () => ({ pricingChange: (await import("zod")).z.never() }));

const id = "cf94ab69-d68d-43af-befa-dbc2246d96f9";
const input = {
  schoolId: id,
  version: 1,
  reason: "Temporary capacity",
  confirm: true,
  selection: { roles: ["SCHOOL_OWNER"], features: [], duties: [] },
  storage: { baseGiB: 10, bonusGiB: 5, bonusUntil: "2001-01-01" },
};

it("rejects storage edits before reading usage when subscription management is absent", async () => {
  fixture.permission.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  await expect(saveSchoolPlan({} as never, id, input)).rejects.toThrow(/management access/);
  expect(fixture.raw).not.toHaveBeenCalled();
});

it("rejects a new bonus whose end date has passed", async () => {
  fixture.permission.mockResolvedValue(true);
  fixture.raw.mockResolvedValue([{ matches: true, reserved: "0" }]);
  await expect(saveSchoolPlan({} as never, id, input)).rejects.toThrow(/future bonus end date/);
});
