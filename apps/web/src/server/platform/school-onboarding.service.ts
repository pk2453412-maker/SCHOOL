import "server-only";
import { planVersionConfigurationSchema } from "@arclivo/billing";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { companyTransaction } from "./company-access";
import { PlatformReportingError } from "./platform-reporting.service";
import { lockSchool, schoolControl } from "./school-control.service";
import { getSchoolSubscription } from "./school-control-operations.service";

const draftSchema = z.object({
  step: z.number().int().min(0).max(12), key: z.uuid(),
  form: z.record(z.string().max(100), z.string().max(1000)),
}).strict().refine((value) => JSON.stringify(value).length <= 24000);
export type SchoolDraft = z.infer<typeof draftSchema>;

export function readSchoolDraft(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, "platform.schools.create", async (tx, membershipId) => {
    const [row] = await tx.$queryRaw<Array<{ payload: unknown }>>`
      SELECT payload FROM company_school_drafts WHERE membership_id = ${membershipId}::uuid
    `;
    const draft = draftSchema.safeParse(row?.payload);
    return draft.success ? draft.data : null;
  });
}
export function saveSchoolDraft(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("The onboarding draft exceeds its supported fields.", "INVALID_INPUT");
  return companyTransaction(actor, "platform.schools.create", async (tx, membershipId) => {
    await tx.$executeRaw`
      INSERT INTO company_school_drafts (membership_id, payload)
      VALUES (${membershipId}::uuid, ${JSON.stringify(parsed.data)}::jsonb)
      ON CONFLICT (membership_id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = CURRENT_TIMESTAMP
    `;
    return { saved: true };
  });
}

const checklist = z.object({
  contactVerified: z.boolean(), trainingComplete: z.boolean(), dataImportComplete: z.boolean(),
  responsible: z.string().trim().max(120), targetDate: z.iso.date().or(z.literal("")),
  followUp: z.iso.date().or(z.literal("")), remarks: z.string().trim().max(1000),
}).strict();

export function saveSchoolOnboarding(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = checklist.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("Check the onboarding notes and dates.", "INVALID_INPUT");
  return schoolControl(actor, schoolId, "platform.schools.onboarding.manage", async (tx, id, membershipId) => {
    const school = await lockSchool(tx, id);
    if (school.status === "ARCHIVED") throw new PlatformReportingError("Restore the school before editing onboarding.", "INVALID_INPUT");
    if (parsed.data.contactVerified) {
      const profile = await tx.schoolProfile.findUnique({ where: { schoolId: id }, select: { email: true, phone: true } });
      if (!profile?.email && !profile?.phone) throw new PlatformReportingError("Add an official contact before marking it verified.", "INVALID_INPUT");
    }
    await tx.$executeRaw`
      INSERT INTO company_school_management (school_id, onboarding) VALUES (${id}::uuid,${JSON.stringify(parsed.data)}::jsonb)
      ON CONFLICT (school_id) DO UPDATE SET onboarding = company_school_management.onboarding || EXCLUDED.onboarding
    `;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "school.onboarding.updated", entityType: "School", entityId: id,
      metadata: { contactVerified: parsed.data.contactVerified, trainingComplete: parsed.data.trainingComplete, dataImportComplete: parsed.data.dataImportComplete },
    });
    return { updated: true };
  });
}

export function getSchoolOnboarding(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.schools.view", async (tx, id) => {
    const now = new Date();
    const [school, [progress], subscription, modules, employees, students] = await Promise.all([
      tx.school.findUnique({ where: { id }, select: {
        status: true, profile: { select: { email: true, phone: true, logoAssetId: true } },
        branches: { where: { isActive: true }, select: { id: true }, take: 1 },
        academicSessions: { where: { isCurrent: true, status: "ACTIVE" }, select: { id: true }, take: 1 },
        provisioningRecord: { select: { status: true, storageStatus: true } },
        website: { select: { id: true } },
        schoolMemberships: { where: {
          status: "ACTIVE", user: { status: "ACTIVE" }, roleAssignments: { some: {
            status: "ACTIVE", startsAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            role: { key: { in: ["SCHOOL_OWNER", "SCHOOL_ADMIN"] }, isActive: true, archivedAt: null },
          } },
        }, select: { roleAssignments: { where: {
          status: "ACTIVE", startsAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          role: { key: { in: ["SCHOOL_OWNER", "SCHOOL_ADMIN"] }, isActive: true, archivedAt: null },
        }, select: { role: { select: { key: true } } } } } },
      } }),
      tx.$queryRaw<Array<{ onboarding: unknown }>>`SELECT onboarding FROM company_school_management WHERE school_id = ${id}::uuid`,
      getSchoolSubscription(tx, id),
      tx.schoolFeatureOverride.findMany({ where: { schoolId: id }, select: { enabled: true, feature: { select: { key: true } } } }),
      tx.employee.count({ where: { schoolId: id, archivedAt: null } }),
      tx.student.count({ where: { schoolId: id, archivedAt: null } }),
    ]);
    if (!school) return null;
    const application = await tx.schoolApplication.findFirst({ where: { schoolId: id }, select: { id: true, status: true } });
    const config = checklist.strip().safeParse(progress?.onboarding);
    const saved = config.success ? config.data : { contactVerified: false, trainingComplete: false, dataImportComplete: false, responsible: "", targetDate: "", followUp: "", remarks: "" };
    const roles = new Set(school.schoolMemberships.flatMap(({ roleAssignments }) => roleAssignments.map(({ role }) => role.key)));
    const provisioned = school.provisioningRecord?.status === "COMPLETED";
    const active = ["ACTIVE", "TRIAL"].includes(school.status);
    const entitled = !!subscription && (subscription.status === "ACTIVE" && subscription.currentPeriodEnd > now ||
      subscription.status === "TRIALING" && !!subscription.trialEndsAt && subscription.trialEndsAt > now);
    const readiness = provisioned && roles.has("SCHOOL_OWNER") && school.branches.length > 0 && school.academicSessions.length > 0 && entitled;
    const plan = planVersionConfigurationSchema.safeParse(subscription?.planVersion.configuration);
    const overrides = new Map(modules.map((item) => [item.feature.key, item.enabled]));
    const modulesConfigured = entitled && (modules.some((item) => item.enabled) ||
      plan.success && plan.data.features.some((key) => overrides.get(key) !== false));
    const stages = [
      { text: "School information", done: true, required: true, section: "profile" },
      { text: "Contact verification", done: saved.contactVerified && !!(school.profile?.email || school.profile?.phone), required: false, section: "profile" },
      { text: "School profile", done: !!school.profile, required: true, section: "profile" },
      { text: "Owner account", done: roles.has("SCHOOL_OWNER"), required: true, section: "accounts" },
      { text: "Administrator account", done: roles.has("SCHOOL_ADMIN"), required: false, section: "accounts" },
      { text: "Branch configuration", done: school.branches.length > 0, required: true, section: "branches" },
      { text: "Academic session", done: school.academicSessions.length > 0, required: true, section: "settings" },
      { text: "Subscription configuration", done: entitled, required: true, section: "subscription" },
      { text: "Module activation", done: modulesConfigured, required: false, section: "modules" },
      { text: "Branding", done: !!school.profile?.logoAssetId, required: false, section: "profile" },
      { text: "Website configuration", done: !!school.website, required: false, section: "website" },
      { text: "Application configuration", done: !!application && ["CONFIGURED", "READY"].includes(application.status), required: false, section: "applications" },
      { text: "Employee onboarding", done: employees > 0, required: false, section: "usage" },
      { text: "Student onboarding", done: students > 0, required: false, section: "usage" },
      { text: "Data import review", done: saved.dataImportComplete, required: false, section: "imports" },
      { text: "School training", done: saved.trainingComplete, required: false, section: "settings" },
      { text: "Activation requirements", done: readiness, required: true, section: "lifecycle" },
      { text: "School activation", done: active, required: true, section: "lifecycle" },
    ];
    const raw = progress?.onboarding;
    const intake = raw && typeof raw === "object" && "intake" in raw ? raw.intake : null;
    return { stages, saved, intake, storageStatus: school.provisioningRecord?.storageStatus,
      requiredProgress: Math.round(100 * stages.filter((stage) => stage.required && stage.done).length / stages.filter((stage) => stage.required).length) };
  });
}

export function getSchoolOnboardingModuleOptions(actor: VerifiedPlatformActor) {
  return companyTransaction(actor, "platform.schools.create", (tx) => tx.featureDefinition.findMany({
    orderBy: [{ name: "asc" }, { key: "asc" }], select: { key: true, name: true },
  }));
}
