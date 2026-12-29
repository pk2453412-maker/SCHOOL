import "server-only";
import { hasTeacherRole, teacherDashboardAccess } from "@arclivo/portal-core";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  DEFAULT_TEACHER_ACCESS,
  type TeacherShellContext,
} from "@/features/teacher-portal/teacher-portal-config";
import { getLocalClockInTimezone } from "./portal-time";
import { resolveSchoolWorkspaceContext } from "./workspace.service";

export async function resolveTeacherShellContext(): Promise<TeacherShellContext | null> {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId) return null;

  try {
    const workspace = await resolveSchoolWorkspaceContext({ actor });
    if (workspace.status !== "READY") return null;
    if (!hasTeacherRole(workspace.context.roleKeys)) return null;

    const combinedPermissions = [
      ...workspace.context.permissions,
      ...workspace.context.scopedPermissions,
    ];
    const access = {
      ...DEFAULT_TEACHER_ACCESS,
      ...teacherDashboardAccess(combinedPermissions, workspace.context.enabledFeatures),
    };
    const selectedBranchId =
      workspace.context.branchScopeMode === "SINGLE_BRANCH" ? workspace.context.branchId : undefined;
    const branchFilter = selectedBranchId
      ? { branchId: selectedBranchId }
      : workspace.context.hasSchoolWideAccess
        ? {}
        : { branchId: { in: workspace.context.authorizedBranchIds } };
    const sessionId = workspace.context.academicSessionId ?? null;
    const sessionFilter = sessionId ? { academicSessionId: sessionId } : {};

    return await withTenantTransaction(
      getPrismaClient(),
      {
        schoolId: actor.schoolId,
        actorId: actor.userId,
        actorMembershipId: actor.membershipId,
      },
      async (tx) => {
        const [empLink, school] = await Promise.all([
          tx.employeeAccountLink.findFirst({
            where: {
              schoolId: actor.schoolId!,
              userId: actor.userId,
              membershipId: actor.membershipId!,
              status: "ACTIVE",
              employee: { status: "ACTIVE" },
            },
            select: {
              employeeId: true,
              employee: {
                select: {
                  displayName: true,
                  employeeCode: true,
                  currentDesignation: { select: { name: true } },
                },
              },
            },
          }),
          tx.school.findFirstOrThrow({
            where: { id: actor.schoolId! },
            select: { defaultTimezone: true },
          }),
        ]);

        if (!empLink) return null;

        const tz = workspace.context.timezone || school.defaultTimezone || "UTC";
        const clock = getLocalClockInTimezone(tz);
        const todayDt = new Date(`${clock.dateIso}T00:00:00.000Z`);

        const [teachingCount, classTeacherAssigns, directSections] = await Promise.all([
          tx.teacherAcademicAssignment.count({
            where: {
              schoolId: actor.schoolId!,
              employeeId: empLink.employeeId,
              status: "ACTIVE",
              effectiveFrom: { lte: todayDt },
              ...branchFilter,
              ...sessionFilter,
              AND: [
                { OR: [{ effectiveTo: null }, { effectiveTo: { gte: todayDt } }] },
                { academicClass: { status: "ACTIVE", archivedAt: null } },
                { OR: [{ sectionId: null }, { section: { status: "ACTIVE" } }] },
              ],
            },
          }),
          tx.classTeacherAssignment.findMany({
            where: {
              schoolId: actor.schoolId!,
              employeeId: empLink.employeeId,
              isActive: true,
              effectiveFrom: { lte: todayDt },
              OR: [{ effectiveTo: null }, { effectiveTo: { gte: todayDt } }],
              section: {
                status: "ACTIVE",
                academicClass: { status: "ACTIVE", archivedAt: null },
              },
              ...branchFilter,
              ...sessionFilter,
            },
            include: {
              section: { include: { academicClass: { select: { name: true } } } },
            },
            take: 10,
          }),
          tx.classSection.findMany({
            where: {
              schoolId: actor.schoolId!,
              status: "ACTIVE",
              academicClass: { status: "ACTIVE", archivedAt: null },
              ...branchFilter,
              ...sessionFilter,
              OR: [
                { classTeacherEmployeeId: empLink.employeeId },
                { assistantClassTeacherEmployeeId: empLink.employeeId },
              ],
            },
            include: { academicClass: { select: { name: true } } },
            take: 10,
          }),
        ]);

        const homeroomLabels = new Set<string>();
        for (const ct of classTeacherAssigns) {
          homeroomLabels.add(`${ct.section.academicClass.name} ${ct.section.name}`.trim());
        }
        for (const ds of directSections) {
          homeroomLabels.add(`${ds.academicClass.name} ${ds.name}`.trim());
        }

        const isClassTeacher = homeroomLabels.size > 0;
        const hasTeachingAssignment = teachingCount > 0 || isClassTeacher;
        const isArchivedSession = Boolean(
          workspace.currentSession &&
            (workspace.currentSession.isLocked ||
              workspace.currentSession.status === "ARCHIVED" ||
              workspace.currentSession.status === "COMPLETED"),
        );

        return {
          schoolId: workspace.context.schoolId,
          userId: workspace.user.id,
          employeeId: empLink.employeeId,
          teacherName: empLink.employee.displayName,
          employeeCode: empLink.employee.employeeCode,
          designation: empLink.employee.currentDesignation?.name ?? null,
          branchId: selectedBranchId ?? workspace.currentBranch?.id ?? null,
          branchName: workspace.currentBranch?.name ?? null,
          academicSessionId: sessionId,
          academicSessionName: workspace.currentSession?.name ?? null,
          isArchivedSession,
          isClassTeacher,
          classTeacherSummary: homeroomLabels.size > 0 ? [...homeroomLabels].join(", ") : null,
          hasTeachingAssignment,
          libraryDuty:workspace.context.enabledFeatures.includes("library")&&workspace.context.permissions.includes("library.view"),
          access,
        };
      },
    );
  } catch {
    return null;
  }
}
