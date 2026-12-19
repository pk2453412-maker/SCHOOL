import "server-only";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext, WorkspaceError } from "./workspace.service";

async function resolveActor() {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) {
    throw new WorkspaceError("Sign in to access your personal profile.", 401, "UNAUTHENTICATED");
  }
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY") {
    throw new WorkspaceError(workspace.message, 403, workspace.status);
  }
  return { actor, workspace };
}

export async function getOwnStudentProfile() {
  const { actor, workspace } = await resolveActor();
  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId!, actorId: actor.userId, actorMembershipId: actor.membershipId! },
    async (tx) => {
      const link = await tx.studentAccountLink.findFirst({
        where: {
          schoolId: actor.schoolId!,
          userId: actor.userId,
          membershipId: actor.membershipId!,
          status: "ACTIVE",
        },
        select: { studentId: true },
      });
      if (!link) {
        throw new WorkspaceError(
          "No active student identity is linked to this membership.",
          403,
          "STUDENT_LINK_REQUIRED",
        );
      }
      const student = await tx.student.findFirst({
        where: { id: link.studentId, schoolId: actor.schoolId!, archivedAt: null },
        select: {
          preferredDisplayName: true,
          admissionNumber: true,
          status: true,
          admissionDate: true,
          currentBranch: { select: { name: true } },
          enrollments: {
            where: {
              status: "ACTIVE",
              ...(workspace.context.academicSessionId
                ? { academicSessionId: workspace.context.academicSessionId }
                : {}),
            },
            orderBy: { enrollmentDate: "desc" },
            take: 1,
            select: {
              className: true,
              sectionName: true,
              rollNumber: true,
              status: true,
              branch: { select: { name: true } },
              academicSession: { select: { id: true, code: true, name: true } },
            },
          },
        },
      });
      if (!student) {
        throw new WorkspaceError("Student profile was not found.", 404, "STUDENT_NOT_FOUND");
      }
      const enrollment = student.enrollments[0] ?? null;
      return {
        schoolName: workspace.branding.schoolName,
        name: student.preferredDisplayName,
        admissionNumber: student.admissionNumber,
        studentStatus: student.status,
        admissionDate: student.admissionDate.toISOString().slice(0, 10),
        branchName: enrollment?.branch.name ?? student.currentBranch?.name ?? null,
        className: enrollment?.className ?? null,
        sectionName: enrollment?.sectionName ?? null,
        rollNumber: enrollment?.rollNumber ?? null,
        enrollmentStatus: enrollment?.status ?? "NOT_ENROLLED",
        academicSession: enrollment?.academicSession ?? null,
      };
    },
  );
}

export async function getOwnEmployeeProfile() {
  const { actor } = await resolveActor();
  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId!, actorId: actor.userId, actorMembershipId: actor.membershipId! },
    async (tx) => {
      const link = await tx.employeeAccountLink.findFirst({
        where: {
          schoolId: actor.schoolId!,
          userId: actor.userId,
          membershipId: actor.membershipId!,
          status: "ACTIVE",
        },
        select: { employeeId: true },
      });
      if (!link) {
        throw new WorkspaceError(
          "No active employee identity is linked to this membership.",
          403,
          "EMPLOYEE_LINK_REQUIRED",
        );
      }
      const employee = await tx.employee.findFirst({
        where: { id: link.employeeId, schoolId: actor.schoolId!, status: "ACTIVE" },
        select: {
          displayName: true,
          employeeCode: true,
          officialEmail: true,
          personalPhone: true,
          employmentType: true,
          joiningDate: true,
          status: true,
          currentBranch: { select: { name: true } },
          currentDepartment: { select: { name: true } },
          currentDesignation: { select: { name: true } },
          identityCards: {
            where: {
              status: "ACTIVE",
              revokedAt: null,
              OR: [{ expiresAt: null }, { expiresAt: { gte: new Date(new Date().toISOString().slice(0, 10)) } }],
            },
            orderBy: { issuedAt: "desc" },
            take: 1,
            select: { cardNumber: true, qrReferenceCode: true, expiresAt: true },
          },
        },
      });
      if (!employee) {
        throw new WorkspaceError("Employee profile was not found.", 404, "EMPLOYEE_NOT_FOUND");
      }
      return {
        name: employee.displayName,
        employeeCode: employee.employeeCode,
        officialEmail: employee.officialEmail,
        personalPhone: employee.personalPhone,
        employmentType: employee.employmentType,
        joiningDate: employee.joiningDate.toISOString().slice(0, 10),
        status: employee.status,
        branchName: employee.currentBranch?.name ?? null,
        departmentName: employee.currentDepartment?.name ?? null,
        designationName: employee.currentDesignation?.name ?? null,
        idCard: employee.identityCards[0] ?? null,
      };
    },
  );
}
