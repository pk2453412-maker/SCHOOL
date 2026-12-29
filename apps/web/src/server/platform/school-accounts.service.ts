import "server-only";
import { effectivePlan, roleAtCapacity } from "@arclivo/database/school-plan";
import { createHash, randomBytes } from "node:crypto";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { z } from "zod";
import { invalidateDashboardCacheForSchool } from "@/server/dashboard/dashboard.service";
import { lockSchool, schoolControl } from "./school-control.service";
import { PlatformReportingError } from "./platform-reporting.service";

const roles = ["SCHOOL_OWNER", "SCHOOL_ADMIN", "BRANCH_ADMIN"] as const;
const accountPermission = "platform.schools.accounts.manage";
const fail = (message: string): never => { throw new PlatformReportingError(message, "INVALID_INPUT"); };
const createSchema = z.object({
  email: z.email().max(254).transform((value) => value.toLowerCase()),
  displayName: z.string().trim().min(2).max(200),
  role: z.enum(roles),
  branchId: z.uuid().optional(),
}).strict().refine((value) => (value.role === "BRANCH_ADMIN") === !!value.branchId);
const reason = z.string().trim().min(5).max(500);
const removeSchema = z.object({ assignmentId: z.uuid(), successorId: z.uuid().or(z.literal("")).optional(), reason, confirm: z.literal(true) }).strict();

export function getSchoolInvitations(actor: VerifiedPlatformActor, schoolId: string) {
  return schoolControl(actor, schoolId, "platform.schools.owners.view", (tx, id) => tx.$queryRaw<Array<{
    id: string; email: string; display_name: string; role_key: string; branch_name: string | null; expires_at: Date; accepted_at: Date | null; revoked_at: Date | null;
  }>>`SELECT i.id, i.email, i.display_name, i.role_key, b.name AS branch_name, i.expires_at, i.accepted_at, i.revoked_at
      FROM company_school_account_invitations i LEFT JOIN branches b ON b.id = i.branch_id AND b.school_id = i.school_id
      WHERE i.school_id = ${id}::uuid ORDER BY i.created_at DESC, i.id DESC LIMIT 50`);
}

export function issueSchoolInvitation(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return fail("Enter the invitee's name, official email and school role.");
  const { email, displayName, role, branchId } = parsed.data;
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
  return schoolControl(actor, schoolId, accountPermission, async (tx, id, membershipId) => {
    const school = await lockSchool(tx, id);
    if (!["DRAFT", "PENDING", "ACTIVE", "TRIAL"].includes(school.status)) return fail("Restore school access before issuing invitations.");
    const plan = await effectivePlan(tx, id);
    if (plan && !plan.roles.includes(role)) return fail("This role is disabled in the school’s custom plan.");
    if (plan?.roleLimits?.[role] !== undefined) {
      const member = await tx.schoolMembership.findFirst({ where: { schoolId: id, user: { normalizedEmail: email } }, select: { id: true } });
      if (await roleAtCapacity(tx, id, role, member?.id)) return fail("This role has reached its user limit.");
    }
    const [metadata] = await tx.$queryRaw<Array<{ demo: boolean }>>`
      SELECT demo_expires_at IS NOT NULL AS demo FROM company_school_management WHERE school_id = ${id}::uuid`;
    if (metadata?.demo && !email.endsWith("@example.invalid")) return fail("Demo invitations require a fictional example.invalid email.");
    if (branchId && !await tx.branch.count({ where: { id: branchId, schoolId: id, isActive: true } })) {
      return fail("Select an active branch in this school.");
    }
    await tx.$executeRaw`UPDATE company_school_account_invitations SET revoked_at = CURRENT_TIMESTAMP
      WHERE school_id = ${id}::uuid AND email = ${email} AND role_key = ${role}
        AND branch_id IS NOT DISTINCT FROM ${branchId ?? null}::uuid
        AND accepted_at IS NULL AND revoked_at IS NULL`;
    const [created] = await tx.$queryRaw<Array<{ id: string }>>`
      INSERT INTO company_school_account_invitations (school_id, issuer_id, issuer_user_id, email, display_name, role_key, branch_id, token_hash, expires_at)
      VALUES (${id}::uuid, ${membershipId}::uuid, ${actor.userId}::uuid, ${email}, ${displayName}, ${role}, ${branchId ?? null}::uuid, ${tokenHash}, ${expiresAt})
      RETURNING id`;
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "school.account.invitation.issued", entityType: "School", entityId: id, metadata: { invitationId: created!.id, role },
    });
    return { invitationPath: "/accept-school-invitation#token=" + token, expiresAt };
  });
}

export function revokeSchoolInvitation(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = z.object({ invitationId: z.uuid(), reason, confirm: z.literal(true) }).strict().safeParse(input);
  if (!parsed.success) return fail("Confirm the invitation cancellation and enter a reason.");
  return schoolControl(actor, schoolId, accountPermission, async (tx, id, membershipId) => {
    await lockSchool(tx, id);
    const updated = await tx.$executeRaw`UPDATE company_school_account_invitations SET revoked_at = CURRENT_TIMESTAMP
      WHERE school_id = ${id}::uuid AND id = ${parsed.data.invitationId}::uuid AND accepted_at IS NULL AND revoked_at IS NULL`;
    if (!updated) return fail("This invitation has already been used or cancelled.");
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: "school.account.invitation.revoked", entityType: "School", entityId: id, metadata: parsed.data,
    });
    return { updated: true };
  });
}

export async function removeSchoolAccountRole(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = removeSchema.safeParse(input);
  if (!parsed.success) return fail("Confirm the school role change and enter a reason.");
  const { assignmentId, successorId, reason: explanation } = parsed.data;
  const result = await schoolControl(actor, schoolId, accountPermission, async (tx, id, membershipId) => {
    const school = await lockSchool(tx, id);
    if (school.status === "ARCHIVED") return fail("Restore this school before changing account access.");
    const assignment = await tx.schoolRoleAssignment.findFirst({
      where: { id: assignmentId, schoolId: id, status: "ACTIVE", role: { key: { in: [...roles] }, context: "SCHOOL" } },
      select: { role: { select: { key: true } }, membershipId: true },
    });
    if (!assignment) return fail("The school account role is no longer active.");
    const owner = assignment.role.key === "SCHOOL_OWNER";
    if (owner) {
      if (!successorId || successorId === assignmentId) return fail("Choose a different active owner before transferring ownership.");
      const successor = await tx.schoolRoleAssignment.findFirst({ where: {
        id: successorId, schoolId: id, status: "ACTIVE", startsAt: { lte: new Date() }, expiresAt: null, branchId: null,
        membershipId: { not: assignment.membershipId },
        role: { key: "SCHOOL_OWNER", context: "SCHOOL", isSystem: true, isActive: true, archivedAt: null },
        membership: { membershipType: "SCHOOL_OWNER", status: "ACTIVE", user: { status: "ACTIVE" } },
      }, select: { id: true } });
      if (!successor) return fail("The incoming owner's accepted account must be active in this school.");
    } else if (successorId) {
      return fail("Choose an incoming owner only for ownership transfers.");
    }
    const changed = await tx.schoolRoleAssignment.updateMany({ where: { id: assignmentId, schoolId: id, status: "ACTIVE" },
      data: { status: "REVOKED", revokedAt: new Date(), revocationReason: explanation } });
    if (!changed.count) return fail("This assignment changed. Refresh before trying again.");
    await tx.$executeRaw`INSERT INTO role_assignment_history
      (id, school_assignment_id, school_id, action, actor_platform_membership_id, reason, changes)
      VALUES (gen_random_uuid(), ${assignmentId}::uuid, ${id}::uuid, 'REVOKED', ${membershipId}::uuid, ${explanation},
        ${JSON.stringify({ successorId: successorId || null })}::jsonb)`;
    await tx.authorizationVersion.upsert({ where: { schoolId: id },
      create: { context: "SCHOOL", scopeKey: "school:" + id, schoolId: id, version: 2 },
      update: { version: { increment: 1 } },
    });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: owner ? "school.account.ownership.transferred" : "school.account.administrator.revoked", entityType: "School", entityId: id,
      metadata: { assignmentId, successorId: successorId ?? "", reason: explanation },
    });
    return { updated: true };
  });
  await invalidateDashboardCacheForSchool(schoolId).catch(() => 0);
  return result;
}

export function changeSchoolManagementAccountAccess(actor: VerifiedPlatformActor, schoolId: string, input: unknown) {
  const parsed = z.object({ assignmentId: z.uuid(), access: z.enum(["suspend", "restore"]), reason, confirm: z.literal(true) }).strict().safeParse(input);
  if (!parsed.success) return fail("Confirm the school access change and enter a reason.");
  const { assignmentId, access, reason: explanation } = parsed.data;
  return schoolControl(actor, schoolId, accountPermission, async (tx, id, membershipId) => {
    const school = await lockSchool(tx, id);
    if (school.status === "ARCHIVED") return fail("Restore the school before changing account access.");
    const now = new Date();
    const assignment = await tx.schoolRoleAssignment.findFirst({
      where: { id: assignmentId, schoolId: id, status: "ACTIVE", startsAt: { lte: now },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        role: { key: { in: [...roles] }, context: "SCHOOL", isActive: true, archivedAt: null } },
      select: { role: { select: { key: true } }, membership: { select: { id: true, status: true, user: { select: { status: true } } } } },
    });
    if (!assignment) return fail("The account no longer has an active management assignment in this school.");
    const target = assignment.membership;
    const from = access === "suspend" ? "ACTIVE" : "SUSPENDED";
    if (target.status !== from || (access === "restore" && target.user.status !== "ACTIVE")) {
      return fail("The school membership or account is ineligible for this change.");
    }
    if (access === "suspend" && assignment.role.key === "SCHOOL_OWNER") {
      const eligible = await tx.schoolRoleAssignment.count({ where: {
        schoolId: id, membershipId: { not: target.id }, status: "ACTIVE", startsAt: { lte: now }, expiresAt: null,
        role: { key: "SCHOOL_OWNER", context: "SCHOOL", isSystem: true, isActive: true, archivedAt: null },
        membership: { membershipType: "SCHOOL_OWNER", status: "ACTIVE", user: { status: "ACTIVE" } },
      } });
      if (!eligible) return fail("An active owner must retain access. Complete ownership transfer first.");
    }
    const [result] = await tx.$queryRaw<Array<{ changed: boolean }>>`
      SELECT public.company_change_school_account_access(${id}::uuid, ${target.id}::uuid, ${access === "restore"}) AS changed`;
    if (!result?.changed) return fail("The school membership changed. Refresh before trying again.");
    if (access === "suspend") await tx.authSession.updateMany({ where: { schoolId: id, activeMembershipId: target.id, revokedAt: null },
      data: { revokedAt: now, revocationReason: "school_access_suspended" },
    });
    await tx.authorizationVersion.upsert({ where: { schoolId: id },
      create: { context: "SCHOOL", scopeKey: "school:" + id, schoolId: id, version: 2 },
      update: { version: { increment: 1 } },
    });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
      action: access === "suspend" ? "school.account.access_suspended" : "school.account.access_restored",
      entityType: "School", entityId: id, metadata: { assignmentId, membershipId: target.id, reason: explanation },
    });
    return { updated: true };
  });
}
