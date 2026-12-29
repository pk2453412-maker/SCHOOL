// @vitest-environment node
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { storageSalesEnabled } from "../school/storage-rollout";
import { summarizeStorage, volumeCapacity } from "./storage-monitor";

const now = new Date("2026-03-01T00:00:00Z");
const school = {
  schoolId: randomUUID(),
  schoolName: "School A",
  planCode: "PRO",
  id: randomUUID(),
  currency: "INR",
  status: "ACTIVE",
  history: true,
  currentPeriodStart: new Date("2026-02-01"),
  currentPeriodEnd: new Date("2026-04-01"),
  graceEndsAt: null,
  trialEndsAt: null,
  configured: true,
  base: "100",
  terms: null,
  categories: [{ category: "DOC", bytes: "70", count: 2 }],
  reserved: "10",
  counter_used: "70",
  counter_reserved: "10",
};

it("includes holds, schools without files and differences in the advisory counter", () => {
  const totals = summarizeStorage(
    [school, { ...school, schoolId: randomUUID(), categories: null, reserved: null }],
    new Map(),
    now,
  );
  expect(totals.schools).toBe(2);
  expect(totals.byPlan[0]).toMatchObject({ allowanceBytes: "200", usedBytes: "70" });
  expect(totals.nearLimit).toHaveLength(1);
  expect(totals.nearLimit[0]).toMatchObject({ allocatedBytes: "80", utilizationPercent: 80 });
  expect(totals.mismatchCount).toBe(1);
});

it("applies the same school base, bonus, paid capacity and subscription dates as uploads", () => {
  const terms = { baseGiB: 1, bonusGiB: 2, bonusUntil: "2026-03-01" };
  const paid = new Map([[school.schoolId, 3]]);
  const report = (date: Date) => summarizeStorage([{ ...school, terms }], paid, date);
  expect(report(now).byPlan[0]?.allowanceBytes).toBe(String(6 * 1024 ** 3));
  expect(report(new Date("2026-03-02")).byPlan[0]?.allowanceBytes).toBe(String(4 * 1024 ** 3));
  expect(report(school.currentPeriodEnd).nearLimit[0]?.allowanceBytes).toBe("0");
});

it("distinguishes an explicit unlimited allowance, an absent key, a zero limit and a legacy school", () => {
  const row = { ...school, base: null };
  expect(summarizeStorage([row], new Map(), now).reviewCount).toBe(0);
  expect(summarizeStorage([{ ...row, configured: false }], new Map(), now).reviewCount).toBe(1);
  expect(
    summarizeStorage([{ ...row, base: "0" }], new Map(), now).nearLimit[0]?.utilizationPercent,
  ).toBe(100);
  expect(
    summarizeStorage([{ ...row, id: null, history: false }], new Map(), now).review[0]?.issue,
  ).toMatch(/No subscription/);
});

it("supports a sales pilot and rejects malformed allowlists", () => {
  const other = randomUUID();
  expect(storageSalesEnabled(school.schoolId)).toBe(false);
  expect(storageSalesEnabled(school.schoolId, "off")).toBe(false);
  expect(storageSalesEnabled(school.schoolId, "all")).toBe(true);
  expect(storageSalesEnabled(school.schoolId, other)).toBe(false);
  expect(storageSalesEnabled(school.schoolId, other + ", " + school.schoolId)).toBe(true);
  expect(storageSalesEnabled(school.schoolId, school.schoolId + ",bad")).toBe(false);
});

it("reports actual volume capacity and distinguishes an unavailable mount", async () => {
  const capacity = await volumeCapacity(tmpdir());
  expect(BigInt(capacity!.totalBytes)).toBeGreaterThanOrEqual(BigInt(capacity!.availableBytes));
  expect(await volumeCapacity(join(tmpdir(), randomUUID()))).toBeNull();
});
