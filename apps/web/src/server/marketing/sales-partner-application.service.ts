import "server-only";
import { z } from "zod";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { hasPlatformPermission, platformTx, SalesCrmError } from "./sales-crm.service";

const statuses = ["SUBMITTED", "UNDER_REVIEW", "INFORMATION_REQUIRED", "APPROVED", "REJECTED"] as const;
const filterSchema = z.object({
  status: z.enum(statuses).optional(),
  q: z.string().trim().max(120).optional(),
  page: z.number().int().min(0).max(10_000).default(0),
  pageSize: z.number().int().min(1).max(50).default(20),
}).strict();

async function requirePartnerAdmin(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor) {
  if (!await hasPlatformPermission(tx, actor, "platform.sales.leads.assign")) {
    throw new SalesCrmError("Partner application management is forbidden.", 403, "FORBIDDEN");
  }
}

export async function listSalesPartnerApplications(actor: VerifiedPlatformActor, rawFilters: unknown = {}) {
  const parsed = filterSchema.safeParse(rawFilters);
  if (!parsed.success) throw new SalesCrmError("Partner application filters are invalid.", 400, "INVALID_INPUT");
  const filters = parsed.data;
  return platformTx(actor, async (tx) => {
    await requirePartnerAdmin(tx, actor);
    const search = filters.q?.trim() || null;
    const [rows, counts] = await Promise.all([
      tx.$queryRaw<Array<{
        id: string; email: string; name: string; phone: string; details: unknown; status: string; referral_code: string | null; referred_by: string | null;
        decision: string | null; created_at: Date; updated_at: Date;
      }>>`SELECT a.id, a.email, a.name, a.phone, a.details, a.status, a.referral_code, p.partner_id AS referred_by, a.decision, a.created_at, a.updated_at
        FROM sales_partner_applications a LEFT JOIN sales_partner_profiles p ON p.referral_code = a.referral_code
        WHERE (${filters.status ?? null}::text IS NULL OR a.status = ${filters.status ?? null})
          AND (${search}::text IS NULL OR position(lower(${search}) IN lower(concat_ws(' ', a.name, a.email, a.phone, details->>'city', details->>'district', details->>'state', p.partner_id))) > 0)
        ORDER BY a.created_at DESC, a.id DESC OFFSET ${filters.page * filters.pageSize} LIMIT ${filters.pageSize}`,
      tx.$queryRaw<Array<{ total: string }>>`SELECT count(*)::text AS total FROM sales_partner_applications
        WHERE (${filters.status ?? null}::text IS NULL OR status = ${filters.status ?? null})
          AND (${search}::text IS NULL OR position(lower(${search}) IN lower(concat_ws(' ', name, email, phone, details->>'city', details->>'district', details->>'state'))) > 0)`,
    ]);
    return { items: rows, total: Number(counts[0]?.total ?? 0), page: filters.page, pageSize: filters.pageSize };
  });
}

export async function updateSalesPartnerApplication(actor: VerifiedPlatformActor, applicationId: string, rawInput: unknown) {
  const id = z.uuid().safeParse(applicationId);
  const input = z.object({
    status: z.enum(statuses),
    decision: z.string().trim().max(500).optional(),
    confirm: z.literal(true),
  }).strict().safeParse(rawInput);
  if (!id.success || !input.success) throw new SalesCrmError("Enter a valid partner application decision.", 400, "INVALID_INPUT");
  const reason = input.data.decision?.trim() || null;
  if (["INFORMATION_REQUIRED", "REJECTED"].includes(input.data.status) && (!reason || reason.length < 5)) {
    throw new SalesCrmError("Add a clear reason before requesting information or rejecting an application.", 400, "INVALID_INPUT");
  }
  return platformTx(actor, async (tx) => {
    await requirePartnerAdmin(tx, actor);
    const [current] = await tx.$queryRaw<Array<{ status: string }>>`SELECT status FROM sales_partner_applications WHERE id = ${id.data}::uuid FOR UPDATE`;
    if (!current) throw new SalesCrmError("Partner application not found.", 404, "NOT_FOUND");
    const allowed = current.status === "APPROVED" ? [] : current.status === "REJECTED"
      ? ["SUBMITTED"] : ["SUBMITTED", "UNDER_REVIEW", "INFORMATION_REQUIRED", "APPROVED", "REJECTED"];
    if (!allowed.includes(input.data.status)) throw new SalesCrmError("This application decision cannot be changed from its current state.", 409, "CONFLICT");
    const decisionToPersist = input.data.status === "SUBMITTED" ? null : reason;
    const [updated] = await tx.$queryRaw<Array<{ id: string; status: string; decision: string | null; updated_at: Date }>>`
      UPDATE sales_partner_applications
      SET status = ${input.data.status}, decision = ${decisionToPersist},
          decided_by = CASE WHEN ${input.data.status} IN ('APPROVED','REJECTED') THEN ${actor.platformMembershipId}::uuid ELSE NULL END,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id.data}::uuid
      RETURNING id, status, decision, updated_at`;
    if (!updated) throw new SalesCrmError("The partner application could not be updated.", 409, "CONFLICT");
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_application.reviewed",
      entityType: "SalesPartnerApplication",
      entityId: updated.id,
      metadata: { fromStatus: current.status, toStatus: updated.status, decision: decisionToPersist },
    });
    return updated;
  });
}
