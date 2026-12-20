import "server-only";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import type { ParentShellContext } from "@/features/parent-portal/parent-portal-config";

export async function resolveParentShellContext(): Promise<ParentShellContext | null> {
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
        const link = await tx.guardianAccountLink.findFirst({
          where: {
            schoolId: actor.schoolId!,
            userId: actor.userId,
            membershipId: actor.membershipId!,
            status: "ACTIVE",
          },
          include: {
            guardian: {
              select: {
                id: true,
                fullName: true,
                email: true,
                phone: true,
              },
            },
          },
        });
        if (!link) return null;

        const school = await tx.school.findFirst({
          where: { id: actor.schoolId! },
          select: { defaultTimezone: true },
        });
        const schoolProfile = await tx.schoolProfile.findFirst({
          where: { schoolId: actor.schoolId! },
          select: { logoAssetId: true },
        });
        const relationships = await tx.studentGuardianRelationship.findMany({
          where: {
            schoolId: actor.schoolId!,
            guardianId: link.guardianId,
            status: "ACTIVE",
            verifiedAt: { not: null },
          },
          include: {
            student: {
              select: {
                id: true,
                preferredDisplayName: true,
                admissionNumber: true,
                photoAssetId: true,
                enrollments: {
                  include: {
                    branch: { select: { name: true } },
                    academicSession: {
                      select: { id: true, name: true, isCurrent: true, startDate: true },
                    },
                  },
                  orderBy: [
                    { academicSession: { isCurrent: "desc" } },
                    { academicSession: { startDate: "desc" } },
                    { createdAt: "desc" },
                  ],
                  take: 1,
                },
              },
            },
          },
          orderBy: [{ isPrimaryContact: "desc" }, { createdAt: "asc" }],
          take: 20,
        });

        const firstStudentId = relationships[0]?.student.id ?? null;
        const studentIds = relationships.map((r) => r.student.id);

        const transportRows =
          studentIds.length > 0
            ? await tx.studentTransportAllocation.findMany({
                where: { schoolId: actor.schoolId!, studentId: { in: studentIds }, status: "ACTIVE" },
                select: { studentId: true },
              })
            : [];
        const hostelRows =
          studentIds.length > 0
            ? await tx.hostelAllocation.findMany({
                where: { schoolId: actor.schoolId!, studentId: { in: studentIds }, status: "ACTIVE" },
                select: { studentId: true },
              })
            : [];
        const libraryRows =
          studentIds.length > 0
            ? await tx.libraryMember.findMany({
                where: { schoolId: actor.schoolId!, studentId: { in: studentIds }, status: "ACTIVE" },
                select: { studentId: true },
              })
            : [];

        const transportSet = new Set(transportRows.map((r) => r.studentId));
        const hostelSet = new Set(hostelRows.map((r) => r.studentId));
        const librarySet = new Set(libraryRows.map((r) => r.studentId));

        return {
          guardianName: link.guardian.fullName,
          guardianEmail: link.guardian.email,
          guardianPhone: link.guardian.phone,
          schoolTimezone: school?.defaultTimezone ?? "Asia/Kolkata",
          schoolLogoUrl:
            schoolProfile?.logoAssetId && firstStudentId
              ? `/api/v1/school/self-service/parent/assets?kind=SCHOOL_LOGO&studentId=${encodeURIComponent(firstStudentId)}`
              : null,
          children: relationships.map((rel) => {
            const enr = rel.student.enrollments[0] ?? null;
            return {
              id: rel.student.id,
              relationshipId: rel.id,
              relationshipType: rel.relationshipType,
              isPrimaryContact: rel.isPrimaryContact,
              name: rel.student.preferredDisplayName,
              admissionNumber: rel.student.admissionNumber,
              rollNumber: enr?.rollNumber ?? null,
              className: enr?.className ?? null,
              sectionName: enr?.sectionName ?? null,
              branchName: enr?.branch.name ?? null,
              academicSessionId: enr?.academicSession.id ?? null,
              academicSessionName: enr?.academicSession.name ?? null,
              enrollmentStatus: enr?.status ?? null,
              photoUrl: rel.student.photoAssetId
                ? `/api/v1/school/self-service/parent/assets?kind=PHOTO&studentId=${encodeURIComponent(rel.student.id)}`
                : null,
              permissions: {
                academics: rel.canAccessAcademics,
                attendance: rel.canAccessAttendance,
                fees: rel.canAccessFees,
                documents: rel.canAccessDocuments,
                notifications: rel.canReceiveNotifications,
              },
              hasTransport: transportSet.has(rel.student.id),
              hasHostel: hostelSet.has(rel.student.id),
              hasLibrary: librarySet.has(rel.student.id),
            };
          }),
        };
      },
    );
  } catch {
    return null;
  }
}
