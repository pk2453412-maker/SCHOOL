import "server-only";
import { calculateStudentAttendancePercentage } from "@arclivo/attendance";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { resolveEffectiveAttendancePolicyInTx } from "@/server/attendance/attendance-auth";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext, WorkspaceError } from "./workspace.service";
import { z } from "zod";

export async function getVerifiedGuardianAttendance(yearMonth?: string, studentId?: string) {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId)
    throw new WorkspaceError("Sign in to access linked attendance.", 401, "UNAUTHENTICATED");
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY")
    throw new WorkspaceError(workspace.message, 403, workspace.status);

  const parsedStudentId =
    studentId === undefined ? undefined : z.string().uuid().safeParse(studentId);
  if (parsedStudentId && !parsedStudentId.success)
    throw new WorkspaceError("Child selection is invalid.", 400, "INVALID_STUDENT_ID");

  const month = yearMonth ?? new Date().toISOString().slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    throw new WorkspaceError("Month must use YYYY-MM format.", 400, "INVALID_MONTH");
  const [year, monthNumber] = month.split("-").map(Number);
  const start = new Date(Date.UTC(year!, monthNumber! - 1, 1));
  const end = new Date(Date.UTC(year!, monthNumber!, 1));

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
    async (tx) => {
      const guardianLink = await tx.guardianAccountLink.findFirst({
        where: {
          schoolId: actor.schoolId!,
          userId: actor.userId,
          membershipId: actor.membershipId!,
          status: "ACTIVE",
        },
        select: { guardianId: true },
      });
      if (!guardianLink)
        throw new WorkspaceError(
          "No active guardian identity is linked to this membership.",
          403,
          "GUARDIAN_LINK_REQUIRED",
        );

      const relationships = await tx.studentGuardianRelationship.findMany({
        where: {
          schoolId: actor.schoolId!,
          guardianId: guardianLink.guardianId,
          status: "ACTIVE",
          verifiedAt: { not: null },
          canAccessAttendance: true,
        },
        include: {
          student: {
            select: {
              id: true,
              admissionNumber: true,
              preferredDisplayName: true,
              enrollments: {
                where: {
                  status: "ACTIVE",
                  ...(workspace.context.academicSessionId
                    ? { academicSessionId: workspace.context.academicSessionId }
                    : {}),
                },
                orderBy: { enrollmentDate: "desc" },
                take: 1,
                select: { branchId: true },
              },
            },
          },
        },
        orderBy: { createdAt: "asc" },
        take: 20,
      });

      const selectedRelationships = parsedStudentId?.success
        ? relationships.filter(({ student }) => student.id === parsedStudentId.data)
        : relationships;
      if (parsedStudentId?.success && selectedRelationships.length === 0)
        throw new WorkspaceError(
          "This child is not available through an active guardian attendance relationship.",
          404,
          "GUARDIAN_RELATIONSHIP_NOT_FOUND",
        );

      const children = await Promise.all(
        selectedRelationships.map(async (relationship) => {
          const student = relationship.student;
          if (!workspace.context.academicSessionId) {
            return {
              studentId: student.id,
              studentName: student.preferredDisplayName,
              admissionNumber: student.admissionNumber,
              month,
              daysRecorded: 0,
              percentage: {
                status: "UNAVAILABLE" as const,
                reason: "No academic session is selected for this workspace.",
              },
              days: [],
            };
          }
          const enrollment = student.enrollments[0];
          if (!enrollment) {
            return {
              studentId: student.id,
              studentName: student.preferredDisplayName,
              admissionNumber: student.admissionNumber,
              month,
              daysRecorded: 0,
              percentage: {
                status: "UNAVAILABLE" as const,
                reason: "No active enrollment is available for this session.",
              },
              days: [],
            };
          }
          const [records, policy] = await Promise.all([
            tx.studentDailyAttendance.findMany({
              where: {
                schoolId: actor.schoolId!,
                studentId: student.id,
                attendanceDate: { gte: start, lt: end },
                academicSessionId: workspace.context.academicSessionId,
              },
              orderBy: { attendanceDate: "asc" },
              take: 32,
              select: { id: true, attendanceDate: true, status: true, isLate: true },
            }),
            resolveEffectiveAttendancePolicyInTx(tx, actor.schoolId!, {
              audience: "STUDENT",
              branchId: enrollment.branchId,
              academicSessionId: workspace.context.academicSessionId,
              onDate: `${month}-01`,
            }),
          ]);
          const percentage = calculateStudentAttendancePercentage(
            records.map((record) => ({
              attendanceDate: record.attendanceDate.toISOString().slice(0, 10),
              status: record.status as Parameters<
                typeof calculateStudentAttendancePercentage
              >[0][number]["status"],
            })),
            policy,
          );
          return {
            studentId: student.id,
            studentName: student.preferredDisplayName,
            admissionNumber: student.admissionNumber,
            month,
            daysRecorded: records.filter(
              (record) => record.status !== "NOT_MARKED" && record.status !== "NOT_REQUIRED",
            ).length,
            percentage,
            days: records.map((record) => ({
              date: record.attendanceDate.toISOString().slice(0, 10),
              status: record.status,
              isLate: record.isLate,
            })),
          };
        }),
      );
      return {
        availableChildren: relationships.map(({ student }) => ({
          studentId: student.id,
          studentName: student.preferredDisplayName,
          admissionNumber: student.admissionNumber,
        })),
        children,
      };
    },
  );
}
