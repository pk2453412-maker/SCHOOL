import "server-only";
import { z } from "zod";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { hasPlatformPermission, platformTx, SalesCrmError } from "./sales-crm.service";

const directoryFilters = z.object({ q: z.string().trim().max(120).optional(), page: z.number().int().min(0).max(10000).default(0), pageSize: z.number().int().min(1).max(50).default(25) }).strict();

export async function listSalesPartnerDirectory(actor: VerifiedPlatformActor, rawFilters: unknown = {}) {
  const parsed = directoryFilters.safeParse(rawFilters);
  if (!parsed.success) throw new SalesCrmError("Partner directory filters are invalid.", 400, "INVALID_INPUT");
  const { q, page, pageSize } = parsed.data;
  return platformTx(actor, async (tx) => {
    if (!await hasPlatformPermission(tx, actor, "platform.sales.leads.assign")) {
      throw new SalesCrmError("Partner directory access is forbidden.", 403, "FORBIDDEN");
    }
    const search = q?.trim() || null;
    const items = await tx.$queryRaw<Array<{
      user_id: string; partner_id: string; display_name: string; email: string | null; phone: string | null;
      state: string | null; district: string | null; city: string | null; status: string; role_active: boolean;
      attributed_schools: bigint; total_count: bigint;
    }>>`SELECT p.user_id, p.partner_id, u.display_name, u.email, u.phone, p.state, p.district, p.city, p.status,
      EXISTS (SELECT 1 FROM platform_memberships m JOIN platform_role_assignments a ON a.membership_id = m.id
        JOIN roles r ON r.id = a.role_id WHERE u.status = 'ACTIVE' AND m.user_id = p.user_id AND m.status = 'ACTIVE'
        AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
        AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system AND r.is_active AND r.archived_at IS NULL) AS role_active,
      public.sales_partner_attributed_school_count(p.user_id) AS attributed_schools,
      count(*) OVER () AS total_count
      FROM sales_partner_profiles p JOIN users u ON u.id = p.user_id
      WHERE (${search}::text IS NULL OR position(lower(${search}) IN lower(concat_ws(' ', p.partner_id, u.display_name, u.email, u.phone, p.city, p.district, p.state))) > 0)
      ORDER BY p.partner_id OFFSET ${page * pageSize} LIMIT ${pageSize}`;
    return {
      items: items.map((row) => ({
        userId: row.user_id, partnerId: row.partner_id, displayName: row.display_name, email: row.email,
        phone: row.phone, state: row.state, district: row.district, city: row.city, status: row.status,
        roleActive: row.role_active, attributedSchools: Number(row.attributed_schools),
      })),
      total: Number(items[0]?.total_count ?? 0n), page, pageSize,
    };
  });
}
