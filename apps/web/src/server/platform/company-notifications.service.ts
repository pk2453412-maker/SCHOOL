import "server-only";
import { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { notificationCategories, type CompanyNotice, type CompanyNoticeFeed } from "@/features/platform/company-notification-types";
import { companyTransaction, hasCompanyPermission } from "./company-access";
import { PlatformReportingError } from "./platform-reporting.service";

const noticeFilter = z.object({
  category: z.enum(Object.keys(notificationCategories) as [keyof typeof notificationCategories, ...(keyof typeof notificationCategories)[]]).optional(),
  priority: z.enum(["urgent", "high", "normal"]).optional(),
  page: z.coerce.number().int().min(0).max(10_000).default(0),
  pageSize: z.coerce.number().int().min(1).max(50).default(25),
}).strict();

const readRequest = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("one"), id: z.string().min(3).max(160).regex(/^[a-z0-9:-]+$/) }).strict(),
  z.object({ mode: z.literal("all") }).strict(),
]);

async function feedQuery(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor, membershipId: string) {
  const permissions = [
    "platform.schools.view", "platform.subscriptions.view", "platform.billing.payments.view",
    "platform.billing.invoices.view", "platform.billing.refunds.request", "platform.support.view",
    "platform.websites.view", "platform.mobile_apps.view", "platform.incidents.manage", "platform.automation.view", "platform.announcements.publish",
  ];
  const [school, subscriptions, payments, invoices, refunds, support, websites, apps, incidents, automation, announcements] =
    await Promise.all(permissions.map((key) => hasCompanyPermission(tx, actor, key)));
  return Prisma.sql`
    WITH events AS (
      SELECT 'school:' || s.id AS id, 'schools' AS category,
        'normal' AS priority, 'School registered' AS title, s.name AS subject, s.created_at AS occurred_at,
        '/admin/schools/' || s.id AS href
      FROM schools s WHERE ${school}
      UNION ALL
      SELECT 'activation:' || s.id, 'schools', 'high', 'School awaiting activation', s.name, s.created_at,
        '/admin/schools/' || s.id FROM schools s WHERE ${school} AND s.status = 'PENDING'
      UNION ALL
      SELECT 'expiry:' || s.id || ':' || (s.renewal_at AT TIME ZONE 'UTC')::date, 'subscriptions', 'high',
        'Subscription renewal due', k.name, s.renewal_at, '/admin/subscriptions?record=' || s.id
      FROM school_subscriptions s JOIN schools k ON k.id = s.school_id
      WHERE ${subscriptions} AND s.status IN ('ACTIVE', 'TRIALING', 'PAST_DUE', 'GRACE_PERIOD', 'EXPIRED')
        AND s.renewal_at >= CURRENT_TIMESTAMP - interval '30 days' AND s.renewal_at < CURRENT_TIMESTAMP + interval '7 days'
      UNION ALL
      SELECT 'payment:' || p.id, 'payments', 'normal', 'Payment captured', s.name, p.captured_at,
        '/admin/billing/payments?record=' || p.id
      FROM billing_payments p JOIN schools s ON s.id = p.school_id
      WHERE ${payments} AND p.status IN ('CAPTURED', 'REFUNDED', 'REVERSED') AND p.captured_at IS NOT NULL
      UNION ALL
      SELECT 'invoice:' || i.id, 'invoices', 'high', 'Invoice past due', i.invoice_number, i.due_date,
        '/admin/billing/invoices?record=' || i.id
      FROM billing_invoices i WHERE ${invoices} AND i.status IN ('ISSUED', 'PARTIALLY_PAID', 'OVERDUE')
        AND i.due_date < CURRENT_TIMESTAMP AND i.total_minor::numeric > i.paid_minor::numeric
      UNION ALL
      SELECT 'refund:' || r.id, 'refunds', 'high', 'Refund requested', s.name, r.created_at,
        '/admin/billing/refunds?record=' || r.id
      FROM billing_refunds r JOIN schools s ON s.id = r.school_id WHERE ${refunds}
      UNION ALL
      SELECT 'ticket:' || t.id, 'support', CASE WHEN t.priority IN ('URGENT', 'CRITICAL') THEN 'urgent' WHEN t.priority = 'HIGH' THEN 'high' ELSE 'normal' END,
        'Support ticket received', t.ticket_number, t.created_at, '/admin/support/tickets/' || t.id
      FROM support_tickets t WHERE ${support}
      UNION ALL
      SELECT 'publication:' || w.id, 'websites', 'normal', 'Website publication requested', s.name, w.created_at,
        '/admin/websites/' || w.website_id || '/approvals'
      FROM website_publication_approvals w JOIN schools s ON s.id = w.school_id WHERE ${websites}
      UNION ALL
      SELECT 'build:' || b.id || ':' || b.status::text, 'applications', CASE WHEN b.status = 'FAILED' THEN 'high' ELSE 'normal' END,
        CASE WHEN b.status = 'FAILED' THEN 'School app build failed' ELSE 'School app build completed' END,
        s.name, COALESCE(b.completed_at, b.updated_at), '/admin/mobile-apps/' || b.application_id || '/builds'
      FROM application_build_jobs b JOIN schools s ON s.id = b.school_id WHERE ${apps} AND b.status IN ('FAILED', 'COMPLETED')
      UNION ALL
      SELECT 'release:' || history.id, 'applications', 'high', 'Application release submitted for approval',
        r.release_identifier, history.created_at, '/admin/mobile-apps/releases/' || r.id
      FROM application_release_history history JOIN school_application_releases r ON r.id = history.release_id
      WHERE ${apps} AND history.to_status = 'PENDING_APPROVAL'
      UNION ALL
      SELECT 'incident:' || i.id, 'incidents', CASE WHEN i.severity = 'CRITICAL' THEN 'urgent' ELSE 'high' END,
        'Platform incident reported', i.title, i.detected_at, '/admin/support/incidents'
      FROM platform_incidents i WHERE ${incidents}
      UNION ALL
      SELECT 'announcement:' || a.id, 'announcements',
        CASE WHEN a.priority = 'URGENT' THEN 'urgent' WHEN a.priority = 'HIGH' THEN 'high' ELSE 'normal' END,
        'Company announcement published', a.title, a.published_at, '/admin/announcements#' || a.id
      FROM platform_announcements a WHERE ${announcements} AND a.status = 'PUBLISHED'
        AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
        AND EXISTS (SELECT 1 FROM platform_announcement_audiences d WHERE d.announcement_id = a.id AND d.audience_type = 'COMPANY_ADMIN')
      UNION ALL
      SELECT 'automation:' || f.id, 'automation', 'high', 'Automation execution failed', f.school, f.created_at,
        '/admin/automation/workers#failed-jobs'
      FROM public.company_automation_failures(CURRENT_TIMESTAMP - interval '90 days', false, 10000) f WHERE ${automation}
    ), feed AS (
      SELECT e.*, (r.event_id IS NOT NULL) AS read
      FROM events e
      LEFT JOIN company_admin_notification_reads r ON r.event_id = e.id AND r.membership_id = ${membershipId}::uuid
      WHERE e.occurred_at >= CURRENT_TIMESTAMP - interval '90 days' AND e.occurred_at IS NOT NULL
        AND NOT COALESCE((
          SELECT p.preferences->'preferences'->'mutedCategories' ? e.category
          FROM company_admin_preferences p WHERE p.membership_id = ${membershipId}::uuid
        ), false)
    )
  `;
}

export function listCompanyNotices(actor: VerifiedPlatformActor, input: unknown): Promise<CompanyNoticeFeed> {
  const parsed = noticeFilter.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("The notification filters are invalid.", "INVALID_INPUT");
  const { category, priority, page, pageSize } = parsed.data;
  return companyTransaction(actor, "platform.notifications.view", async (tx, membershipId) => {
    const base = await feedQuery(tx, actor, membershipId);
    const [row] = await tx.$queryRaw<Array<{ items: CompanyNotice[]; unread: number; total: number }>>(Prisma.sql`
      ${base}, filtered AS (
        SELECT * FROM feed WHERE (${category ?? null}::text IS NULL OR category = ${category ?? null})
          AND (${priority ?? null}::text IS NULL OR priority = ${priority ?? null})
      )
      SELECT (SELECT count(*)::int FROM feed WHERE NOT read) AS unread,
        (SELECT count(*)::int FROM filtered) AS total,
        COALESCE((
          SELECT jsonb_agg(jsonb_build_object('id', id, 'category', category, 'priority', priority,
            'title', title, 'subject', subject, 'occurredAt', occurred_at, 'href', href, 'read', read)
            ORDER BY occurred_at DESC, id DESC) FROM (
            SELECT * FROM filtered ORDER BY occurred_at DESC, id DESC LIMIT ${pageSize} OFFSET ${page * pageSize}
          ) paged
        ), '[]'::jsonb) AS items
    `);
    return { items: row?.items ?? [], total: row?.total ?? 0, unread: row?.unread ?? 0, page, pageSize };
  });
}

export function readCompanyNotices(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = readRequest.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("Choose a valid notification.", "INVALID_INPUT");
  const id = parsed.data.mode === "one" ? parsed.data.id : null;
  return companyTransaction(actor, "platform.notifications.view", async (tx, membershipId) => {
    const base = await feedQuery(tx, actor, membershipId);
    const updated = await tx.$executeRaw(Prisma.sql`
      ${base}
      INSERT INTO company_admin_notification_reads (membership_id, event_id)
      SELECT ${membershipId}::uuid, id FROM feed WHERE NOT read AND (${id}::text IS NULL OR feed.id = ${id})
      ON CONFLICT (membership_id, event_id) DO NOTHING
    `);
    return { updated };
  });
}
