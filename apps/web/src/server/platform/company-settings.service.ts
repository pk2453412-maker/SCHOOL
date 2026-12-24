import "server-only";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { notificationCategories } from "@/features/platform/company-notification-types";
import { companyTransaction } from "./company-access";
import { PlatformReportingError } from "./platform-reporting.service";

const url = z.string().trim().max(500).refine((input) => !input || URL.canParse(input) && new URL(input).protocol === "https:", "Use an HTTPS URL.");
const email = z.string().trim().max(254).refine((address) => !address || z.email().safeParse(address).success, "Enter a valid email.");
const short = z.string().trim().max(200);

export const companyProfileSchema = z.object({
  companyName: short.min(1),
  brandName: short, logoUrl: url, website: url, supportEmail: email, businessEmail: email,
  phone: z.string().trim().max(40), address: z.string().trim().max(1000),
  taxRegistration: z.string().trim().max(80), invoiceHeader: z.string().trim().max(1000),
}).strict();

const preferencesSchema = z.object({
  language: z.enum(["en", "hi"]),
  theme: z.enum(["system", "light", "dark"]),
  dateFormat: z.enum(["medium", "short", "long"]),
  defaultReportingPeriod: z.enum(["7d", "30d", "90d"]).default("30d"),
  timezone: z.string().trim().min(1).max(64).refine((name) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: name });
      return true;
    } catch {
      return false;
    }
  }, "Enter a valid IANA time zone, for example Asia/Kolkata."),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/),
  mutedCategories: z.array(z.enum(Object.keys(notificationCategories) as (keyof typeof notificationCategories)[])).max(Object.keys(notificationCategories).length),
  dashboardLayout: z.array(z.enum(["health", "schools", "sales", "finance", "support", "websites", "activity"])).max(7).default(["health", "schools", "sales", "finance", "support", "websites", "activity"]),
  pinnedNavigation: z.array(z.enum(["/admin", "/admin/schools", "/admin/sales", "/admin/finance", "/admin/support", "/admin/websites", "/admin/system", "/admin/settings"])).max(8).default([]),
}).strict();

const personalSchema = z.object({
  displayName: short.min(1),
  photoUrl: url,
  designation: short,
  contactPhone: z.string().trim().max(40),
}).strict();

const requestSchema = z.discriminatedUnion("section", [
  z.object({ section: z.literal("company"), values: companyProfileSchema }).strict(),
  z.object({ section: z.literal("preferences"), values: preferencesSchema }).strict(),
  z.object({ section: z.literal("profile"), values: personalSchema }).strict(),
]);

export type CompanyProfile = z.infer<typeof companyProfileSchema>;
export type AdminPreferences = z.infer<typeof preferencesSchema>;
export type PersonalProfile = z.infer<typeof personalSchema>;

export function getCompanyProfile(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, "platform.configuration.manage", async (tx) => {
    const [row] = await tx.$queryRaw<Array<{ profile: unknown }>>`SELECT profile FROM company_admin_profile WHERE id = 'company'`;
    const parsed = companyProfileSchema.safeParse(row?.profile);
    return parsed.success ? parsed.data : null;
  });
}

export function getCompanyAccountSettings(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, "platform.schools.view", async (tx, membershipId) => {
    const [row] = await tx.$queryRaw<Array<{ preferences: { preferences?: unknown; profile?: unknown } }>>`
      SELECT preferences FROM company_admin_preferences WHERE membership_id = ${membershipId}::uuid
    `;
    const preferences = preferencesSchema.safeParse(row?.preferences.preferences);
    const profile = personalSchema.safeParse(row?.preferences.profile);
    return { preferences: preferences.success ? preferences.data : null, profile: profile.success ? profile.data : null };
  });
}

export function updateCompanySettings(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError(parsed.error.issues[0]?.message ?? "Check the settings fields.", "INVALID_INPUT");
  const { section, values } = parsed.data;
  return companyTransaction(actor, section === "company" ? "platform.configuration.manage" : "platform.schools.view", async (tx, membershipId) => {
    const json = JSON.stringify(values);
    if (section === "company") {
      await tx.$executeRaw`
        INSERT INTO company_admin_profile (id, profile) VALUES ('company', ${json}::jsonb)
        ON CONFLICT (id) DO UPDATE SET profile = EXCLUDED.profile
      `;
    } else {
      await tx.$executeRaw`
        INSERT INTO company_admin_preferences (membership_id, preferences)
        VALUES (${membershipId}::uuid, jsonb_build_object(${section}::text, ${json}::jsonb))
        ON CONFLICT (membership_id) DO UPDATE SET preferences = company_admin_preferences.preferences || EXCLUDED.preferences
      `;
      if (section === "profile") {
        await tx.$executeRaw`
          UPDATE users SET display_name = ${values.displayName} WHERE id = ${actor.userId}::uuid
        `;
      }
    }
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "company." + section + ".updated",
      entityType: section === "company" ? "CompanyProfile" : "PlatformMembership",
      entityId: section === "company" ? "company" : membershipId,
      metadata: { fields: Object.keys(values).join(", ") },
    });
    return { updated: true };
  });
}
