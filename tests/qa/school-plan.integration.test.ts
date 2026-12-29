// @vitest-environment node
import { createRequire } from "node:module";
import { describe, it, expect, vi } from "vitest";
import { readQaConfigFiles, verifyPostgresIsolation } from "../../scripts/qa/core.mjs";
import { PrismaClient, type Prisma } from "../../packages/database/src/client";
import { applyTenantContext } from "../../packages/database/src/tenant";
import {
  authorizeSchoolPermissionInTransaction,
  getEffectiveSchoolAuthorizationSummaryInTransaction,
} from "../../packages/permissions/src/server/authorization.service";
import { getSchoolPlan, saveSchoolPlan } from "@/server/platform/school-plan.service";
import {
  changeSchoolTrial,
  confirmPaidSchoolSubscription,
} from "@/server/platform/school-control-operations.service";
import {
  approvePlatformManualPayment,
  recordPlatformManualPayment,
  createPlatformSubscriptionInvoice,
  issuePlatformSubscriptionInvoice,
} from "@/server/platform/platform-billing.service";
import { preset } from "@/features/platform/school-plan";
import {
  effectivePlan,
  planRoleFilter,
  roleAtCapacity,
} from "../../packages/database/src/features/school-plan";

const { client } = vi.hoisted(() => ({ client: vi.fn() }));
vi.mock("../../packages/database/src/client", async (original) => ({
  ...(await original<typeof import("../../packages/database/src/client")>()),
  getPrismaClient: client,
}));
vi.mock("@/server/dashboard/dashboard.service", () => ({
  invalidateDashboardCacheForSchool: async () => 0,
}));
vi.mock("../../packages/config/src/server-env", () => ({
  getServerEnv: () => ({ NODE_ENV: "test" }),
}));

describe.skipIf(process.env.RUN_SCHOOL_PLAN_QA !== "1")("school plan · isolated PostgreSQL", () => {
  it("saves, reloads, scopes teacher duties and restricts active sessions, with rollback", async () => {
    const e = await readQaConfigFiles();
    expect((await verifyPostgresIsolation(e)).safe).toBe(true);
    const url = new URL(e.QA_DATABASE_URL);
    if (url.hostname !== "127.0.0.1" || url.pathname !== "/arclivo_qa")
      throw Error("Requires local QA Compose");
    url.username = "arclivo_qa_bootstrap";
    url.password = e.QA_POSTGRES_BOOTSTRAP_PASSWORD;
    const { PrismaPg } = createRequire(process.cwd() + "/packages/database/package.json")(
      "@prisma/adapter-pg",
    );
    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
    const rollback = new Error("QA rollback");
    try {
      await db.$transaction(
        async (tx) => {
          const school = await tx.school.findUniqueOrThrow({
            where: { schoolCode: "SPS-DEMO-001" },
          });
          const other = await tx.school.findFirstOrThrow({ where: { id: { not: school.id } } });
          const schoolId = school.id;
          const admin = await tx.platformRoleAssignment.findFirstOrThrow({
            where: { role: { key: "SUPER_ADMIN" }, status: "ACTIVE" },
            include: { membership: true },
          });
          const actor = {
            platformMembershipId: admin.membershipId,
            userId: admin.membership.userId,
            twoFactorVerifiedAt: new Date(),
          };
          const plan = await tx.subscriptionPlan.create({
            data: { id: crypto.randomUUID(), updatedAt: new Date(), code: "PLAN_BUILDER_QA" },
          });
          const version = await tx.planVersion.create({
            data: {
              id: crypto.randomUUID(),
              planId: plan.id,
              version: 1,
              effectiveFrom: new Date(Date.now() - 60000),
              configuration: {
                name: "QA",
                description: "",
                pricing: { model: "FIXED", currency: "INR", prices: { MONTHLY: "0" } },
                billingCycles: ["MONTHLY"],
                trialDays: 0,
                gracePeriodDays: 0,
                features: (await tx.featureDefinition.findMany()).map((d) => d.key),
                limits: {},
                supportLevel: "STANDARD",
              },
            },
          });
          await tx.subscriptionPlan.update({
            where: { id: plan.id },
            data: { status: "ACTIVE", activeVersionId: version.id },
          });
          const schools = [];
          for (const code of ["TRIAL", "PAID"]) {
            const id = crypto.randomUUID();
            schools.push(id);
            await tx.school.create({
              data: {
                id,
                schoolCode: "PHASE4-" + code,
                slug: "phase4-" + code.toLowerCase(),
                name: "QA School " + code,
                status: "ACTIVE",
                defaultCurrency: "INR",
                updatedAt: new Date(),
              },
            });
          }
          await tx.schoolSubscription.create({
            data: {
              id: crypto.randomUUID(),
              updatedAt: new Date(),
              schoolId,
              planVersionId: version.id,
              status: "ACTIVE",
              billingCycle: "MONTHLY",
              currency: "INR",
              agreedPriceMinor: "0",
              snapshot: {},
              currentPeriodStart: new Date(Date.now() - 60000),
              currentPeriodEnd: new Date(Date.now() + 86400000),
            },
          });
          const branchTwo = await tx.branch.create({
            data: {
              schoolId,
              id: crypto.randomUUID(),
              updatedAt: new Date(),
              code: "ROLE2",
              name: "Second campus",
            },
          });
          const fixtureTeacher = await tx.schoolRoleAssignment.findFirstOrThrow({
            where: { schoolId, role: { key: "TEACHER" }, status: "ACTIVE" },
            include: { membership: true },
          });
          await tx.branchMembership.create({
            data: {
              id: crypto.randomUUID(),
              schoolId,
              branchId: branchTwo.id,
              membershipId: fixtureTeacher.membershipId,
              userId: fixtureTeacher.membership.userId,
              updatedAt: new Date(),
            },
          });
          // Use the restricted runtime role for every application call.
          await tx.$executeRawUnsafe("SET LOCAL ROLE arclivo_app");
          client.mockReturnValue({
            $transaction: (fn: (db: Prisma.TransactionClient) => unknown) => fn(tx),
          });
          const data = await getSchoolPlan(actor, schoolId);
          expect(data.catalog.roles).toHaveLength(26);
          const selection = preset(8, data.catalog);
          expect(selection.roles).toHaveLength(8);
          const person = data.catalog.teachers.find((t) => t.branchId !== branchTwo.id)!;
          expect(person).toBeDefined();
          const { assignmentId, branchId } = person;
          selection.duties.push({
            assignmentId,
            branchId,
            actions: ["library.view", "library.issue"],
          });
          const payload = {
            version: 0,
            schoolId,
            selection,
            reason: "Isolated QA test",
            confirm: true,
          };
          await expect(
            saveSchoolPlan(actor, schoolId, { ...payload, schoolId: other.id }),
          ).rejects.toThrow(/Check the school/);
          await expect(
            saveSchoolPlan(actor, schoolId, {
              ...payload,
              selection: { ...selection, roles: [...selection.roles, "TRANSPORT_DRIVER"] },
            }),
          ).rejects.toThrow(/unavailable/);
          await expect(saveSchoolPlan(actor, schoolId, payload)).resolves.toEqual({ version: 1 });
          expect((await getSchoolPlan(actor, schoolId)).selection).toEqual(selection);
          await expect(saveSchoolPlan(actor, schoolId, payload)).rejects.toThrow(/another session/);
          expect((await getSchoolPlan(actor, other.id)).version).toEqual(0);
          const teacher = await tx.$queryRaw<
            { school_id: string }[]
          >`select school_id from school_access_plans where school_id=${schoolId}::uuid`;
          expect(teacher).toHaveLength(0);
          await getSchoolPlan(actor, schoolId);
          const assignment = await tx.schoolRoleAssignment.findUniqueOrThrow({
            where: { id: assignmentId },
            include: { membership: true },
          });
          const account = {
            schoolId,
            userId: assignment.membership.userId,
            membershipId: assignment.membershipId,
            branchMembershipId: null,
            twoFactorVerifiedAt: new Date(),
          };
          const scope = () =>
            applyTenantContext(tx, {
              schoolId,
              actorId: account.userId,
              actorMembershipId: account.membershipId,
            });
          await scope();
          const check = async (permission: string) =>
            (
              await authorizeSchoolPermissionInTransaction(tx, {
                actor: account,
                permission,
                branchId,
              })
            ).allowed;
          expect(
            await tx.role.count({
              where: { ...(await planRoleFilter(tx, schoolId)), key: "LIBRARIAN" },
            }),
          ).toBe(0);
          expect(
            await tx.role.count({
              where: { ...(await planRoleFilter(tx, schoolId)), key: "TEACHER" },
            }),
          ).toBe(1);
          expect(await check("library.issue")).toBe(true);
          expect(await check("library.return")).toBe(false);
          expect(
            (await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, account)).roleKeys,
          ).toContain("TEACHER");
          const roleId = crypto.randomUUID();
          const custom = {
            id: roleId,
            name: "Circulation assistant",
            permissions: ["library.view", "library.return"],
          };
          const duty = {
            id: crypto.randomUUID(),
            role: roleId,
            branchId,
            membershipId: account.membershipId,
          };
          const multi = {
            ...selection,
            roles: [...selection.roles, roleId],
            customRoles: [custom],
            roleLimits: { [roleId]: 1 },
            responsibilities: [duty, { ...duty, id: crypto.randomUUID(), branchId: branchTwo.id }],
          };
          await saveSchoolPlan(actor, schoolId, { ...payload, version: 1, selection: multi });
          const reload = await getSchoolPlan(actor, schoolId);
          expect(reload.selection).toEqual(multi);
          expect(reload.catalog.roles.find((r) => r.key === roleId)?.accounts).toBe(1);
          expect(reload.counts.staff).toBe(data.counts.staff);
          expect(
            (await getSchoolPlan(actor, other.id)).catalog.roles.some((r) => r.key === roleId),
          ).toBe(false);
          await scope();
          expect(await roleAtCapacity(tx, schoolId, roleId, account.membershipId)).toBe(false);
          expect(await roleAtCapacity(tx, schoolId, roleId)).toBe(true);
          expect(
            (
              await authorizeSchoolPermissionInTransaction(tx, {
                actor: account,
                permission: "library.return",
                branchId: branchTwo.id,
              })
            ).allowed,
          ).toBe(true);
          expect(
            (
              await authorizeSchoolPermissionInTransaction(tx, {
                actor: account,
                permission: "library.issue",
                branchId: branchTwo.id,
              })
            ).allowed,
          ).toBe(false);
          expect(await check("library.return")).toBe(true);
          expect(await check("library.issue")).toBe(true);
          const roles = (await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, account))
            .roleNames;
          expect(roles).toEqual(expect.arrayContaining(["Teacher", "Circulation assistant"]));
          const second = reload.catalog.staff.find((p) => p.membershipId !== account.membershipId)!;
          expect(second).toBeDefined();
          const extra = {
            ...duty,
            id: crypto.randomUUID(),
            branchId: second.branchId,
            membershipId: second.membershipId,
          };
          await expect(
            saveSchoolPlan(actor, schoolId, {
              ...payload,
              version: 2,
              selection: { ...multi, responsibilities: [duty, extra] },
            }),
          ).rejects.toThrow(/assigned users/);
          await expect(
            saveSchoolPlan(actor, schoolId, {
              ...payload,
              version: 2,
              selection: { ...multi, customRoles: [{ ...custom, permissions: ["roles.assign"] }] },
            }),
          ).rejects.toThrow(/branch permissions/);
          await expect(
            saveSchoolPlan(actor, schoolId, {
              ...payload,
              version: 2,
              selection: {
                ...multi,
                responsibilities: [{ ...extra, branchId: crypto.randomUUID() }],
              },
            }),
          ).rejects.toThrow(/active staff/);
          await scope();
          await tx.$executeRawUnsafe("SAVEPOINT enforce_capacity");
          await expect(
            tx.schoolRoleAssignment.create({
              data: {
                id: extra.id,
                schoolId,
                roleId,
                membershipId: extra.membershipId,
                branchId: extra.branchId,
                assignedByMembershipId: account.membershipId,
                reason: "Capacity QA check",
              },
            }),
          ).rejects.toThrow(/limit reached/);
          await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT enforce_capacity");
          const edited = {
            ...multi,
            customRoles: [{ ...custom, name: "Catalog only", permissions: ["library.view"] }],
          };
          await saveSchoolPlan(actor, schoolId, { ...payload, version: 2, selection: edited });
          await scope();
          expect(await check("library.return")).toBe(false);
          await saveSchoolPlan(actor, schoolId, {
            ...payload,
            version: 3,
            selection: { ...edited, responsibilities: [extra] },
          });
          await scope();
          expect(
            (await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, account)).roleIds,
          ).not.toContain(roleId);
          expect(await check("library.issue")).toBe(true);
          await tx.$executeRawUnsafe("SAVEPOINT replay_revoked_link");
          await expect(
            saveSchoolPlan(actor, schoolId, { ...payload, version: 4, selection: edited }),
          ).rejects.toThrow(/assignment already exists/);
          await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT replay_revoked_link");
          expect((await getSchoolPlan(actor, schoolId)).version).toBe(4);
          await saveSchoolPlan(actor, schoolId, {
            ...payload,
            version: 4,
            selection: { ...preset(1, data.catalog), customRoles: edited.customRoles },
          });
          await scope();
          expect((await effectivePlan(tx, schoolId))?.features).toEqual([]);
          expect(await check("library.issue")).toBe(false);
          expect(
            (await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, account)).roleKeys,
          ).toEqual([]);
          expect(
            await tx.$executeRaw`UPDATE school_access_plans SET version=100 WHERE school_id=${schoolId}::uuid`,
          ).toBe(0);
          const [trialId, paidId] = schools as [string, string];
          const start = async (id: string, trial: boolean) => {
            const before = await getSchoolPlan(actor, id);
            expect(before.billing?.offers.map((o) => o.id)).toContain(version.id);
            const selection = {
              features: ["mobile-app", "library", "hr"],
              roles: ["SCHOOL_OWNER", "LIBRARIAN"],
              duties: [],
            };
            const base = { ...payload, schoolId: id, selection };
            const billing = {
              kind: "start",
              planVersionId: version.id,
              cycle: "MONTHLY",
              trial,
              trialDays: trial ? 14 : undefined,
              priceMinor: "123450",
              expectedMinor: "0",
            };
            await expect(
              saveSchoolPlan(actor, id, { ...base, billing: { ...billing, expectedMinor: "1" } }),
            ).rejects.toThrow(/calculated price/);
            const saved = await saveSchoolPlan(actor, id, { ...base, billing });
            const sub = saved.billing!.current!;
            expect(sub).toMatchObject({
              minor: "123450",
              custom: true,
              status: trial ? "TRIALING" : "PENDING_PAYMENT",
            });
            expect((await effectivePlan(tx, id))?.features).toEqual(
              trial ? selection.features : [],
            );
            return { base, sub };
          };
          const { base, sub } = await start(trialId, true);
          const update = {
            kind: "update",
            subscriptionId: sub.id,
            updatedAt: sub.updatedAt,
            priceMinor: "130000",
            cancel: true,
          };
          const changed = await saveSchoolPlan(actor, trialId, {
            ...base,
            version: 1,
            billing: update,
          });
          expect(changed.billing?.current).toMatchObject({ cancel: true, minor: "130000" });
          await expect(
            saveSchoolPlan(actor, trialId, { ...base, version: 2, billing: update }),
          ).rejects.toThrow(/subscription changed/);
          await changeSchoolTrial(actor, trialId, {
            operation: "extend",
            days: 3,
            reason: payload.reason,
          });
          const extended = await tx.schoolSubscription.findUniqueOrThrow({ where: { id: sub.id } });
          expect(extended.renewalAt).toBeNull();
          expect(extended.trialEndsAt!.getTime() - Date.parse(sub.end)).toBe(3 * 86400000);
          await changeSchoolTrial(actor, trialId, {
            operation: "shorten",
            days: 3,
            reason: payload.reason,
          });
          const shortened = (await getSchoolPlan(actor, trialId)).billing!.current!;
          expect(shortened.end).toBe(sub.end);
          const restored = await saveSchoolPlan(actor, trialId, {
            ...base,
            version: 2,
            billing: {
              kind: "update",
              subscriptionId: sub.id,
              updatedAt: shortened.updatedAt,
              cancel: false,
            },
          });
          expect(restored.billing?.current?.cancel).toBe(false);
          const paid = await start(paidId, false);
          await expect(
            saveSchoolPlan(actor, paidId, { ...paid.base, version: 1, billing: update }),
          ).rejects.toThrow(/subscription changed/);
          const invoice = await createPlatformSubscriptionInvoice(actor, {
            subscriptionId: paid.sub.id,
            reason: "Verify custom pricing",
          });
          expect((await getSchoolPlan(actor, paidId)).billing?.current).toMatchObject({
            canEditPrice: false,
            minor: "123450",
            nextOnly: true,
          });
          expect((await getSchoolPlan(actor, trialId)).billing?.current?.minor).toBe("130000");
          expect(invoice.subtotalMinor).toBe("123450");
          const confirm = {
            invoiceNumber: invoice.invoiceNumber,
            confirm: true,
            reason: "Confirm captured test invoice",
          };
          await issuePlatformSubscriptionInvoice(actor, {
            invoiceId: invoice.id,
            reason: confirm.reason,
          });
          await expect(confirmPaidSchoolSubscription(actor, paidId, confirm)).rejects.toThrow(
            /paid invoice/,
          );
          // A recorder must never approve their own manual payment.
          const decision = { invoiceId: invoice.id, reason: confirm.reason };
          await tx.$executeRawUnsafe("SAVEPOINT check_recorder");
          const recorded = await recordPlatformManualPayment(actor, {
            schoolId: paidId,
            invoiceId: invoice.id,
            amountMinor: invoice.totalMinor,
            currency: "INR",
            paymentMethod: "UPI",
            paymentDate: new Date().toISOString(),
          });
          await expect(approvePlatformManualPayment(actor, recorded.id, decision)).rejects.toThrow(
            /recorder cannot approve/,
          );
          await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT check_recorder");
          // Simulate a separate submitter. Use the real approval and commission path.
          const capture = async (amountMinor: string) => {
            const pending = await tx.billingPayment.create({
              data: {
                id: crypto.randomUUID(),
                schoolId: paidId,
                provider: "MANUAL",
                method: "UPI",
                currency: "INR",
                amountMinor,
                status: "CREATED",
                metadata: { invoiceId: invoice.id },
                updatedAt: new Date(),
                manual: {
                  create: {
                    id: crypto.randomUUID(),
                    status: "PENDING_VERIFICATION",
                    paymentMethod: "UPI",
                    paymentDate: new Date(),
                    submittedBy: fixtureTeacher.membership.userId,
                  },
                },
              },
            });
            const approval = await approvePlatformManualPayment(actor, pending.id, decision);
            await expect(approvePlatformManualPayment(actor, pending.id, decision)).rejects.toThrow(
              /not pending/,
            );
            return approval.invoiceStatus;
          };
          expect(await capture("100")).toBe("PARTIALLY_PAID");
          await expect(confirmPaidSchoolSubscription(actor, paidId, confirm)).rejects.toThrow(
            /paid invoice/,
          );
          expect((await effectivePlan(tx, paidId))?.features).toEqual([]);
          expect(await capture((BigInt(invoice.totalMinor) - 100n).toString())).toBe("PAID");
          await confirmPaidSchoolSubscription(actor, paidId, confirm);
          expect((await effectivePlan(tx, paidId))?.features).toEqual(paid.base.selection.features);
          const active = (await getSchoolPlan(actor, paidId)).billing!.current!;
          expect(active).toMatchObject({ status: "ACTIVE", nextOnly: true, canEditPrice: true });
          await saveSchoolPlan(actor, paidId, {
            ...paid.base,
            version: 1,
            billing: {
              kind: "update",
              subscriptionId: active.id,
              updatedAt: active.updatedAt,
              priceMinor: "149900",
            },
          });
          expect(
            (await tx.billingInvoice.findUniqueOrThrow({ where: { id: invoice.id } }))
              .subtotalMinor,
          ).toBe("123450");
          const renewal = await createPlatformSubscriptionInvoice(actor, {
            subscriptionId: active.id,
            renewal: true,
            reason: confirm.reason,
          });
          expect(renewal.subtotalMinor).toBe("149900");
          expect((await getSchoolPlan(actor, paidId)).billing?.current?.canEditPrice).toBe(false);
          await changeSchoolTrial(actor, trialId, {
            operation: "end",
            confirm: true,
            reason: payload.reason,
          });
          expect(
            (await tx.schoolSubscription.findUniqueOrThrow({ where: { id: sub.id } })).renewalAt,
          ).toBeNull();
          expect((await effectivePlan(tx, trialId))?.features).toEqual([]);
          await tx.schoolSubscription.update({
            where: { id: sub.id },
            data: { status: "CANCELLED" },
          });
          expect(await effectivePlan(tx, trialId)).toMatchObject({
            features: [],
            roles: ["SCHOOL_OWNER"],
          });
          expect(
            (await getSchoolPlan(actor, trialId)).billing?.offers.some((o) => o.id === version.id),
          ).toBe(true);
          expect((await getSchoolPlan(actor, paidId)).billing?.current?.status).toBe("ACTIVE");
          throw rollback;
        },
        { timeout: 20000 },
      );
    } catch (err) {
      if (err !== rollback) throw err;
    } finally {
      await db.$disconnect();
    }
  });
});
