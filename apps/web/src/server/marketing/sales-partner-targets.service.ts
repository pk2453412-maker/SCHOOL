import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { hasPlatformPermission, platformTx, SalesCrmError } from "./sales-crm.service";

const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;
const targetInput = z.object({
  partnerUserId: z.uuid(),
  month: z.string().regex(monthPattern),
  leadsTarget: z.number().int().min(0).max(1_000_000),
  completedDemosTarget: z.number().int().min(0).max(1_000_000),
  convertedSchoolsTarget: z.number().int().min(0).max(1_000_000),
}).strict();

function currentIndiaMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: "Asia/Kolkata" }).formatToParts(new Date());
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}`;
}

function indiaMonthBounds(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const nextMonthYear = monthNumber === 12 ? year + 1 : year;
  const nextMonthNumber = monthNumber === 12 ? 1 : monthNumber + 1;
  const from = new Date(`${month}-01T00:00:00+05:30`);
  const to = new Date(`${nextMonthYear}-${String(nextMonthNumber).padStart(2, "0")}-01T00:00:00+05:30`);
  return { periodDate: `${month}-01`, from, to };
}

async function requirePartnerAdmin(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor) {
  if (!await hasPlatformPermission(tx, actor, "platform.sales.leads.assign")) {
    throw new SalesCrmError("Sales Partner target management is forbidden.", 403, "FORBIDDEN");
  }
}

async function requireActivePartner(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor) {
  if (!await hasPlatformPermission(tx, actor, "platform.sales.leads.view")) {
    throw new SalesCrmError("Sales Partner performance access is forbidden.", 403, "FORBIDDEN");
  }
  const [profile] = await tx.$queryRaw<Array<{ status: string }>>`
    SELECT status FROM sales_partner_profiles WHERE user_id = ${actor.userId}::uuid`;
  if (profile?.status !== "ACTIVE") throw new SalesCrmError("An active Sales Partner account is required.", 403, "FORBIDDEN");
}

export async function listSalesPartnerTargets(actor: VerifiedPlatformActor, requestedMonth?: string | null) {
  const month = requestedMonth || currentIndiaMonth();
  if (!monthPattern.test(month)) throw new SalesCrmError("Choose a valid target month.", 400, "INVALID_INPUT");
  const { periodDate } = indiaMonthBounds(month);
  return platformTx(actor, async (tx) => {
    await requirePartnerAdmin(tx, actor);
    const rows = await tx.$queryRaw<Array<{
      user_id: string; partner_id: string; display_name: string; city: string | null; district: string | null; state: string | null;
      leads_target: number; completed_demos_target: number; converted_schools_target: number;
    }>>`
      SELECT p.user_id, p.partner_id, u.display_name, p.city, p.district, p.state,
        COALESCE(t.leads_target, 0) AS leads_target,
        COALESCE(t.completed_demos_target, 0) AS completed_demos_target,
        COALESCE(t.converted_schools_target, 0) AS converted_schools_target
      FROM sales_partner_profiles p
      JOIN users u ON u.id = p.user_id
      LEFT JOIN sales_partner_targets t ON t.partner_user_id = p.user_id AND t.period_start = ${periodDate}::date
      WHERE p.status = 'ACTIVE' AND EXISTS (
        SELECT 1 FROM platform_memberships m JOIN platform_role_assignments a ON a.membership_id = m.id
        JOIN roles r ON r.id = a.role_id WHERE m.user_id = p.user_id AND m.status = 'ACTIVE'
          AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
          AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system AND r.is_active AND r.archived_at IS NULL
      ) ORDER BY p.partner_id`;
    return { month, items: rows.map((row) => ({
      partnerUserId: row.user_id, partnerId: row.partner_id, displayName: row.display_name,
      territory: [row.city, row.district, row.state].filter(Boolean).join(", "),
      leadsTarget: row.leads_target, completedDemosTarget: row.completed_demos_target,
      convertedSchoolsTarget: row.converted_schools_target,
    })) };
  });
}

export async function saveSalesPartnerTarget(actor: VerifiedPlatformActor, rawInput: unknown) {
  const parsed = targetInput.safeParse(rawInput);
  if (!parsed.success) throw new SalesCrmError("Enter a valid partner and monthly target values.", 400, "INVALID_INPUT");
  if (!actor.platformMembershipId) throw new SalesCrmError("A platform membership is required.", 403, "FORBIDDEN");
  const input = parsed.data;
  const { periodDate } = indiaMonthBounds(input.month);
  return platformTx(actor, async (tx) => {
    await requirePartnerAdmin(tx, actor);
    const [partner] = await tx.$queryRaw<Array<{ user_id: string }>>`
      SELECT p.user_id FROM sales_partner_profiles p WHERE p.user_id = ${input.partnerUserId}::uuid AND p.status = 'ACTIVE'
        AND EXISTS (SELECT 1 FROM platform_memberships m JOIN platform_role_assignments a ON a.membership_id = m.id
          JOIN roles r ON r.id = a.role_id WHERE m.user_id = p.user_id AND m.status = 'ACTIVE'
            AND a.status = 'ACTIVE' AND a.starts_at <= CURRENT_TIMESTAMP AND (a.expires_at IS NULL OR a.expires_at > CURRENT_TIMESTAMP)
            AND r.context = 'PLATFORM' AND r.key = 'SALES_EXECUTIVE' AND r.is_system AND r.is_active AND r.archived_at IS NULL)`;
    if (!partner) throw new SalesCrmError("That active Sales Partner is unavailable.", 404, "NOT_FOUND");
    const [saved] = await tx.$queryRaw<Array<{ id: string; updated_at: Date }>>`
      INSERT INTO sales_partner_targets (
        id, partner_user_id, period_start, leads_target, completed_demos_target,
        converted_schools_target, assigned_by_membership_id
      ) VALUES (
        ${randomUUID()}::uuid, ${input.partnerUserId}::uuid, ${periodDate}::date, ${input.leadsTarget},
        ${input.completedDemosTarget}, ${input.convertedSchoolsTarget}, ${actor.platformMembershipId}::uuid
      ) ON CONFLICT (partner_user_id, period_start) DO UPDATE SET
        leads_target = EXCLUDED.leads_target,
        completed_demos_target = EXCLUDED.completed_demos_target,
        converted_schools_target = EXCLUDED.converted_schools_target,
        assigned_by_membership_id = EXCLUDED.assigned_by_membership_id,
        updated_at = CURRENT_TIMESTAMP
      RETURNING id, updated_at`;
    if (!saved) throw new SalesCrmError("The monthly target could not be saved.", 409, "CONFLICT");
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_target.assigned", entityType: "SalesPartnerTarget", entityId: saved.id,
      metadata: { partnerUserId: input.partnerUserId, month: input.month, leadsTarget: input.leadsTarget,
        completedDemosTarget: input.completedDemosTarget, convertedSchoolsTarget: input.convertedSchoolsTarget },
    });
    return { ...saved, updatedAt: saved.updated_at.toISOString(), month: input.month };
  });
}

export async function getSalesPartnerTargetProgress(actor: VerifiedPlatformActor, requestedMonth?: string | null) {
  const month = requestedMonth || currentIndiaMonth();
  if (!monthPattern.test(month)) throw new SalesCrmError("Choose a valid target month.", 400, "INVALID_INPUT");
  const { periodDate, from, to } = indiaMonthBounds(month);
  return platformTx(actor, async (tx) => {
    await requireActivePartner(tx, actor);
    const [row] = await tx.$queryRaw<Array<{
      partner_id: string; leads_target: number; completed_demos_target: number; converted_schools_target: number;
      leads_actual: bigint; completed_demos_actual: bigint; converted_schools_actual: bigint;
    }>>`
      SELECT p.partner_id,
        COALESCE(t.leads_target, 0) AS leads_target,
        COALESCE(t.completed_demos_target, 0) AS completed_demos_target,
        COALESCE(t.converted_schools_target, 0) AS converted_schools_target,
        (SELECT count(*) FROM sales_leads l WHERE l.assigned_to_user_id = ${actor.userId}::uuid
          AND l.created_at >= ${from} AND l.created_at < ${to}) AS leads_actual,
        (SELECT count(*) FROM sales_demo_requests d JOIN sales_leads l ON l.id = d.lead_id
          WHERE COALESCE(d.assigned_to_user_id, l.assigned_to_user_id) = ${actor.userId}::uuid
            AND d.status = 'COMPLETED' AND d.completed_at >= ${from} AND d.completed_at < ${to}) AS completed_demos_actual,
        (SELECT count(*) FROM sales_partner_school_attributions a WHERE a.partner_user_id = ${actor.userId}::uuid
          AND a.attributed_at >= ${from} AND a.attributed_at < ${to}) AS converted_schools_actual
      FROM sales_partner_profiles p
      LEFT JOIN sales_partner_targets t ON t.partner_user_id = p.user_id AND t.period_start = ${periodDate}::date
      WHERE p.user_id = ${actor.userId}::uuid AND p.status = 'ACTIVE'`;
    if (!row) throw new SalesCrmError("Active Sales Partner profile not found.", 404, "NOT_FOUND");
    return {
      partnerId: row.partner_id, month,
      metrics: [
        { key: "leads", label: "Leads added", target: row.leads_target, actual: Number(row.leads_actual) },
        { key: "completedDemos", label: "Completed demos", target: row.completed_demos_target, actual: Number(row.completed_demos_actual) },
        { key: "convertedSchools", label: "Converted schools", target: row.converted_schools_target, actual: Number(row.converted_schools_actual) },
      ],
    };
  });
}
