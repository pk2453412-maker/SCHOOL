import "server-only";
import { randomUUID } from "node:crypto";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { lockSchool, schoolControl } from "./school-control.service";
import { getBranchCapacity } from "./school-control-operations.service";
import { PlatformReportingError } from "./platform-reporting.service";

const branchEdit = z.object({
  branchId: z.uuid(), name: z.string().trim().min(2).max(200),
  phone: z.string().trim().max(40), email: z.email().max(254).or(z.literal("")),
  address: z.string().trim().max(200), city: z.string().trim().max(120), state: z.string().trim().max(120),
  active: z.boolean(), reason: z.string().trim().min(5).max(500),
}).strict();
const academic = z.object({
  name: z.string().trim().min(1).max(100), code: z.string().trim().min(1).max(32).regex(/^[A-Za-z0-9_-]+$/),
  startDate: z.iso.date(), endDate: z.iso.date(),
}).strict().refine((value) => value.startDate < value.endDate);

export function getSchoolControlBranches(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.branches.view", (tx, id) =>
    tx.branch.findMany({ where: { schoolId: id }, orderBy: [{ isPrimary: "desc" }, { name: "asc" }], take: 100,
      select: { id: true, name: true, code: true, email: true, phone: true, addressLine1: true, city: true, stateProvince: true, isPrimary: true, isActive: true } }));
}

export function updateSchoolControlBranch(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = branchEdit.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("Check branch contact details and provide a change reason.", "INVALID_INPUT");
  const fields = parsed.data;
  return schoolControl(actor, schoolId, "platform.branches.manage", async (tx, id, member) => {
    const parent = await lockSchool(tx, id);
    if (parent.status === "ARCHIVED") throw new PlatformReportingError("The school is archived.", "INVALID_INPUT");
    const branch = await tx.branch.findFirst({ where: { id: fields.branchId, schoolId: id }, select: { id: true, isPrimary: true, isActive: true } });
    if (!branch) throw new PlatformReportingError("The branch does not belong to this school.", "INVALID_INPUT");
    if (branch.isPrimary && !fields.active) throw new PlatformReportingError("The primary branch must remain active.", "INVALID_INPUT");
    if (fields.active && !branch.isActive) await getBranchCapacity(tx, id);
    if (!fields.active && branch.isActive) {
      const [trips, pickups] = await Promise.all([
        tx.transportTrip.count({ where: { schoolId: id, branchId: branch.id, status: { in: ["IN_PROGRESS","DELAYED","TEMPORARILY_STOPPED","ASSISTANCE_REQUIRED"] } } }),
        tx.studentPickupRelease.count({ where: { schoolId: id, branchId: branch.id, status: "REQUESTED" } }),
      ]);
      if (trips || pickups) throw new PlatformReportingError("Resolve active transport trips and student handovers before deactivating this branch.", "INVALID_INPUT");
    }
    await tx.branch.update({ where: { id: branch.id }, data: { name: fields.name, phone: fields.phone || null, email: fields.email || null,
      addressLine1: fields.address || null, city: fields.city || null, stateProvince: fields.state || null, isActive: fields.active } });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: member }, {
      action: branch.isActive === fields.active ? "school.branch.updated" : fields.active ? "school.branch.activated" : "school.branch.deactivated",
      entityType: "Branch", entityId: branch.id, metadata: { schoolId: id, reason: fields.reason },
    });
    return { updated: true };
  });
}

export function getSchoolControlAcademics(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.schools.view", (tx, id) =>
    tx.academicSession.findMany({ where: { schoolId: id }, orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }], take: 30,
      select: { id: true, name: true, code: true, startDate: true, endDate: true, status: true, isCurrent: true, isLocked: true } }));
}

export function planSchoolAcademicSession(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = academic.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("Enter a unique session code and a valid date range.", "INVALID_INPUT");
  const fields = parsed.data;
  return schoolControl(actor, schoolId, "platform.schools.manage", async (tx, id, member) => {
    const school = await lockSchool(tx, id);
    if (school.status === "ARCHIVED") throw new PlatformReportingError("The school is archived.", "INVALID_INPUT");
    const startDate = new Date(fields.startDate + "T00:00:00Z");
    const endDate = new Date(fields.endDate + "T00:00:00Z");
    const duplicate = await tx.academicSession.count({ where: { schoolId: id, OR: [{ code: fields.code.toUpperCase() }, {
      status: { in: ["PLANNED", "ACTIVE"] }, startDate: { lte: endDate }, endDate: { gte: startDate },
    }] } });
    if (duplicate) throw new PlatformReportingError("The code is in use or dates overlap an active or planned session.", "INVALID_INPUT");
    const session = await tx.academicSession.create({ data: {
      id: randomUUID(), schoolId: id, code: fields.code.toUpperCase(), name: fields.name, startDate, endDate, status: "PLANNED", isCurrent: false,
    } });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: member }, {
      action: "school.academic_session.planned", entityType: "School", entityId: id, metadata: { sessionId: session.id, code: session.code },
    });
    return { id: session.id };
  });
}

export function getSchoolControlSales(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.sales.leads.assign", async (tx, id) => {
    const [linked, [management]] = await Promise.all([
      tx.salesSchoolOnboarding.findUnique({ where: { schoolId: id }, select: {
        id: true, referenceCode: true, stage: true, assignedToUserId: true, createdAt: true,
        lead: { select: { referenceCode: true, leadSource: true } },
        prospect: { select: { referenceCode: true } },
      } }),
      tx.$queryRaw<Array<{ onboarding: { intake?: { acquisition?: string; salesReference?: string } } }>>`
        SELECT onboarding FROM company_school_management WHERE school_id = ${id}::uuid
      `,
    ]);
    const partner = linked?.assignedToUserId ? await tx.user.findUnique({
      where: { id: linked.assignedToUserId }, select: { displayName: true, status: true },
    }) : null;
    return { linked, partner, intake: management?.onboarding.intake };
  });
}

export function attachSchoolSalesOnboarding(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = z.object({ reference: z.string().trim().toUpperCase().min(3).max(40), reason: z.string().trim().min(5).max(500) }).strict().safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("Enter the Sales CRM onboarding reference and a review reason.", "INVALID_INPUT");
  return schoolControl(actor, schoolId, "platform.sales.leads.assign", async (tx, id, member) => {
    const school = await lockSchool(tx, id);
    if (school.status === "ARCHIVED") throw new PlatformReportingError("The school is archived.", "INVALID_INPUT");
    const [demo] = await tx.$queryRaw<Array<{ demo: boolean }>>`
      SELECT demo_expires_at IS NOT NULL AS demo FROM company_school_management WHERE school_id = ${id}::uuid`;
    if (demo?.demo) throw new PlatformReportingError("Demo schools cannot receive commercial Sales Partner attribution.", "INVALID_INPUT");
    const linked = await tx.salesSchoolOnboarding.findUnique({ where: { schoolId: id }, select: { id: true, referenceCode: true } });
    if (linked?.referenceCode === parsed.data.reference) return { id: linked.id };
    if (linked) throw new PlatformReportingError("This school already has attributed onboarding. Existing attribution requires a separate review.", "INVALID_INPUT");
    const [target] = await tx.$queryRaw<Array<{ id: string; school_id: string | null }>>`
      SELECT id, school_id FROM sales_school_onboarding WHERE reference_code = ${parsed.data.reference} FOR UPDATE
    `;
    if (!target || target.school_id) throw new PlatformReportingError("The onboarding record is unavailable or linked to another school.", "INVALID_INPUT");
    await tx.salesSchoolOnboarding.update({ where: { id: target.id }, data: { schoolId: id } });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: member }, {
      action: "school.sales.onboarding_linked", entityType: "School", entityId: id,
      metadata: { onboardingId: target.id, reference: parsed.data.reference, reason: parsed.data.reason },
    });
    return { id: target.id };
  });
}

export function getSchoolImportHistory(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.schools.onboarding.manage", (tx, id) => tx.$queryRaw<Array<{
    id: string; category: string; status: string; total_rows: number; valid_rows: number; invalid_rows: number;
    imported_rows: number; failed_rows: number; created_at: Date;
  }>>`
    SELECT * FROM (
      SELECT id, 'Students' AS category, status::text AS status, total_rows, valid_rows, invalid_rows, imported_rows, failed_rows, created_at
      FROM student_import_batches WHERE school_id = ${id}::uuid
      UNION ALL
      SELECT id, 'Employees' AS category, status::text AS status, total_rows, valid_rows, invalid_rows, imported_rows, failed_rows, created_at
      FROM employee_import_batches WHERE school_id = ${id}::uuid
    ) batches ORDER BY created_at DESC, id DESC LIMIT 30
  `);
}

export function getApprovedSchoolBrandAssets(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.schools.manage", async (tx, id) => {
    const [profile, assets] = await Promise.all([
      tx.schoolProfile.findUnique({ where: { schoolId: id }, select: { logoAssetId: true, faviconAssetId: true } }),
      tx.fileAsset.findMany({ where: {
        schoolId: id, category: "BRANDING", lifecycleStatus: "ACTIVE", visibility: "PUBLIC",
        mimeType: { in: ["image/png", "image/jpeg", "image/webp", "image/x-icon"] },
        websiteMediaReferences: { some: { approvedForPublic: true, consentStatus: { in: ["VERIFIED", "NOT_REQUIRED"] } } },
      }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, originalFilename: true } }),
    ]);
    return { profile, assets };
  });
}

export function updateSchoolBranding(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const asset = z.uuid().or(z.enum(["", "remove"]));
  const parsed = z.object({ logo: asset, favicon: asset, confirm: z.literal(true) }).strict().safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("Select approved branding and confirm its public use.", "INVALID_INPUT");
  return schoolControl(actor, schoolId, "platform.schools.manage", async (tx, id, member) => {
    const school = await lockSchool(tx, id);
    if (school.status === "ARCHIVED") throw new PlatformReportingError("Restore the school before changing branding.", "INVALID_INPUT");
    const { logo, favicon } = parsed.data;
    const assetIds = [...new Set([logo, favicon].filter((value) => value && value !== "remove"))];
    if (!logo && !favicon) throw new PlatformReportingError("Select a branding change.", "INVALID_INPUT");
    if (assetIds.length) {
      const valid = await tx.fileAsset.count({ where: {
        id: { in: assetIds }, schoolId: id, category: "BRANDING", lifecycleStatus: "ACTIVE", visibility: "PUBLIC",
        mimeType: { in: ["image/png", "image/jpeg", "image/webp", "image/x-icon"] },
        websiteMediaReferences: { some: { approvedForPublic: true, consentStatus: { in: ["VERIFIED", "NOT_REQUIRED"] } } },
      } });
      if (valid !== assetIds.length) throw new PlatformReportingError("Use approved branding assets belonging to this school.", "INVALID_INPUT");
    }
    const data = {
      logoAssetId: logo ? logo === "remove" ? null : logo : undefined,
      faviconAssetId: favicon ? favicon === "remove" ? null : favicon : undefined,
    };
    await tx.schoolProfile.upsert({ where: { schoolId: id }, create: { schoolId: id, ...data }, update: data });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: member }, {
      action: "school.branding.updated", entityType: "School", entityId: id, metadata: { logoChanged: !!logo, faviconChanged: !!favicon },
    });
    return { updated: true };
  });
}
