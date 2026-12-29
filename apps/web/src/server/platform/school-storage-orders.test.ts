// @vitest-environment node
import { randomUUID } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";
import { orderSchoolStorage } from "@/server/school/school-billing.service";
import { savePlatformBillingAddOn } from "@/server/platform/platform-billing.service";

const mock = vi.hoisted(() => ({
  schoolAccess: vi.fn(),
  adminAccess: vi.fn(),
  execute: vi.fn(),
  audit: vi.fn(),
}));
vi.mock("@arclivo/database/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@arclivo/database/client")>()),
  getPrismaClient: () => ({}),
}));
vi.mock("@arclivo/database/tenant", () => {
  const run = (_client: unknown, _context: unknown, fn: (tx: unknown) => unknown) =>
    fn({ $executeRaw: mock.execute });
  return { withTenantTransaction: run, withPlatformTransaction: run };
});
vi.mock("@arclivo/permissions/server", () => ({
  authorizeSchoolPermissionInTransaction: mock.schoolAccess,
  authorizePlatformPermissionInTransaction: mock.adminAccess,
}));
vi.mock("@arclivo/database/audit", () => ({ writePlatformAuditEvent: mock.audit }));

const admin = { userId: randomUUID(), platformMembershipId: randomUUID() } as Parameters<
  typeof savePlatformBillingAddOn
>[0];
const actor = {
  userId: randomUUID(),
  schoolId: randomUUID(),
  membershipId: randomUUID(),
} as Parameters<typeof orderSchoolStorage>[0];
const pack = {
  operation: "create",
  code: "EXTRA",
  name: "More space",
  cycle: "MONTHLY",
  priceMinor: "500",
  currency: "INR",
};
beforeEach(() => {
  vi.clearAllMocks();
  mock.execute.mockResolvedValue(1);
  mock.adminAccess.mockResolvedValue({ allowed: true, scope: "PLATFORM" });
  mock.schoolAccess.mockResolvedValue({ allowed: true });
});

it("reserves catalog publishing for authorized admins and keeps ordinary add-ons separate", async () => {
  mock.adminAccess.mockResolvedValueOnce({ allowed: false });
  await expect(
    savePlatformBillingAddOn(admin, { ...pack, storageGiB: "10" }),
  ).rejects.toMatchObject({ status: 403 });
  expect(mock.execute).not.toHaveBeenCalled();
  await savePlatformBillingAddOn(admin, { ...pack, storageGiB: "10" });
  await savePlatformBillingAddOn(admin, { ...pack, code: "OTHER", storageGiB: "" });
  expect(mock.execute.mock.calls.map((args) => args.at(-1))).toEqual([10, null]);
  expect(mock.audit).toHaveBeenCalledTimes(2);
});

it("rejects invalid pack sizes without writing the catalog", async () => {
  for (const storageGiB of [true, 0, -1, "1.25", 1000001]) {
    await expect(async () =>
      savePlatformBillingAddOn(admin, { ...pack, storageGiB }),
    ).rejects.toMatchObject({
      status: 400,
    });
  }
  expect(mock.execute).not.toHaveBeenCalled();
});

it("checks both school permissions and refuses a client-selected school", async () => {
  const order = {
    code: "EXTRA",
    subscriptionId: randomUUID(),
    currency: "INR",
    quantity: 2,
    expectedTotalMinor: "1000",
    requestId: randomUUID(),
    confirm: true,
  };
  mock.schoolAccess
    .mockResolvedValueOnce({ allowed: true })
    .mockResolvedValueOnce({ allowed: false });
  await expect(orderSchoolStorage(actor, order)).rejects.toMatchObject({ status: 403 });
  expect(mock.schoolAccess.mock.calls.map((args) => args[1].permission)).toEqual([
    "school.billing.view",
    "school.billing.pay",
  ]);
  await expect(
    orderSchoolStorage(actor, { ...order, schoolId: randomUUID() }),
  ).rejects.toMatchObject({ status: 400 });
  expect(mock.execute).not.toHaveBeenCalled();
});
