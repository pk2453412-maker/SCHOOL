import "server-only";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { writeAuditEvent } from "@arclivo/database/audit";
import { storageSize } from "@arclivo/portal-core";
import { authorizeSchoolPermissionInTransaction } from "@arclivo/permissions/server";
import { sanitizeSupportText } from "@arclivo/support";
import { getVerifiedSchoolActorWithSession } from "@/server/authorization-context";
import {
  resolveSchoolWorkspaceContext,
  type SchoolWorkspaceContext,
} from "@/server/workspace/workspace.service";
import { getLocalClockInTimezone } from "@/server/workspace/portal-time";
import { checkPublicRateLimit } from "@/server/marketing/rate-limiter";
import { readVisibility } from "@/server/marketing/school-guide-visibility";
import {
  ownerTopics,
  type OwnerView,
  type OwnerTopic,
  type OwnerDraft,
} from "@/features/marketing/product-assistant/owner-guide";
import { schoolTopics } from "@/features/marketing/product-assistant/school-guide";
import { ownerContextKey } from "./owner-assistant-context";
import { geminiRequest, workspaceAnswer } from "@/server/marketing/assistant-gemini";
import { assertWebsiteBuilderWriteEntitlement } from "./website-entitlements";
import { createSchoolSupportTicketInTransaction } from "./school-support.service";
import { getSchoolStorageSummary } from "./storage-quota";

const hex = z.string().regex(/^[a-f0-9]{64}$/);
const plain = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .transform((s) => sanitizeSupportText(s))
    .pipe(
      z
        .string()
        .min(min)
        .refine((s) => sanitizeSupportText(s) === s),
    );
const draft = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("ticket"),
    categoryId: z.uuid(),
    subject: plain(3, 200),
    description: plain(10, 3000),
  }),
  z.strictObject({
    kind: z.literal("content"),
    revision: hex,
    hidden: z
      .array(z.enum(schoolTopics))
      .max(schoolTopics.length)
      .transform((values) => schoolTopics.filter((t) => values.includes(t))),
  }),
]);
export const ownerRequest = z.discriminatedUnion("action", [
  geminiRequest,
  z.strictObject({ scope: hex, action: z.literal("read"), topic: z.enum(ownerTopics) }),
  z.strictObject({ scope: hex, action: z.literal("review"), draft }),
  z.strictObject({
    scope: hex,
    action: z.literal("confirm"),
    confirmed: z.literal(true),
    draft,
    signature: hex,
    expires: z.number().int().positive(),
    nonce: z.uuid(),
  }),
]);
export class OwnerDenied extends Error {
  constructor(readonly status = 403) {
    super("Owner tool unavailable");
  }
}
const required: Record<OwnerTopic, string[]> = {
  attendance: ["attendance.view"],
  fees: ["fees.view", "payments.view"],
  staff: ["employees.view"],
  subscription: ["school.billing.view"],
  storage: ["school.billing.view"],
  tickets: [],
  content: ["school.website.view"],
};
const features: Partial<Record<OwnerTopic, string>> = {
  attendance: "attendance",
  fees: "fees",
  staff: "hr",
  content: "website-builder",
};

async function summary(
  tx: Prisma.TransactionClient,
  c: SchoolWorkspaceContext,
  topic: OwnerTopic,
  view: OwnerView,
) {
  const { schoolId, timezone } = c;
  const branches = c.branchId ? [c.branchId] : c.authorizedBranchIds;
  const branchId = { in: branches };
  const { dateIso } = getLocalClockInTimezone(timezone);
  if (topic === "attendance") {
    if (!c.academicSessionId) throw new OwnerDenied();
    const marks = await tx.studentDailyAttendance.groupBy({
      by: ["status"],
      where: {
        schoolId,
        branchId,
        academicSessionId: c.academicSessionId,
        attendanceDate: new Date(dateIso + "T00:00:00Z"),
        session: { submissionState: { in: ["FINALIZED", "LOCKED"] }, recordingMode: "DAILY" },
        status: { notIn: ["NOT_MARKED", "NOT_REQUIRED"] },
      },
      _count: { _all: true },
    });
    const count = (s: string) => marks.find((m) => m.status === s)?._count._all ?? 0;
    view.date = dateIso;
    view.rows = [
      { key: "recorded", value: marks.reduce((n, m) => n + m._count._all, 0) },
      { key: "present", value: count("PRESENT") },
      { key: "absent", value: count("ABSENT") },
    ];
  } else if (topic === "fees") {
    // Local midnight at both ends also handles daylight-saving changes.
    const totals = await tx.$queryRaw<{ currency: string; amount: string; payments: bigint }[]>`
 SELECT currency,sum(amount_minor)::text AS amount,count(*) AS payments FROM fee_payments
 WHERE school_id=${schoolId}::uuid AND branch_id=ANY(${branches}::uuid[]) AND status='VERIFIED'
 AND verified_at >= (${dateIso}::date::timestamp AT TIME ZONE ${timezone})
 AND verified_at < ((${dateIso}::date + 1)::timestamp AT TIME ZONE ${timezone})
 GROUP BY currency ORDER BY currency`;
    view.date = dateIso;
    view.rows = [
      { key: "count", value: String(totals.reduce((count, t) => count + t.payments, 0n)) },
    ];
    for (const t of totals) {
      const digits = t.amount.padStart(3, "0");
      view.rows.push({
        key: "collected",
        value: t.currency + " " + digits.slice(0, -2) + "." + digits.slice(-2),
      });
    }
  } else if (topic === "staff") {
    const where = {
      schoolId,
      currentBranchId: branchId,
      status: "ACTIVE" as const,
      archivedAt: null,
    };
    view.rows = [
      { key: "staff", value: await tx.employee.count({ where }) },
      { key: "teachers", value: await tx.employee.count({ where: { ...where, isTeacher: true } }) },
    ];
  } else if (topic === "storage") {
    const s = await getSchoolStorageSummary(tx, schoolId);
    view.rows = [
      { key: "used", value: storageSize(s.usedBytes) },
      { key: "reserved", value: storageSize(s.reservedBytes) },
      { key: "limit", value: storageSize(s.limitBytes) },
      {
        key: "remaining",
        value: storageSize(s.limitBytes === undefined ? undefined : s.remainingBytes),
      },
    ];
  }
}
export async function ownerAssistant(input: z.infer<typeof ownerRequest>) {
  const identity = await getVerifiedSchoolActorWithSession();
  if (!identity || identity.authMode !== "COOKIE" || !identity.rawSessionToken)
    throw new OwnerDenied(401);
  const { actor, session, rawSessionToken } = identity;
  const expiry = Math.min(session.expiresAt.getTime(), session.absoluteExpiresAt.getTime());
  if (session.userStatus !== "ACTIVE" || expiry <= Date.now()) throw new OwnerDenied(401);
  if (!checkPublicRateLimit("owner:" + session.sessionId, 40).allowed) throw new OwnerDenied(429);
  const workspace = await resolveSchoolWorkspaceContext({ actor, rawSessionToken });
  if (workspace.status !== "READY") throw new OwnerDenied();
  const c = workspace.context;
  const { schoolId, membershipId, userId, branchId } = c;
  if (
    c.schoolId !== actor.schoolId ||
    membershipId !== actor.membershipId ||
    userId !== actor.userId ||
    !["ACTIVE", "TRIAL"].includes(c.schoolStatus) ||
    !c.roleKeys.includes("SCHOOL_OWNER") ||
    !c.authorizedBranchIds.length ||
    (branchId && !c.authorizedBranchIds.includes(branchId)) ||
    (session.branchId && session.branchId !== branchId) ||
    ownerContextKey(c) !== input.scope
  )
    throw new OwnerDenied();
  const tenant = { schoolId, actorId: userId, actorMembershipId: membershipId };
  const result = await withTenantTransaction(getPrismaClient(), tenant, async (tx) => {
    const now = new Date();
    const owner = await tx.schoolRoleAssignment.findFirst({
      where: {
        schoolId,
        membershipId,
        branchId: null,
        status: "ACTIVE",
        revokedAt: null,
        startsAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        role: {
          key: "SCHOOL_OWNER",
          context: "SCHOOL",
          isSystem: true,
          isActive: true,
          archivedAt: null,
        },
      },
      select: { id: true },
    });
    if (!owner) throw new OwnerDenied();
    if (input.action === "gemini") {
      if (!(await allowed("school.support.view_own"))) throw new OwnerDenied();
      return null;
    }
    const topic =
      input.action === "read" ? input.topic : input.draft.kind === "ticket" ? "tickets" : "content";
    const feature = features[topic];
    if (feature && !c.enabledFeatures.includes(feature)) {
      // The employee directory predates the HR catalog key. Legacy schools use
      // employees.view alone only when neither a plan nor an HR flag exists.
      if (
        topic !== "staff" ||
        c.planVersion !== undefined ||
        (await tx.featureDefinition.findUnique({ where: { key: "hr" }, select: { id: true } }))
      )
        throw new OwnerDenied();
    }
    async function allowed(permission: string) {
      if (!c.permissions.includes(permission)) return false;
      const result = await authorizeSchoolPermissionInTransaction(tx, { actor, permission });
      return result.allowed && result.scope === "SCHOOL";
    }
    for (const permission of ["school.support.view_own", ...required[topic]])
      if (!(await allowed(permission))) throw new OwnerDenied();
    const schoolWide = ["subscription", "storage", "content"].includes(topic);
    const view: OwnerView = {
      school: workspace.branding.schoolName,
      branch: schoolWide ? null : (workspace.currentBranch?.name ?? null),
      checked: now.toISOString(),
      timezone: c.timezone,
    };
    if (input.action === "read") {
      if (topic === "subscription") {
        const s = workspace.subscriptionSummary;
        view.rows = s.status
          ? [
              { key: "plan", value: s.planName ?? "—" },
              { key: "status", value: s.status ?? "—" },
              {
                key: "end",
                value: s.renewsAt
                  ? getLocalClockInTimezone(c.timezone, new Date(s.renewsAt)).dateIso
                  : "—",
              },
            ]
          : [];
      } else if (topic === "tickets") {
        view.tickets = await tx.supportTicket.findMany({
          where: {
            schoolId,
            createdByUserId: userId,
            ...(branchId
              ? { branchId }
              : { OR: [{ branchId: null }, { branchId: { in: c.authorizedBranchIds } }] }),
          },
          select: { ticketNumber: true, status: true },
          orderBy: { lastActivityAt: "desc" },
          take: 5,
        });
        if (await allowed("school.support.create"))
          view.categories = await tx.supportTicketCategory.findMany({
            where: { isActive: true, isPlanned: false },
            select: { id: true, name: true },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          });
      } else if (topic !== "content") await summary(tx, c, topic, view);
      if (topic !== "content") return view;
    }
    if (topic === "content") {
      const canEdit =
        (await allowed("school.website.edit_content")) && (await allowed("school.website.publish"));
      if (!canEdit) throw new OwnerDenied();
      await assertWebsiteBuilderWriteEntitlement(tx, schoolId);
      if (input.action === "confirm")
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${schoolId}),hashtext('assistantHiddenTopics'))`;
      const hidden = await readVisibility(tx, schoolId);
      const revision = createHash("sha256").update(JSON.stringify(hidden)).digest("hex");
      if (input.action === "read") {
        view.visibility = { kind: "content", revision, hidden };
        return view;
      }
      if (input.draft.kind !== "content" || input.draft.revision !== revision)
        throw new OwnerDenied(409);
    }
    if (input.action === "read") throw new OwnerDenied();
    const change: OwnerDraft = input.draft;
    if (change.kind === "ticket") {
      if (
        !(await allowed("school.support.create")) ||
        !(await tx.supportTicketCategory.findFirst({
          where: { id: change.categoryId, isActive: true, isPlanned: false },
          select: { id: true },
        }))
      )
        throw new OwnerDenied();
    }
    const expires =
      input.action === "review" ? Math.min(expiry, Date.now() + 300000) : input.expires;
    const nonce = input.action === "review" ? randomUUID() : input.nonce;
    const signature = createHmac("sha256", rawSessionToken)
      .update(JSON.stringify(["owner-v1", session.sessionId, input.scope, change, expires, nonce]))
      .digest("hex");
    if (expires <= Date.now() || expires > expiry) throw new OwnerDenied(409);
    if (input.action === "review") return { draft: change, expires, nonce, signature };
    if (!timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(input.signature, "hex")))
      throw new OwnerDenied();
    if (change.kind === "ticket") {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${schoolId}), hashtext(${signature}))`;
      const result = await createSchoolSupportTicketInTransaction(tx, actor, {
        subject: change.subject,
        description: change.description,
        categoryId: change.categoryId,
        branchId: branchId ?? undefined,
        idempotencyKey: signature,
      });
      return { ticketNumber: result.ticketNumber };
    }
    await tx.$executeRaw`INSERT INTO school_settings(id,school_id,settings,created_at,updated_at)
 VALUES(gen_random_uuid(),${schoolId}::uuid,jsonb_build_object('assistantHiddenTopics',${JSON.stringify(change.hidden)}::jsonb),now(),now())
 ON CONFLICT(school_id) DO UPDATE SET settings=jsonb_set(school_settings.settings,'{assistantHiddenTopics}',EXCLUDED.settings->'assistantHiddenTopics',true),updated_at=now()`;
    await writeAuditEvent(tx, tenant, {
      action: "school.assistant.visibility.updated",
      entityType: "SchoolSettings",
      entityId: schoolId,
      metadata: { hidden: change.hidden },
    });
    return { saved: true };
  });
  // Finish tenant checks and release the database connection before external I/O.
  return input.action === "gemini" ? workspaceAnswer(input) : result;
}
