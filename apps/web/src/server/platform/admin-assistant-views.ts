import "server-only";
import type { Prisma } from "@arclivo/database/client";
import type {
  AdminTopic,
  AdminView,
  Channel,
  Caps,
} from "@/features/marketing/product-assistant/admin-guide";
import { replySuggestion } from "@/features/marketing/product-assistant/admin-guide";
import {
  answerPublicProductQuestion,
  detectGuideLanguage,
} from "@/features/marketing/product-assistant/assistant-engine";
import { budgetKey, ceiling, effectiveLimits } from "@/server/marketing/assistant-budgets";
import { visitorReport } from "@/server/marketing/visitor-usage.service";
import { visitorControls } from "@/server/marketing/visitor-controls";
import type { GuideLanguage } from "@/features/marketing/product-assistant/support-topics";

type Tx = Prisma.TransactionClient;
export class AdminDenied extends Error {
  constructor(readonly status = 403) {
    super("Admin tool unavailable");
  }
}
const open = {
  notIn: ["CLOSED", "RESOLVED", "CANCELLED"] as ("CLOSED" | "RESOLVED" | "CANCELLED")[],
};
const visitorPending = () => ({
  status: { in: ["NEW", "IN_PROGRESS"] },
  createdAt: { gt: new Date(Date.now() - 86400000) },
});
const pageSize = 12;
// Resolve the latest public author in SQL so a customer follow-up is counted
// even after the original ticket received a first response.
async function schoolQueue(tx: Tx, page: number) {
  return tx.$queryRaw<{ id: string; ticketNumber: string; priority: string; total: number }[]>`
 SELECT t.id,t.ticket_number AS "ticketNumber",t.priority::text AS priority,count(*) OVER()::int AS total
 FROM support_tickets t
 WHERE t.source='SCHOOL_PORTAL' AND t.status NOT IN ('CLOSED','RESOLVED','CANCELLED','WAITING_FOR_CUSTOMER')
 AND (t.status='REOPENED' OR coalesce((SELECT m.author_type::text FROM ticket_messages m
 WHERE m.ticket_id=t.id AND m.visibility='PUBLIC' ORDER BY m.created_at DESC,m.id DESC LIMIT 1),'CUSTOMER')='CUSTOMER')
 ORDER BY t.last_activity_at,t.id LIMIT ${pageSize + 1} OFFSET ${page * pageSize}`;
}
// Match only against reviewed local material. Do not concatenate customer
// text, staff notes or a previous ticket into an outgoing suggestion.
export function suggestAdminReply(message: string, language: GuideLanguage) {
  if (message.length <= 300 && /\bhow\b|kaise|कैसे|\berror\s*\d{3}/i.test(message)) {
    const result = answerPublicProductQuestion(message);
    const source = result.citations.find((c) => c.href.startsWith("/help/"));
    const body = result.answer[language];
    if (
      result.sourceReview &&
      result.topicId &&
      !result.blockedPromptInjection &&
      source &&
      body.length <= 1500
    )
      return { body, source: { label: source.label, href: source.href } };
  }
  return { body: replySuggestion(message, language), source: undefined };
}
export async function ticketDetail(tx: Tx, channel: Channel, id: string, language: GuideLanguage) {
  if (channel === "visitor") {
    const v = await tx.visitorSupportTicket.findFirst({
      where: { id, ...visitorPending() },
      select: {
        ticketNumber: true,
        revision: true,
        message: true,
        language: true,
        department: true,
        messages: {
          where: { authorMembershipId: null },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 1,
          select: { body: true },
        },
      },
    });
    if (!v || visitorControls().mode === "faq") throw new AdminDenied(409);
    const detail = v.messages[0]?.body ?? v.message;
    const lang =
      v.language === "en" || v.language === "hi" || v.language === "hinglish"
        ? v.language
        : language;
    return {
      title: v.ticketNumber,
      detail,
      version: String(v.revision),
      ...suggestAdminReply(detail, lang),
    };
  }
  const s = await tx.supportTicket.findFirst({
    where: { id, source: "SCHOOL_PORTAL", status: open },
    select: {
      ticketNumber: true,
      schoolId: true,
      branchId: true,
      updatedAt: true,
      description: true,
      messages: {
        where: { visibility: "PUBLIC" },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 1,
        select: { body: true, authorType: true },
      },
      status: true,
    },
  });
  if (
    !s ||
    s.status === "WAITING_FOR_CUSTOMER" ||
    (s.status !== "REOPENED" && s.messages[0] && s.messages[0].authorType !== "CUSTOMER")
  )
    throw new AdminDenied(409);
  const detail = (
    s.messages[0]?.authorType === "CUSTOMER" ? s.messages[0].body : s.description
  ).slice(0, 20000);
  return {
    title: s.ticketNumber,
    detail,
    version: s.updatedAt.toISOString(),
    ...suggestAdminReply(detail, detectGuideLanguage(detail, language)),
    schoolId: s.schoolId,
    branchId: s.branchId,
  };
}
export async function budgetState(tx: Tx) {
  const row = await tx.platformSystemSetting.findUnique({
    where: { key: budgetKey },
    select: { version: true, value: true },
  });
  return { version: String(row?.version ?? 0), caps: effectiveLimits(row ? row.value : null) };
}
export async function publicArticle(tx: Tx, id: string) {
  const a = await tx.knowledgeBaseArticle.findFirst({
    where: {
      id,
      audience: "PUBLIC",
      archivedAt: null,
      status: { in: ["DRAFT", "IN_REVIEW", "PUBLISHED"] },
    },
    select: { id: true, title: true, summary: true, content: true, status: true, updatedAt: true },
  });
  if (!a) throw new AdminDenied(409);
  return a;
}
export async function adminView(
  tx: Tx,
  topic: AdminTopic,
  page: number,
  id: string | undefined,
  lang: GuideLanguage,
  membershipId: string,
): Promise<AdminView> {
  const skip = page * pageSize;
  if (topic === "queue") {
    const school = await tx.supportTicket.count({
      where: { source: "SCHOOL_PORTAL", status: open },
    });
    const platform = await tx.supportTicket.count({ where: { source: "PLATFORM", status: open } });
    const escalated = await tx.supportTicket.count({
      where: { source: "SCHOOL_PORTAL", status: "ESCALATED" },
    });
    const visitor = await tx.visitorSupportTicket.count({
      where: { status: { notIn: ["CLOSED", "RESOLVED"] } },
    });
    const pending = await tx.visitorSupportTicket.count({ where: visitorPending() });
    const waiting = (await schoolQueue(tx, 0))[0]?.total ?? 0;
    return {
      rows: [
        { key: "school", value: school },
        { key: "schoolPending", value: waiting },
        { key: "escalated", value: escalated },
        { key: "visitor", value: visitor },
        { key: "visitorPending", value: pending },
        { key: "platform", value: platform },
      ],
    };
  }
  if (topic === "report") {
    const { summary } = await visitorReport(tx);
    if (!summary) throw new AdminDenied();
    const ratings = await tx.ticketFeedback.aggregate({
      _avg: { rating: true },
      _count: { _all: true },
    });
    const votes = await tx.$queryRaw<NonNullable<AdminView["votes"]>>`
 SELECT language,department,outcome,sum(total)::int AS total FROM assistant_feedback_daily
 WHERE day BETWEEN (now() AT TIME ZONE 'UTC')::date-6 AND (now() AT TIME ZONE 'UTC')::date
 GROUP BY language,department,outcome ORDER BY total DESC,language,department,outcome`;
    return {
      rows: [
        { key: "received", value: summary.received },
        { key: "answered", value: summary.answered },
        { key: "closed", value: summary.closed },
        { key: "expired", value: summary.expired },
        { key: "failed", value: summary.failed },
        { key: "votes", value: ratings._count._all },
        { key: "rating", value: ratings._avg.rating?.toFixed(2) ?? "—" },
      ],
      votes,
    };
  }
  if (topic === "budget") {
    const state = await budgetState(tx);
    const { budgets } = await visitorReport(tx);
    const used: Caps = { tickets: 0, notices: 0, preview: 0 };
    for (const b of budgets) used[b.key] = b.used;
    const prior =
      Number(state.version) > 1
        ? await tx.platformSystemSettingVersion.findFirst({
            where: { key: budgetKey, version: Number(state.version) - 1 },
            select: { value: true },
          })
        : null;
    return {
      draft: { kind: "limits", ...state },
      limits: {
        max: ceiling(),
        used,
        previous: prior
          ? effectiveLimits(prior.value)
          : state.version === "1"
            ? ceiling()
            : undefined,
      },
    };
  }
  if (topic === "knowledge") {
    if (id) {
      const a = await publicArticle(tx, id);
      return {
        title: a.title,
        detail: a.summary + "\n\n" + a.content,
        draft: {
          kind: "article",
          id,
          version: a.updatedAt.toISOString(),
          publish: a.status !== "PUBLISHED",
        },
      };
    }
    const rows = await tx.knowledgeBaseArticle.findMany({
      where: {
        audience: "PUBLIC",
        archivedAt: null,
        status: { in: ["DRAFT", "IN_REVIEW", "PUBLISHED"] },
      },
      select: { id: true, title: true, status: true },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip,
      take: pageSize + 1,
    });
    return {
      items: rows.slice(0, pageSize).map((a) => ({ id: a.id, title: a.title, caption: a.status })),
      more: rows.length > pageSize,
    };
  }
  if (topic === "grants") {
    const rows = await tx.supportAccessGrant.findMany({
      where: {
        platformMembershipId: membershipId,
        workflowVersion: 2,
        status: { in: ["PENDING", "ACTIVE"] },
        revokedAt: null,
        expiresAt: { gt: new Date() },
        permissions: { some: { permission: { key: "branches.view" } } },
      },
      select: { id: true, ticketReference: true, status: true, expiresAt: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take: pageSize + 1,
    });
    return {
      items: rows.slice(0, pageSize).map((g) => ({
        id: g.id,
        title: g.ticketReference,
        caption: g.status + " · " + g.expiresAt.toISOString(),
        disabled: g.status !== "ACTIVE",
      })),
      more: rows.length > pageSize,
    };
  }
  if (id) {
    const t = await ticketDetail(tx, topic, id, lang);
    return {
      title: t.title,
      detail: t.detail,
      source: t.source,
      draft: { kind: "reply", channel: topic, id, version: t.version, body: t.body },
    };
  }
  if (topic === "visitor") {
    const rows = await tx.visitorSupportTicket.findMany({
      where: visitorPending(),
      select: { id: true, ticketNumber: true, department: true, language: true },
      orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
      skip,
      take: pageSize + 1,
    });
    return {
      items: rows.slice(0, pageSize).map((v) => ({
        id: v.id,
        title: v.ticketNumber,
        caption: v.department + " · " + v.language,
      })),
      more: rows.length > pageSize,
    };
  }
  const rows = await schoolQueue(tx, page);
  return {
    items: rows
      .slice(0, pageSize)
      .map((s) => ({ id: s.id, title: s.ticketNumber, caption: s.priority })),
    more: rows.length > pageSize,
  };
}
