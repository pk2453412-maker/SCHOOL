import "server-only";
import { studentAcademicAccess } from "@arclivo/portal-core";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getEffectiveSchoolAuthorizationSummaryInTransaction } from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  DEFAULT_STUDENT_CAPABILITIES,
  type StudentShellContext,
} from "@/features/student-portal/student-portal-config";

export async function resolveStudentShellContext(): Promise<StudentShellContext | null> {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) return null;

  try {
    return await withTenantTransaction(
      getPrismaClient(),
      {
        schoolId: actor.schoolId,
        actorId: actor.userId,
        actorMembershipId: actor.membershipId,
      },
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
        if (!link) return null;

        const [
          student,
          schoolProfile,
          enrollment,
          summary,
          libraryMember,
          transportAlloc,
          hostelAlloc,
        ] = await Promise.all([
          tx.student.findFirst({
            where: { schoolId: actor.schoolId!, id: link.studentId },
            select: {
              preferredDisplayName: true,
              admissionNumber: true,
              photoAssetId: true,
            },
          }),
          tx.schoolProfile.findFirst({
            where: { schoolId: actor.schoolId! },
            select: { logoAssetId: true },
          }),
          tx.studentEnrollment.findFirst({
            where: { schoolId: actor.schoolId!, studentId: link.studentId },
            include: {
              branch: { select: { name: true } },
              academicSession: {
                select: {
                  name: true,
                  code: true,
                  status: true,
                  isCurrent: true,
                  isLocked: true,
                },
              },
            },
            orderBy: [
              { academicSession: { isCurrent: "desc" } },
              { academicSession: { startDate: "desc" } },
              { createdAt: "desc" },
            ],
          }),
          getEffectiveSchoolAuthorizationSummaryInTransaction(tx, actor),
          tx.libraryMember
            .findFirst({
              where: { schoolId: actor.schoolId!, studentId: link.studentId, status: "ACTIVE" },
              select: { id: true },
            })
            .catch(() => null),
          tx.studentTransportAllocation
            .findFirst({
              where: { schoolId: actor.schoolId!, studentId: link.studentId, status: "ACTIVE" },
              select: { id: true },
            })
            .catch(() => null),
          tx.hostelAllocation
            .findFirst({
              where: { schoolId: actor.schoolId!, studentId: link.studentId, status: "ACTIVE" },
              select: { id: true },
            })
            .catch(() => null),
        ]);

        const canViewFees = summary.grants.some(
          (g) => g.permissionKey === "fees.view" || g.permissionKey === "school.fees.view",
        );

        const isArchivedSession = Boolean(
          enrollment &&
            (enrollment.academicSession.isLocked ||
              enrollment.academicSession.status === "ARCHIVED" ||
              enrollment.academicSession.status === "COMPLETED" ||
              enrollment.status !== "ACTIVE"),
        );

        return {
          studentName: student?.preferredDisplayName ?? null,
          admissionNumber: student?.admissionNumber ?? null,
          rollNumber: enrollment?.rollNumber ?? null,
          className: enrollment?.className ?? null,
          sectionName: enrollment?.sectionName ?? null,
          academicSessionName: enrollment?.academicSession.name ?? null,
          branchName: enrollment?.branch.name ?? null,
          photoUrl: student?.photoAssetId ? "/api/v1/school/self-service/student/photo" : null,
          schoolLogoUrl: schoolProfile?.logoAssetId
            ? "/api/v1/school/self-service/student/school-logo"
            : null,
          isArchivedSession,
          capabilities: {
            ...DEFAULT_STUDENT_CAPABILITIES,
            ...studentAcademicAccess(new Set([...summary.grants, ...(summary.scopedGrants ?? [])].map(g => g.permissionKey))),
            canViewFees,
            hasLibrary: Boolean(libraryMember),
            hasTransport: Boolean(transportAlloc),
            hasHostel: Boolean(hostelAlloc),
            hasDocuments: true,
          },
        };
      },
    );
  } catch {
    return null;
  }
}
