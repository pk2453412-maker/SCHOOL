import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@arclivo/database/client";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import {
  authorizePlatformPermissionInTransaction,
  requestSupportAccess,
  withSupportAccessTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import { getVerifiedRequestSession } from "@/server/authorization-context";
import { getPlatformProfile } from "./platform-reporting.service";
import { platformTx } from "@/server/marketing/sales-crm.service";
import { checkPublicRateLimit } from "@/server/marketing/rate-limiter";
import { budgetKey, ceiling, limitsSchema } from "@/server/marketing/assistant-budgets";
import { replyBody } from "@/server/marketing/visitor-support.service";
import { updateVisitorTicket } from "@/server/marketing/visitor-operations.service";
import { replyPlatformSupportTicket } from "./platform-support.service";
import {
  adminTopics,
  type AdminView,
  type AdminDraft,
} from "@/features/marketing/product-assistant/admin-guide";
import { adminContextKey } from "./admin-assistant-context";
import { geminiRequest, workspaceAnswer } from "@/server/marketing/assistant-gemini";
import {
  adminView,
  AdminDenied,
  budgetState,
  ticketDetail,
  publicArticle,
} from "./admin-assistant-views";

const hex = z.string().regex(/^[a-f0-9]{64}$/);
const version = z.string().min(1).max(48);
const draft = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("reply"),
    channel: z.enum(["school", "visitor"]),
    id: z.uuid(),
    version,
    body: replyBody,
  }),
  z.strictObject({
    kind: z.literal("grant"),
    id: z.uuid(),
    version,
    reason: z.string().trim().min(20).max(500),
  }),
  z.strictObject({ kind: z.literal("article"), id: z.uuid(), version, publish: z.boolean() }),
  z.strictObject({ kind: z.literal("limits"), version, caps: limitsSchema }),
]);
export const adminRequest = z.discriminatedUnion("action", [
  geminiRequest,
  z.strictObject({
    action: z.literal("read"),
    scope: hex,
    topic: z.enum(adminTopics),
    page: z.number().int().min(0).max(10000).default(0),
    id: z.uuid().optional(),
    language: z.enum(["en", "hi", "hinglish"]),
  }),
  z.strictObject({ action: z.literal("review"), scope: hex, draft }),
  z.strictObject({
    action: z.literal("confirm"),
    scope: hex,
    draft,
    confirmed: z.literal(true),
    signature: hex,
    expires: z.number().int().positive(),
  }),
]);
type Tx = Prisma.TransactionClient;
type Actor = VerifiedPlatformActor & { platformMembershipId: string };
async function requirePermission(tx: Tx, actor: Actor, permission: string) {
  const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission });
  if (!decision.allowed || decision.scope !== "PLATFORM") throw new AdminDenied();
}
async function inspect(tx: Tx, actor: Actor, id: string): Promise<AdminView> {
  const now = new Date();
  const grant = await tx.supportAccessGrant.findFirst({
    where: {
      id,
      workflowVersion: 2,
      platformMembershipId: actor.platformMembershipId,
      status: "ACTIVE",
      startsAt: { lte: now },
      expiresAt: { gt: now },
      revokedAt: null,
      approvedByMembershipId: { not: actor.platformMembershipId },
    },
    select: {
      schoolId: true,
      ticketReference: true,
      expiresAt: true,
      permissions: {
        where: { permission: { key: "branches.view" } },
        select: { scopes: true, branchId: true },
      },
    },
  });
  const permission = grant?.permissions[0];
  if (!grant || !permission) throw new AdminDenied();
  const ticket = await tx.supportTicket.findFirst({
    where: {
      ticketNumber: grant.ticketReference,
      schoolId: grant.schoolId,
      source: "SCHOOL_PORTAL",
      status: { notIn: ["CLOSED", "CANCELLED", "RESOLVED"] },
    },
    select: { branchId: true },
  });
  const scope = permission.branchId ? "BRANCH" : "SCHOOL";
  if (!ticket || ticket.branchId !== permission.branchId || !permission.scopes.includes(scope))
    throw new AdminDenied();
  const schoolId = grant.schoolId;
  const branchId = permission.branchId ?? undefined;
  const counts = await withSupportAccessTransaction(
    actor,
    { grantId: id, schoolId, scope, permissionKey: "branches.view", branchId },
    async (tenant) => {
      const where = { schoolId, ...(branchId ? { id: branchId } : {}) };
      return {
        active: await tenant.branch.count({ where: { ...where, isActive: true } }),
        inactive: await tenant.branch.count({ where: { ...where, isActive: false } }),
      };
    },
  );
  if (grant.expiresAt.getTime() <= Date.now()) throw new AdminDenied();
  return {
    title: grant.ticketReference + " · " + scope,
    expires: grant.expiresAt.getTime(),
    rows: [
      { key: "active", value: counts.active },
      { key: "inactive", value: counts.inactive },
    ],
  };
}

async function prepare(tx: Tx, actor: Actor, change: AdminDraft) {
  const audit = { actorId: actor.userId, platformMembershipId: actor.platformMembershipId };
  if (change.kind === "limits") {
    await requirePermission(tx, actor, "platform.configuration.manage");
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('platform-setting:' || ${budgetKey},0))`;
    const before = await budgetState(tx);
    const max = ceiling();
    if (
      before.version !== change.version ||
      Object.keys(max).some((k) => change.caps[k as keyof typeof max] > max[k as keyof typeof max])
    )
      throw new AdminDenied(409);
    return {
      label: "UTC",
      apply: async () => {
        const version = Number(before.version) + 1;
        await tx.platformSystemSetting.upsert({
          where: { key: budgetKey },
          create: { key: budgetKey, value: change.caps, updatedBy: actor.userId, version },
          update: { value: change.caps, updatedBy: actor.userId, version },
        });
        await tx.platformSystemSettingVersion.create({
          data: {
            key: budgetKey,
            version,
            value: change.caps,
            actorId: actor.userId,
            reason: "Reviewed assistant daily limits",
          },
        });
        await writePlatformAuditEvent(tx, audit, {
          action: "support.assistant.limits",
          entityType: "PlatformSystemSetting",
          entityId: budgetKey,
          metadata: { version, ...change.caps },
        });
      },
    };
  }
  if (change.kind === "article") {
    await requirePermission(tx, actor, "platform.knowledge_base.update");
    await requirePermission(tx, actor, "platform.knowledge_base.publish");
    const a = await publicArticle(tx, change.id);
    if (
      a.updatedAt.toISOString() !== change.version ||
      change.publish === (a.status === "PUBLISHED")
    )
      throw new AdminDenied(409);
    return {
      label: a.title,
      apply: async () => {
        const status = change.publish ? "PUBLISHED" : "IN_REVIEW";
        const saved = await tx.knowledgeBaseArticle.updateMany({
          where: {
            id: a.id,
            audience: "PUBLIC",
            archivedAt: null,
            status: a.status,
            updatedAt: a.updatedAt,
          },
          data: { status, publishedAt: change.publish ? new Date() : null },
        });
        if (saved.count !== 1) throw new AdminDenied(409);
        await writePlatformAuditEvent(tx, audit, {
          action: "support.assistant.article",
          entityType: "KnowledgeBaseArticle",
          entityId: a.id,
          metadata: { previous: a.status, status },
        });
      },
    };
  }
  await requirePermission(
    tx,
    actor,
    change.kind === "reply" ? "platform.support.reply" : "platform.support.grant_access",
  );
  const channel = change.kind === "reply" ? change.channel : "school";
  const t = await ticketDetail(tx, channel, change.id, "en");
  if (t.version !== change.version) throw new AdminDenied(409);
  if (change.kind === "grant") {
    if (!("schoolId" in t) || !t.schoolId) throw new AdminDenied();
    const { schoolId, branchId } = t;
    return {
      label: t.title + " · " + (branchId ? "BRANCH" : "SCHOOL") + " · branches.view",
      apply: async () => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${change.id},1))`;
        const existing = await tx.supportAccessGrant.findFirst({
          where: {
            schoolId,
            ticketReference: t.title,
            platformMembershipId: actor.platformMembershipId,
            status: { in: ["PENDING", "ACTIVE"] },
            revokedAt: null,
            expiresAt: { gt: new Date() },
            permissions: { some: { permission: { key: "branches.view" } } },
          },
          select: { id: true },
        });
        if (existing) throw new AdminDenied(409);
        await requestSupportAccess(actor, {
          schoolId,
          ticketReference: t.title,
          justification: change.reason,
          expiresAt: new Date(Date.now() + 1800000),
          permissions: [
            {
              permissionKey: "branches.view",
              scope: branchId ? "BRANCH" : "SCHOOL",
              branchId: branchId ?? undefined,
            },
          ],
        });
      },
    };
  }
  return {
    label: t.title,
    apply: async () => {
      if (change.channel === "visitor")
        await updateVisitorTicket(actor, change.id, {
          action: "REPLY",
          body: change.body,
          revision: Number(t.version),
          notify: false,
        });
      else await replyPlatformSupportTicket(actor, change.id, { body: change.body }, t.version);
    },
  };
}

export async function adminAssistant(input: z.infer<typeof adminRequest>) {
  const identity = await getVerifiedRequestSession();
  if (!identity || identity.authMode !== "COOKIE" || !identity.rawSessionToken)
    throw new AdminDenied(401);
  const { session: s, rawSessionToken } = identity;
  if (
    !s.platformMembershipId ||
    s.schoolId ||
    s.membershipId ||
    s.userStatus !== "ACTIVE" ||
    !s.twoFactorVerifiedAt
  )
    throw new AdminDenied(401);
  const now = Date.now();
  const deadline = Math.min(
    s.expiresAt.getTime(),
    s.absoluteExpiresAt.getTime(),
    s.twoFactorVerifiedAt.getTime() + 900000,
  );
  if (s.twoFactorVerifiedAt.getTime() > now || deadline <= now) throw new AdminDenied(401);
  if (!checkPublicRateLimit("admin-guide:" + s.sessionId, 60).allowed) throw new AdminDenied(429);
  const actor: Actor = {
    userId: s.userId,
    platformMembershipId: s.platformMembershipId,
    twoFactorVerifiedAt: s.twoFactorVerifiedAt,
  };
  if (adminContextKey(actor) !== input.scope || (await getPlatformProfile(actor)).role !== "Admin")
    throw new AdminDenied();
  if (input.action === "gemini") {
    await platformTx(actor, async (tx) => {
      await requirePermission(tx, actor, "platform.support.view");
    });
    return workspaceAnswer(input);
  }
  return platformTx(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.support.view");
    if (input.action === "read") {
      const { topic, id, page, language } = input;
      if (topic === "report") await requirePermission(tx, actor, "platform.support.view_analytics");
      if (topic === "grants") await requirePermission(tx, actor, "platform.support.grant_access");
      if (topic === "knowledge")
        await requirePermission(tx, actor, "platform.knowledge_base.update");
      if (topic === "budget") await requirePermission(tx, actor, "platform.configuration.manage");
      if ((topic === "visitor" || topic === "school") && id)
        await requirePermission(tx, actor, "platform.support.reply");
      const result =
        topic === "grants" && id
          ? await inspect(tx, actor, id)
          : await adminView(tx, topic, page, id, language, actor.platformMembershipId);
      return {
        ...result,
        checked: new Date().toISOString(),
        expires: Math.min(
          deadline,
          result.expires ?? Infinity,
          Date.now() + (result.draft ? 300000 : 60000),
        ),
      };
    }
    const change = await prepare(tx, actor, input.draft);
    const expires =
      input.action === "review" ? Math.min(deadline, Date.now() + 300000) : input.expires;
    if (expires <= Date.now() || expires > deadline) throw new AdminDenied(409);
    const signature = createHmac("sha256", rawSessionToken)
      .update(
        JSON.stringify(["admin-v1", s.sessionId, input.scope, change.label, input.draft, expires]),
      )
      .digest("hex");
    if (input.action === "review")
      return { draft: input.draft, label: change.label, expires, signature };
    if (!timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(input.signature, "hex")))
      throw new AdminDenied();
    await change.apply();
    return { saved: true };
  });
}
