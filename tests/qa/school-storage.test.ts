// @vitest-environment node
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  assertSchoolStorageCapacity,
  storageTermsSchema,
  writeSchoolFiles,
} from "@/server/school/storage-quota";
import { storageAllowance, storageBalance } from "../../packages/portal-core/src/school-storage";
import { selectionSchema } from "../../packages/database/src/features/school-plan";
import {
  fileCheckpoint,
  withFileTransaction,
} from "../../packages/database/src/tenant/file-transaction";
import type { Prisma, PrismaClient } from "../../packages/database/src/client";

class UploadError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
  }
}

const school = "cf94ab69-d68d-43af-befa-dbc2246d96f9";
const before = new Date(0);
const after = new Date("2100-01-01");
const directories: string[] = [];
async function folder() {
  const dir = await mkdtemp(join(tmpdir(), "school-quota-"));
  directories.push(dir);
  return dir;
}
afterEach(async () => {
  for (const path of directories.splice(0)) await rm(path, { recursive: true, force: true });
});

function fixture(limit: unknown, used = 0n, reserved = 0n) {
  const plan = {
    status: "ACTIVE",
    currentPeriodStart: before,
    currentPeriodEnd: after,
    trialEndsAt: after,
    graceEndsAt: after,
    planVersion: { configuration: { limits: { storageBytes: limit } } },
  };
  const findFirst = vi.fn().mockResolvedValue(plan);
  const aggregate = vi.fn().mockResolvedValue({ _sum: { sizeBytes: used } });
  const scope = vi.fn().mockResolvedValue([{ matches: true, reserved: reserved.toString() }]);
  const tx = {
    $executeRaw: vi.fn(),
    $queryRaw: scope,
    schoolSubscription: { findFirst },
    fileAsset: { aggregate },
  } as unknown as Prisma.TransactionClient;
  const db = {
    $transaction: (work: (client: Prisma.TransactionClient) => Promise<unknown>) => work(tx),
  } as unknown as PrismaClient;
  const check = (growth: bigint) => assertSchoolStorageCapacity(tx, school, growth, UploadError);
  return { db, plan, check, findFirst, aggregate, scope };
}

describe("school storage", () => {
  it("uses a custom base and expires the bonus at the end of its UTC date", async () => {
    const terms = { baseGiB: 2, bonusGiB: 1, bonusUntil: "2027-05-10" };
    expect(storageAllowance("10", terms, true, "2027-05-10")).toBe("3221225472");
    expect(storageAllowance("10", terms, true, "2027-05-11")).toBe("2147483648");
    expect(storageAllowance("10", terms, false, "2027-05-10")).toBe("0");
    expect(storageAllowance("10", { ...terms, baseGiB: null }, true, "2027-05-10")).toBe(
      "1073741834",
    );
    const { check, scope } = fixture("42");
    scope.mockResolvedValue([
      { matches: true, terms: { ...terms, bonusUntil: "2000-01-01" }, reserved: "0" },
    ]);
    await check(2147483648n);
    await expect(check(2147483649n)).rejects.toMatchObject({ code: "STORAGE_QUOTA_EXCEEDED" });
  });

  it("requires paired bonus fields and prevents injecting storage through an access-only selection", () => {
    const storage = { baseGiB: 0, bonusGiB: 10, bonusUntil: "2027-10-01" };
    expect(storageTermsSchema.safeParse(storage).success).toBe(true);
    for (const invalid of [
      { baseGiB: -1 },
      { bonusGiB: 0 },
      { bonusUntil: null },
      { bonusUntil: "2027-02-30" },
      { baseGiB: 0.3 },
    ]) {
      expect(storageTermsSchema.safeParse({ ...storage, ...invalid }).success).toBe(false);
    }
    expect(
      selectionSchema.safeParse({ roles: ["SCHOOL_OWNER"], features: [], duties: [], storage })
        .success,
    ).toBe(false);
  });

  it("includes reservations in warnings without rounding up to the next threshold", () => {
    const at = (used: number) => storageBalance(String(used), "1", "100", true);
    expect(at(78).warning).toBeNull();
    expect(at(79).warning).toMatch(/80%/);
    expect(at(89).warning).toMatch(/running low/);
    expect(at(94).warning).toMatch(/Almost full/);
    expect(at(99)).toMatchObject({ remainingBytes: "0", percent: 100 });
    expect(at(100).warning).toMatch(/1 B over/);
    expect(storageBalance("2", "0", null, true)).toMatchObject({ percent: null, warning: null });
    expect(storageBalance("2", "0", undefined, true).warning).toMatch(/missing/);
  });

  it("counts active and uploading bytes across branches, plus live reservations, without rounding", async () => {
    const { check, aggregate } = fixture("9007199254740997", 9007199254740993n, 2n);
    await check(2n);
    expect(aggregate).toHaveBeenCalledWith({
      where: { schoolId: school, lifecycleStatus: { in: ["ACTIVE", "UPLOADING"] } },
      _sum: { sizeBytes: true },
    });
    await expect(check(3n)).rejects.toMatchObject({ code: "STORAGE_QUOTA_EXCEEDED" });
  });

  it.each([undefined, "-1", "1.5", "9223372036854775808", {}, false])(
    "rejects invalid plan limit %j",
    async (raw) => {
      await expect(fixture(raw).check(1n)).rejects.toMatchObject({ code: "STORAGE_LIMIT_UNKNOWN" });
    },
  );

  it("distinguishes zero, unlimited, never subscribed and ended subscriptions", async () => {
    await expect(fixture("0").check(1n)).rejects.toBeInstanceOf(UploadError);
    await fixture(null).check(999n);
    const { check, findFirst } = fixture(null);
    findFirst.mockResolvedValue(null);
    await check(1n);
    findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "previous" });
    await expect(check(1n)).rejects.toBeInstanceOf(UploadError);
  });

  it.each(["ACTIVE", "TRIALING", "GRACE_PERIOD"])("respects the %s window", async (status) => {
    const { check, plan } = fixture("1");
    plan.status = status;
    await check(1n);
    plan.currentPeriodEnd = plan.trialEndsAt = plan.graceEndsAt = before;
    await expect(check(1n)).rejects.toBeInstanceOf(UploadError);
  });

  it.each(["PENDING_PAYMENT", "PAST_DUE"])("denies growth for %s", async (status) => {
    const { check, plan } = fixture(null);
    plan.status = status;
    await expect(check(1n)).rejects.toBeInstanceOf(UploadError);
  });

  it("fails closed on scope mismatch and database errors", async () => {
    const { check, scope, aggregate, findFirst } = fixture("9");
    scope.mockResolvedValueOnce([{ matches: false }]);
    await expect(check(1n)).rejects.toMatchObject({ status: 403 });
    findFirst.mockRejectedValueOnce(new Error("plan unavailable"));
    await expect(check(1n)).rejects.toThrow("plan unavailable");
    aggregate.mockRejectedValueOnce(new Error("usage unavailable"));
    await expect(check(1n)).rejects.toThrow("usage unavailable");
  });

  it("checks a pair together, removes partial writes and preserves existing files", async () => {
    const dir = await folder();
    const pdf = { path: join(dir, "pdf"), bytes: Buffer.from("12") };
    const png = { path: join(dir, "png"), bytes: Buffer.from("34") };
    const pair = (limit: string) =>
      withFileTransaction(fixture(limit).db, (tx) =>
        writeSchoolFiles(tx, school, [pdf, png], UploadError),
      );
    await expect(pair("3")).rejects.toBeInstanceOf(UploadError);
    expect(await readdir(dir)).toEqual([]);
    await writeFile(png.path, "old");
    await expect(pair("4")).rejects.toMatchObject({ code: "EEXIST" });
    expect(await readdir(dir)).toEqual(["png"]);
    expect(await readFile(png.path, "utf8")).toBe("old");
  });

  it("discards only a failed student's outputs on savepoint rollback", async () => {
    const dir = await folder();
    const output = (name: string) => ({ path: join(dir, name), bytes: Buffer.from(name) });
    await withFileTransaction(fixture("100").db, async (tx) => {
      await writeSchoolFiles(tx, school, [output("first")], UploadError);
      const rollback = fileCheckpoint(tx);
      await writeSchoolFiles(tx, school, [output("second")], UploadError);
      await rollback();
    });
    expect(await readdir(dir)).toEqual(["first"]);
  });

  it("charges only growth and retires the old version after commit, never on rollback", async () => {
    const dir = await folder();
    const previous = { path: join(dir, "old"), sizeBytes: 3n };
    await writeFile(previous.path, "123");
    const replace = (value: string, limit: string, fail = false) =>
      withFileTransaction(fixture(limit, 3n).db, async (tx) => {
        await writeSchoolFiles(
          tx,
          school,
          [{ path: join(dir, "new"), bytes: Buffer.from(value) }],
          UploadError,
          previous,
        );
        if (fail) throw new Error("metadata failed");
      });
    await expect(replace("12345", "4")).rejects.toBeInstanceOf(UploadError);
    await expect(replace("1234", "4", true)).rejects.toThrow("metadata failed");
    expect(await readdir(dir)).toEqual(["old"]);
    await replace("12", "1");
    expect(await readdir(dir)).toEqual(["new"]);
  });
});
