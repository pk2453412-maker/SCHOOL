import "server-only";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { companyTransaction, hasCompanyPermission } from "./company-access";
import { PlatformReportingError } from "./platform-reporting.service";

const filters = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  category: z.string().trim().regex(/^[a-z][a-z0-9_]{0,39}$/).optional(),
  school: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(0).max(10_000).default(0),
}).strict().refine((value) => !value.from || !value.to || value.from <= value.to, "Choose a valid date range.");

type ActivityItem = {
  id: string; action: string; actor: string | null; entityType: string; entityId: string | null;
  schoolId: string | null; schoolName: string | null; date: string; status: string;
};

export function getCompanyActivity(actor: VerifiedPlatformActor, input: unknown, exported = false) {
  const parsed = filters.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("The activity filters are invalid.", "INVALID_INPUT");
  const { from, to, category, school, q, page } = parsed.data;
  const size = exported ? 5000 : 30;
  return companyTransaction(actor, exported ? "platform.activity.export" : "platform.activity.view", async (tx) => {
    if (exported && !await hasCompanyPermission(tx, actor, "platform.activity.view")) {
      throw new PlatformReportingError("Activity history is not authorized.", "FORBIDDEN");
    }
    if (school) await tx.$queryRaw`SELECT set_config('app.current_platform_school_id', ${school}, true),
      set_config('app.current_school_id', ${school}, true)`;
    const [result] = await tx.$queryRaw<Array<{ items: ActivityItem[]; total: number }>>`
      WITH base AS (
        SELECT a.id::text, a.action, a.actor_id, a.entity_type, a.entity_id, a.created_at, NULL::uuid AS linked_school_id
        FROM audit_logs a WHERE a.school_id IS NULL AND a.action <> 'platform.automation.viewed'
        UNION ALL
        SELECT a.id, a.action, a.actor_id, a.entity_type, a.entity_id, a.created_at, ${school ?? null}::uuid
        FROM public.company_selected_school_audit(${school ?? null}::uuid) a
        UNION ALL
        SELECT h.id::text, 'roles.' || lower(h.action), m.user_id, 'PlatformRoleAssignment', h.platform_assignment_id::text, h.created_at, NULL::uuid AS linked_school_id
        FROM role_assignment_history h LEFT JOIN platform_memberships m ON m.id = h.actor_platform_membership_id
        WHERE h.school_id IS NULL AND h.platform_assignment_id IS NOT NULL
        UNION ALL
        SELECT h.id::text, CASE WHEN h.changes ? 'invitationId' THEN 'school.account.invitation.accepted' ELSE 'roles.' || lower(h.action) END,
          m.user_id, 'SchoolRoleAssignment', h.school_assignment_id::text, h.created_at, h.school_id
        FROM role_assignment_history h LEFT JOIN platform_memberships m ON m.id = h.actor_platform_membership_id
        WHERE h.school_id = ${school ?? null}::uuid AND h.actor_platform_membership_id IS NOT NULL AND h.changes ? 'invitationId'
      ), filtered AS (
        SELECT b.*, u.display_name AS actor, s.id AS school_id, s.name AS school_name
        FROM base b LEFT JOIN users u ON u.id = b.actor_id
        LEFT JOIN schools s ON s.id = coalesce(b.linked_school_id, CASE
          WHEN b.entity_type = 'School' THEN CASE WHEN b.entity_id ~ '^[0-9a-f-]{36}$' AND b.entity_id ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' THEN b.entity_id::uuid END
          WHEN b.entity_type = 'SchoolSubscription' THEN (SELECT school_id FROM school_subscriptions WHERE id::text = b.entity_id)
          WHEN b.entity_type = 'BillingInvoice' THEN (SELECT school_id FROM billing_invoices WHERE id::text = b.entity_id)
          WHEN b.entity_type = 'BillingPayment' THEN (SELECT school_id FROM billing_payments WHERE id::text = b.entity_id)
          WHEN b.entity_type = 'BillingRefund' THEN (SELECT school_id FROM billing_refunds WHERE id::text = b.entity_id)
          WHEN b.entity_type = 'SupportTicket' THEN (SELECT school_id FROM support_tickets WHERE id::text = b.entity_id)
          WHEN b.entity_type = 'Branch' THEN (SELECT school_id FROM public.company_selected_school_branch(${school ?? null}::uuid, b.entity_id))
          WHEN b.entity_type = 'Domain' THEN (SELECT school_id FROM domains WHERE id::text = b.entity_id)
          WHEN b.entity_type = 'SchoolApplicationRelease' THEN (SELECT school_id FROM school_application_releases WHERE id::text = b.entity_id)
        END)
        WHERE (${from ?? null}::date IS NULL OR b.created_at >= (${from ?? null}::date::timestamp AT TIME ZONE 'UTC'))
          AND (${to ?? null}::date IS NULL OR b.created_at < ((${to ?? null}::date + 1)::timestamp AT TIME ZONE 'UTC'))
          AND (${category ?? null}::text IS NULL OR split_part(b.action, '.', 1) = ${category ?? null})
          AND (${school ?? null}::uuid IS NULL OR s.id = ${school ?? null}::uuid)
          AND (${q ?? null}::text IS NULL OR strpos(lower(concat_ws(' ', b.action, b.entity_type, b.entity_id, u.display_name, s.name)), lower(${q ?? null})) > 0)
      )
      SELECT (SELECT count(*)::int FROM filtered) AS total,
        COALESCE((SELECT jsonb_agg(jsonb_build_object('id', id, 'action', action, 'actor', actor,
          'entityType', entity_type, 'entityId', entity_id, 'schoolId', school_id, 'schoolName', school_name, 'date', created_at,
          'status', CASE
            WHEN action LIKE '%.approved' THEN 'Approved'
            WHEN action LIKE '%.revoked' THEN 'Revoked'
            WHEN action LIKE '%.assigned' THEN 'Assigned'
            WHEN action LIKE '%.resolved' THEN 'Resolved'
            WHEN action LIKE '%.published' THEN 'Published'
            ELSE 'Recorded'
          END)
          ORDER BY created_at DESC, id DESC)
          FROM (SELECT * FROM filtered ORDER BY created_at DESC, id DESC LIMIT ${size} OFFSET ${exported ? 0 : page * size}) paged
        ), '[]'::jsonb) AS items
    `;
    return { items: result?.items ?? [], total: result?.total ?? 0, size, page };
  });
}

export function companyActivityCsv(items: ActivityItem[]) {
  const cell = (value: string | null) => {
    const safe = value && /^[\s]*[=+\-@\t\r\n]/.test(value) ? "'" + value : value ?? "";
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return [
    "Timestamp (UTC),Actor,Action,Status,Record type,Record reference,School ID,School",
    ...items.map((row) => [new Date(row.date).toISOString(), row.actor, row.action, row.status, row.entityType, row.entityId, row.schoolId, row.schoolName].map(cell).join(",")),
  ].join("\r\n");
}
