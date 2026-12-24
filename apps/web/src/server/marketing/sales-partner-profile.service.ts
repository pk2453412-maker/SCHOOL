import "server-only";
import { z } from "zod";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { hasPlatformPermission, platformTx, SalesCrmError } from "./sales-crm.service";

const profileInput = z.object({
  state: z.string().trim().max(80).nullable().optional(),
  district: z.string().trim().max(80).nullable().optional(),
  city: z.string().trim().max(80).nullable().optional(),
  postalCode: z.string().trim().max(16).nullable().optional(),
  preferredLanguage: z.enum(["en", "hi"]).optional(),
  salesExperience: z.string().trim().max(500).nullable().optional(),
  workingArea: z.string().trim().max(160).nullable().optional(),
}).strict();

async function requirePartner(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor) {
  if (!await hasPlatformPermission(tx, actor, "platform.sales.leads.view")) {
    throw new SalesCrmError("Sales Partner profile access is forbidden.", 403, "FORBIDDEN");
  }
}

async function readProfile(tx: Prisma.TransactionClient, userId: string) {
  const [profile] = await tx.$queryRaw<Array<{
    partner_id: string; referral_code: string; display_name: string; email: string | null; phone: string | null;
    state: string | null; district: string | null; city: string | null; postal_code: string | null;
    preferred_language: string; sales_experience: string | null; working_area: string | null; status: string;
  }>>`SELECT p.partner_id, p.referral_code, u.display_name, u.email, u.phone, p.state, p.district, p.city,
    p.postal_code, p.preferred_language, p.sales_experience, p.working_area, p.status
    FROM sales_partner_profiles p JOIN users u ON u.id = p.user_id WHERE p.user_id = ${userId}::uuid`;
  if (!profile) throw new SalesCrmError("Sales Partner profile is unavailable.", 404, "NOT_FOUND");
  return {
    partnerId: profile.partner_id,
    referralCode: profile.referral_code,
    displayName: profile.display_name,
    email: profile.email,
    phone: profile.phone,
    state: profile.state,
    district: profile.district,
    city: profile.city,
    postalCode: profile.postal_code,
    preferredLanguage: profile.preferred_language,
    salesExperience: profile.sales_experience,
    workingArea: profile.working_area,
    status: profile.status,
  };
}

export async function getSalesPartnerProfile(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    return readProfile(tx, actor.userId);
  });
}

export async function updateSalesPartnerProfile(actor: VerifiedPlatformActor, rawInput: unknown) {
  const parsed = profileInput.safeParse(rawInput);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) {
    throw new SalesCrmError("Enter at least one valid profile change.", 400, "INVALID_INPUT");
  }
  const profile = parsed.data;
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [updated] = await tx.$queryRaw<Array<{ user_id: string }>>`UPDATE sales_partner_profiles SET
      state = CASE WHEN ${profile.state !== undefined} THEN ${profile.state ?? null} ELSE state END,
      district = CASE WHEN ${profile.district !== undefined} THEN ${profile.district ?? null} ELSE district END,
      city = CASE WHEN ${profile.city !== undefined} THEN ${profile.city ?? null} ELSE city END,
      postal_code = CASE WHEN ${profile.postalCode !== undefined} THEN ${profile.postalCode ?? null} ELSE postal_code END,
      preferred_language = CASE WHEN ${profile.preferredLanguage !== undefined} THEN ${profile.preferredLanguage ?? null} ELSE preferred_language END,
      sales_experience = CASE WHEN ${profile.salesExperience !== undefined} THEN ${profile.salesExperience ?? null} ELSE sales_experience END,
      working_area = CASE WHEN ${profile.workingArea !== undefined} THEN ${profile.workingArea ?? null} ELSE working_area END,
      updated_at = CURRENT_TIMESTAMP
      WHERE user_id = ${actor.userId}::uuid AND status = 'ACTIVE' RETURNING user_id`;
    if (!updated) throw new SalesCrmError("Active Sales Partner profile not found.", 404, "NOT_FOUND");
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "sales.partner_profile.updated", entityType: "SalesPartnerProfile", entityId: actor.userId,
      metadata: { changedFields: Object.keys(profile) },
    });
    return readProfile(tx, actor.userId);
  });
}

export async function getSalesPartnerReferralSummary(actor: VerifiedPlatformActor) {
  return platformTx(actor, async (tx) => {
    await requirePartner(tx, actor);
    const [profile] = await tx.$queryRaw<Array<{ referral_code: string }>>`SELECT referral_code FROM sales_partner_profiles
      WHERE user_id = ${actor.userId}::uuid AND status = 'ACTIVE'`;
    if (!profile) throw new SalesCrmError("Active Sales Partner profile not found.", 404, "NOT_FOUND");
    const [applications, schools, sales] = await Promise.all([
      tx.$queryRaw<Array<{ submitted: bigint; under_review: bigint; approved: bigint; rejected: bigint }>>`SELECT * FROM public.sales_partner_referral_application_counts(${profile.referral_code})`,
      tx.$queryRaw<Array<{ total: bigint }>>`SELECT public.sales_partner_attributed_school_count(${actor.userId}::uuid) AS total`,
      tx.$queryRaw<Array<{ total_leads: bigint; converted_schools: bigint }>>`SELECT * FROM public.sales_partner_referral_sales_summary(${profile.referral_code})`,
    ]);
    return {
      referralCode: profile.referral_code,
      applications: {
        submitted: Number(applications[0]?.submitted ?? 0n),
        underReview: Number(applications[0]?.under_review ?? 0n),
        approved: Number(applications[0]?.approved ?? 0n),
        rejected: Number(applications[0]?.rejected ?? 0n),
      },
      schoolInquiries: Number(sales[0]?.total_leads ?? 0n),
      convertedSchools: Number(sales[0]?.converted_schools ?? 0n),
      attributedSchools: Number(schools[0]?.total ?? 0n),
    };
  });
}
