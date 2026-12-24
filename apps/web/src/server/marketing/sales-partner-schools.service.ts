import "server-only";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { platformTx } from "./sales-crm.service";

export const partnerSchoolStatuses = ["TRIALING", "ACTIVE", "PENDING_PAYMENT", "RENEWING", "EXPIRED", "SUSPENDED"] as const;
const filters = z.object({
  status: z.enum(partnerSchoolStatuses).optional(), q: z.string().trim().max(100).optional(),
  page: z.number().int().min(0).max(10000),
});
export function listAttributedPartnerSchools(actor: VerifiedPlatformActor, input: z.input<typeof filters>) {
  const { status, q, page } = filters.parse(input);
  const size = 25;
  return platformTx(actor, async (tx) => {
    const items = await tx.$queryRaw<Array<{
      school_id: string; school_name: string; school_code: string; location: string; lifecycle: string;
      plan_name: string | null; subscription_status: string | null; attributed_at: Date; renewal_at: Date | null; total_count: bigint;
    }>>`SELECT * FROM public.sales_partner_my_schools(${status ?? null}, ${q || null}, ${page * size}::int, ${size}::int)`;
    return { items, page, size, total: items[0]?.total_count ?? 0n };
  });
}

export function getAttributedPartnerSchool(actor: VerifiedPlatformActor, schoolId: string) {
  const parsedId = z.uuid().safeParse(schoolId);
  if (!parsedId.success) return Promise.resolve(null);
  const id = parsedId.data;
  return platformTx(actor, async (tx) => {
    const items = await tx.$queryRaw<Array<{
      school_id: string; school_name: string; school_code: string; location: string; lifecycle: string;
      plan_name: string | null; subscription_status: string | null; attributed_at: Date; renewal_at: Date | null;
      total_count: bigint;
    }>>`SELECT * FROM public.sales_partner_my_schools(${null}, ${id}, 0, 1)`;
    const school = items[0];
    if (!school || school.school_id !== id) return null;
    return school;
  });
}
