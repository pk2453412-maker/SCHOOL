import "server-only";
import { createHmac } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getPermissionDefinition, type AuthorizationScope } from "@arclivo/permissions";
import {
  getEffectiveSchoolAuthorizationSummaryInTransaction,
  type SchoolAuthorizationSummary,
} from "@arclivo/permissions/server";
import { getVerifiedSchoolActorWithSession } from "@/server/authorization-context";
import {
  resolveSchoolWorkspaceContext,
  type SchoolWorkspaceContext,
} from "@/server/workspace/workspace.service";
import { runTeacherPortalTx } from "@/server/workspace/teacher-portal.service";
import { getStudentFinancialLedger } from "@/server/finance/fees.service";
import { runExaminationsTransaction } from "@/server/examinations/examinations-auth";
import { resolveLookupSchool } from "./public-school-guide.service";
import { checkPublicRateLimit } from "./rate-limiter";
import type {
  LookupContext,
  LookupReply,
  LookupTopic,
  Summary,
} from "@/features/verified-support/lookup";

type Identity = NonNullable<Awaited<ReturnType<typeof getVerifiedSchoolActorWithSession>>>;
type Target = { branchId: string; label: string } & (
  | { kind: "class"; classId: string; sectionId: string | null; employeeId: string }
  | { kind: "student" | "guardian"; studentId: string; enrollmentId: string; linkId: string }
);
type Selection = { expires: number; key: string };
const permissions: Record<LookupTopic, string[]> = {
  balance: ["fees.view"],
  receipt: ["fees.view", "payments.view"],
  results: ["results.view"],
  attendance: ["attendance.view"],
  class: ["attendance.view"],
};

export class LookupDenied extends Error {
  constructor(readonly status = 403) {
    super("School lookup unavailable");
  }
}

function permitted(
  summary: SchoolAuthorizationSummary,
  identity: Identity,
  scope: AuthorizationScope,
  branch: string,
  topic: LookupTopic,
) {
  const { actor } = identity;
  const now = Date.now();
  const verified = actor.twoFactorVerifiedAt?.getTime();
  if (summary.requiresTwoFactor && (!verified || verified > now || now - verified > 900000))
    return false;
  return permissions[topic].every((permission) => {
    const def = getPermissionDefinition(permission);
    if (
      !def ||
      def.status !== "IMPLEMENTED" ||
      !def.allowedScopes.includes(scope) ||
      !def.featureKey ||
      !summary.enabledFeatures.includes(def.featureKey)
    )
      return false;
    const applies = (grant: SchoolAuthorizationSummary["grants"][number]) =>
      grant.permissionKey === permission &&
      (!grant.branchId || grant.branchId === branch) &&
      (!grant.restrictedResourceIds.length || grant.restrictedResourceIds.includes(branch));
    if (
      [...summary.denies, ...(summary.scopedDenies ?? [])].some(
        (d) =>
          applies(d) &&
          (d.scopes.includes(scope) || d.scopes.includes("SCHOOL") || d.scopes.includes("BRANCH")),
      )
    )
      return false;
    return (
      summary.scopedGrants?.some(
        (g) => g.schoolId === actor.schoolId && applies(g) && g.scopes.includes(scope),
      ) === true
    );
  });
}

async function studentTargets(
  tx: Prisma.TransactionClient,
  identity: Identity,
  summary: SchoolAuthorizationSummary,
  topic: LookupTopic,
  session: string,
  branches: string[],
) {
  const { schoolId, userId, membershipId } = identity.actor;
  const where = { schoolId, userId, membershipId, status: "ACTIVE" };
  const targets: Target[] = [];
  const links: Array<{ studentId: string; linkId: string; kind: "student" | "guardian" }> = [];
  if (summary.roleKeys.includes("STUDENT") && (topic === "results" || topic === "attendance")) {
    const own = await tx.studentAccountLink.findFirst({
      where,
      select: { id: true, studentId: true },
    });
    if (own) links.push({ kind: "student", linkId: own.id, studentId: own.studentId });
  }
  if (summary.roleKeys.includes("PARENT")) {
    const guardian = await tx.guardianAccountLink.findFirst({
      where,
      select: { guardianId: true, id: true },
    });
    if (guardian) {
      const relations = await tx.studentGuardianRelationship.findMany({
        where: {
          schoolId,
          guardianId: guardian.guardianId,
          status: "ACTIVE",
          verifiedAt: { not: null },
          revokedAt: null,
          ...(topic === "results"
            ? { canAccessAcademics: true }
            : topic === "attendance"
              ? { canAccessAttendance: true }
              : { canAccessFees: true }),
        },
        select: { studentId: true, id: true },
        take: 25,
      });
      for (const r of relations)
        links.push({ kind: "guardian", linkId: guardian.id + "/" + r.id, studentId: r.studentId });
    }
  }
  if (!links.length) return targets;
  const enrollments = await tx.studentEnrollment.findMany({
    where: {
      schoolId,
      status: "ACTIVE",
      academicSessionId: session,
      branchId: { in: branches },
      studentId: { in: links.map((l) => l.studentId) },
      student: { archivedAt: null, status: "ACTIVE" },
      branch: { isActive: true },
    },
    select: {
      id: true,
      branchId: true,
      studentId: true,
      className: true,
      sectionName: true,
      student: { select: { preferredDisplayName: true, currentBranchId: true } },
      branch: { select: { name: true } },
    },
    orderBy: { id: "asc" },
  });
  for (const e of enrollments) {
    if (e.student.currentBranchId !== e.branchId || !branches.includes(e.branchId)) continue;
    for (const link of links) {
      if (
        e.studentId !== link.studentId ||
        !permitted(summary, identity, link.kind === "student" ? "OWN" : "LINKED", e.branchId, topic)
      )
        continue;
      targets.push({
        ...link,
        branchId: e.branchId,
        enrollmentId: e.id,
        label: [e.student.preferredDisplayName, e.className, e.sectionName, e.branch.name]
          .filter(Boolean)
          .join(" · "),
      });
    }
  }
  return targets;
}

function money(value: string | bigint, currency: string) {
  const digits = String(value);
  if (!/^\d+$/.test(digits) || !/^[A-Z]{3}$/.test(currency)) throw new LookupDenied();
  const amount = digits.padStart(3, "0");
  return currency + " " + amount.slice(0, -2) + "." + amount.slice(-2);
}
async function readSummary(
  tx: Prisma.TransactionClient,
  context: SchoolWorkspaceContext,
  topic: LookupTopic,
  target: Target,
): Promise<Summary | null> {
  const { schoolId, academicSessionId } = context;
  if (!academicSessionId) throw new LookupDenied();
  const { branchId } = target;
  const base = { schoolId, academicSessionId, branchId };
  if (target.kind === "class") {
    const row = await tx.studentAttendanceSession.findFirst({
      where: {
        ...base,
        academicClassId: target.classId,
        sectionId: target.sectionId,
        recordingMode: "DAILY",
        submissionState: { in: ["FINALIZED", "LOCKED"] },
      },
      select: { attendanceDate: true, markedCount: true, totalEligible: true },
      orderBy: { attendanceDate: "desc" },
    });
    return row
      ? {
          kind: "class",
          date: row.attendanceDate.toISOString().slice(0, 10),
          marked: row.markedCount,
          eligible: row.totalEligible,
        }
      : null;
  }
  const { studentId, enrollmentId: studentEnrollmentId } = target;
  const where = { ...base, studentId, studentEnrollmentId };
  if (topic === "attendance") {
    const days = await tx.studentDailyAttendance.groupBy({
      by: ["status"],
      where: {
        ...where,
        status: { notIn: ["NOT_MARKED", "NOT_REQUIRED"] },
        session: { submissionState: { in: ["FINALIZED", "LOCKED"] }, recordingMode: "DAILY" },
      },
      _count: { _all: true },
    });
    const count = (status: string) => days.find((d) => d.status === status)?._count._all ?? 0;
    return days.length
      ? {
          kind: "attendance",
          recorded: days.reduce((sum, d) => sum + d._count._all, 0),
          present: count("PRESENT"),
          absent: count("ABSENT"),
        }
      : null;
  }
  if (topic === "results") {
    const own = target.kind === "student";
    return runExaminationsTransaction(
      "results.view",
      async (exams, scope) => {
        if (
          scope.schoolId !== schoolId ||
          scope.actorMembershipId !== context.membershipId ||
          (own ? scope.selfStudentId !== studentId : !scope.linkedStudentIds.includes(studentId))
        )
          throw new LookupDenied();
        const result = await exams.studentExaminationResult.findFirst({
          where: {
            ...where,
            isPublished: true,
            resultVersion: { isPublished: true },
            status: { not: "WITHHELD" },
          },
          select: {
            examination: { select: { name: true } },
            obtainedMarksTotal: true,
            maxMarksTotal: true,
            overallGrade: true,
          },
          orderBy: [{ examination: { startDate: "desc" } }, { createdAt: "desc" }],
        });
        return result
          ? {
              kind: "results" as const,
              exam: result.examination.name,
              marks: String(result.obtainedMarksTotal) + " / " + String(result.maxMarksTotal),
              grade: result.overallGrade,
            }
          : null;
      },
      {
        allowSelfStudentAccess: own,
        allowLinkedGuardianAccess: !own,
        requireFeatureKey: "examinations",
      },
    );
  }
  if (target.kind !== "guardian") throw new LookupDenied();
  const ledger = await getStudentFinancialLedger(studentId);
  if (ledger.student.id !== studentId) throw new LookupDenied();
  if (topic === "receipt") {
    const payment = ledger.payments
      .filter(
        (p) =>
          p.schoolId === schoolId &&
          p.branchId === branchId &&
          p.studentId === studentId &&
          p.status === "VERIFIED" &&
          p.receipt?.schoolId === schoolId &&
          p.receipt.cancelledAt === null,
      )
      .sort((a, b) => String(b.receipt!.issuedAt).localeCompare(String(a.receipt!.issuedAt)))[0];
    return payment?.receipt
      ? {
          kind: "receipt",
          number: payment.receipt.receiptNumber,
          date: String(payment.receipt.issuedAt).slice(0, 10),
          amount: money(payment.amountMinor, payment.currency),
        }
      : null;
  }
  const invoices = ledger.invoices.filter(
    (i) =>
      i.schoolId === schoolId &&
      i.branchId === branchId &&
      i.studentId === studentId &&
      ["ISSUED", "PARTIALLY_PAID", "PAID", "OVERDUE"].includes(i.status),
  );
  return invoices.length
    ? {
        kind: "balance",
        amount: money(
          invoices.reduce((sum, i) => sum + BigInt(i.outstandingMinor), 0n),
          ledger.currency,
        ),
      }
    : null;
}

function portalPath(topic: LookupTopic, target: Target) {
  if (target.kind === "class") return "/portal/teacher/attendance";
  if (topic === "receipt" || topic === "balance") return "/portal/parent/fees";
  return target.kind === "student"
    ? "/portal/student/" + topic
    : "/portal/parent/" + (topic === "results" ? "examinations" : "attendance");
}

// Choices carry no database IDs. Rebuild the allowed set from the cookie, current
// membership, relationship, branch and release on every request, including reads.
export async function verifiedLookup(
  input: LookupContext,
  selection?: Selection,
): Promise<LookupReply> {
  const identity = await getVerifiedSchoolActorWithSession();
  if (!identity || identity.authMode !== "COOKIE" || !identity.rawSessionToken)
    throw new LookupDenied(401);
  const { session, actor, rawSessionToken } = identity;
  const now = Date.now();
  const deadline = Math.min(
    now + 60000,
    session.expiresAt.getTime(),
    session.absoluteExpiresAt.getTime(),
  );
  if (session.userStatus !== "ACTIVE" || deadline <= now) throw new LookupDenied(401);
  if (!checkPublicRateLimit("verified-guide:" + session.sessionId, 30).allowed)
    throw new LookupDenied(429);
  const expires = selection?.expires ?? deadline;
  if (expires <= now || expires > deadline) throw new LookupDenied();
  const workspace = await resolveSchoolWorkspaceContext({ actor, rawSessionToken });
  if (workspace.status !== "READY") throw new LookupDenied();
  const c = workspace.context;
  if (
    c.schoolId !== actor.schoolId ||
    c.membershipId !== actor.membershipId ||
    c.userId !== actor.userId ||
    !["ACTIVE", "TRIAL"].includes(c.schoolStatus) ||
    !c.academicSessionId
  )
    throw new LookupDenied();
  const school = await resolveLookupSchool(input, actor.schoolId);
  if (!school) throw new LookupDenied();
  const branches = c.authorizedBranchIds.filter(
    (id) =>
      (!c.branchId || c.branchId === id) &&
      (!session.branchId || session.branchId === id) &&
      (!school.branchId || school.branchId === id),
  );
  if (!branches.length) throw new LookupDenied();
  const academic = c.academicSessionId;
  const { topic } = input;
  async function answer(
    tx: Prisma.TransactionClient,
    auth: SchoolAuthorizationSummary,
    targets: Target[],
  ): Promise<LookupReply> {
    if (
      !targets.length ||
      auth.policyVersion !== c.policyVersion ||
      auth.planVersion !== c.planVersion
    )
      throw new LookupDenied();
    const choices = targets.map((target) => {
      const binding = [
        "verified-support-v1",
        session.sessionId,
        actor.schoolId,
        actor.membershipId,
        actor.userId,
        c.branchId,
        session.branchId,
        academic,
        auth.policyVersion,
        auth.planVersion,
        [...auth.roleIds].sort(),
        input.site,
        input.ref,
        input.branch,
        topic,
        target,
        expires,
      ];
      const key = createHmac("sha256", rawSessionToken)
        .update(JSON.stringify(binding))
        .digest("hex");
      return { key, label: target.label };
    });
    if (!selection) return { choices, expires };
    const target = targets[choices.findIndex((choice) => choice.key === selection.key)];
    if (!target) throw new LookupDenied();
    const summary = await readSummary(tx, c, topic, target);
    if (Date.now() >= expires) throw new LookupDenied();
    return {
      summary,
      expires,
      label: target.label,
      checked: new Date().toISOString(),
      href: portalPath(topic, target),
    };
  }
  if (topic === "class") {
    return runTeacherPortalTx(undefined, async (tx, ctx) => {
      if (
        ctx.schoolId !== actor.schoolId ||
        ctx.actorMembershipId !== actor.membershipId ||
        ctx.actorId !== actor.userId ||
        ctx.activeAcademicSessionId !== academic
      )
        throw new LookupDenied();
      const auth = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);
      const targets: Target[] = [];
      for (const k of ctx.allClassKeys) {
        if (!branches.includes(k.branchId) || k.academicSessionId !== academic) continue;
        const assigned =
          auth.roleKeys.includes("TEACHER") &&
          permitted(auth, identity, "ASSIGNED", k.branchId, topic);
        const homeroom =
          auth.roleKeys.includes("CLASS_TEACHER") &&
          permitted(auth, identity, "CLASS", k.branchId, topic) &&
          ctx.homeroomScopes.some(
            (h) =>
              h.academicClassId === k.academicClassId &&
              h.sectionId === k.sectionId &&
              h.branchId === k.branchId,
          );
        if (assigned || homeroom)
          targets.push({
            kind: "class",
            employeeId: ctx.employeeId,
            branchId: k.branchId,
            classId: k.academicClassId,
            sectionId: k.sectionId,
            label: [k.className, k.sectionName, k.branchName].filter(Boolean).join(" · "),
          });
      }
      return answer(tx, auth, targets);
    });
  }
  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: c.schoolId, actorId: c.userId, actorMembershipId: c.membershipId },
    async (tx) => {
      const auth = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor);
      return answer(tx, auth, await studentTargets(tx, identity, auth, topic, academic, branches));
    },
  );
}
