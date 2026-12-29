import "server-only";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  availablePortalWorkspaces,
  type PortalIdentityLinks,
  type WorkspaceKind,
} from "@arclivo/portal-core";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getLocalClockInTimezone } from "./portal-time";
import { resolveSchoolWorkspaceContext, WorkspaceError } from "./workspace.service";

export async function getSelfServiceHome() {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId)
    throw new WorkspaceError(
      "Sign in to access your self-service workspace.",
      401,
      "UNAUTHENTICATED",
    );
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY")
    throw new WorkspaceError(workspace.message, 403, workspace.status);

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: actor.schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId,
    },
    async (tx) => {
      const [studentRows, guardianRows, employeeRows] = await Promise.all([
        tx.$queryRaw<
          Array<{
            id: string;
            name: string;
            admission_number: string;
            enrollment_status: string | null;
            class_name: string | null;
            section_name: string | null;
          }>
        >`
        SELECT s.id::text, s.preferred_display_name AS name, s.admission_number,
          e.status::text AS enrollment_status, e.class_name, e.section_name
        FROM student_account_links l
        JOIN students s ON s.id = l.student_id AND s.school_id = l.school_id
        LEFT JOIN student_enrollments e ON e.student_id = s.id AND e.school_id = s.school_id
          AND e.status = 'ACTIVE' AND e.academic_session_id = ${workspace.context.academicSessionId}::uuid
        WHERE l.school_id = ${actor.schoolId}::uuid AND l.user_id = ${actor.userId}::uuid
          AND l.membership_id = ${actor.membershipId}::uuid AND l.status = 'ACTIVE'
        ORDER BY s.preferred_display_name LIMIT 10
      `,
        tx.$queryRaw<
          Array<{
            id: string;
            name: string;
            admission_number: string;
            relationship_id: string;
            class_name: string | null;
            section_name: string | null;
            can_access_academics: boolean;
            can_access_attendance: boolean;
            can_access_fees: boolean;
            can_access_documents: boolean;
            can_receive_notifications: boolean;
          }>
        >`
        SELECT s.id::text, s.preferred_display_name AS name, s.admission_number, r.id::text AS relationship_id,
          e.class_name, e.section_name, r.can_access_academics, r.can_access_attendance,
          r.can_access_fees, r.can_access_documents, r.can_receive_notifications
        FROM guardian_account_links gl
        JOIN student_guardians g ON g.id = gl.guardian_id AND g.school_id = gl.school_id
        JOIN student_guardian_relationships r ON r.guardian_id = g.id AND r.school_id = g.school_id
        JOIN students s ON s.id = r.student_id AND s.school_id = r.school_id
        LEFT JOIN LATERAL (
          SELECT enrollment.class_name, enrollment.section_name FROM student_enrollments enrollment
          WHERE enrollment.student_id = s.id AND enrollment.school_id = s.school_id
            AND enrollment.academic_session_id = ${workspace.context.academicSessionId}::uuid
            AND enrollment.status = 'ACTIVE'
          ORDER BY enrollment.enrollment_date DESC, enrollment.id DESC LIMIT 1
        ) e ON true
        WHERE gl.school_id = ${actor.schoolId}::uuid AND gl.user_id = ${actor.userId}::uuid
          AND gl.membership_id = ${actor.membershipId}::uuid AND gl.status = 'ACTIVE'
          AND r.status = 'ACTIVE' AND r.verified_at IS NOT NULL AND r.revoked_at IS NULL AND s.archived_at IS NULL
        ORDER BY s.preferred_display_name LIMIT 20
      `,
        tx.$queryRaw<
          Array<{ id: string; name: string; employee_number: string; designation: string | null }>
        >`
        SELECT e.id::text, e.display_name AS name, e.employee_code AS employee_number, d.name AS designation
        FROM employee_account_links l
        JOIN employees e ON e.id = l.employee_id AND e.school_id = l.school_id
        LEFT JOIN hr_designations d ON d.id = e.current_designation_id AND d.school_id = e.school_id
        WHERE l.school_id = ${actor.schoolId}::uuid AND l.user_id = ${actor.userId}::uuid
          AND l.membership_id = ${actor.membershipId}::uuid AND l.status = 'ACTIVE'
        LIMIT 1
      `,
      ]);
      const roleKeys = new Set(workspace.context.roleKeys.map((key) => key.toUpperCase()));
      const hasTeacherRole = ["TEACHER", "CLASS_TEACHER", "SUBJECT_TEACHER"].some((key) =>
        roleKeys.has(key),
      );
      const clock = getLocalClockInTimezone(workspace.context.timezone ?? "UTC");
      const todayDt = new Date(`${clock.dateIso}T00:00:00.000Z`);
      const [teacherAssignment, classTeacherAssignment, sectionTeacherAssignment] =
        employeeRows[0] && hasTeacherRole
          ? await Promise.all([
              tx.teacherAcademicAssignment.findFirst({
                where: {
                  schoolId: actor.schoolId!,
                  employeeId: employeeRows[0].id,
                  status: "ACTIVE",
                  effectiveFrom: { lte: todayDt },
                  AND: [
                    { OR: [{ effectiveTo: null }, { effectiveTo: { gte: todayDt } }] },
                    { academicClass: { status: "ACTIVE", archivedAt: null } },
                    { OR: [{ sectionId: null }, { section: { status: "ACTIVE" } }] },
                  ],
                  ...(workspace.context.academicSessionId
                    ? { academicSessionId: workspace.context.academicSessionId }
                    : {}),
                },
                select: { id: true },
              }),
              tx.classTeacherAssignment.findFirst({
                where: {
                  schoolId: actor.schoolId!,
                  employeeId: employeeRows[0].id,
                  isActive: true,
                  effectiveFrom: { lte: todayDt },
                  OR: [{ effectiveTo: null }, { effectiveTo: { gte: todayDt } }],
                  section: {
                    status: "ACTIVE",
                    academicClass: { status: "ACTIVE", archivedAt: null },
                  },
                  ...(workspace.context.academicSessionId
                    ? { academicSessionId: workspace.context.academicSessionId }
                    : {}),
                },
                select: { id: true },
              }),
              tx.classSection.findFirst({
                where: {
                  schoolId: actor.schoolId!,
                  status: "ACTIVE",
                  academicClass: { status: "ACTIVE", archivedAt: null },
                  OR: [
                    { classTeacherEmployeeId: employeeRows[0].id },
                    { assistantClassTeacherEmployeeId: employeeRows[0].id },
                  ],
                  ...(workspace.context.academicSessionId
                    ? { academicSessionId: workspace.context.academicSessionId }
                    : {}),
                },
                select: { id: true },
              }),
            ])
          : [null, null, null];
      const isClassTeacher =
        hasTeacherRole && Boolean(classTeacherAssignment || sectionTeacherAssignment);
      const links: PortalIdentityLinks = {
        student: studentRows.length > 0,
        parent: guardianRows.length > 0,
        teacher: hasTeacherRole && Boolean(teacherAssignment || isClassTeacher),
        employee: employeeRows.length > 0,
      };
      const availableWorkspaces: WorkspaceKind[] = availablePortalWorkspaces(links);
      return {
        school: {
          name: workspace.branding.schoolName,
          logoUrl: workspace.branding.logoUrl,
          timezone: workspace.context.timezone ?? "Asia/Kolkata",
        },
        availableWorkspaces,
        identities: {
          student: studentRows,
          children: guardianRows,
          employee: employeeRows[0]
            ? {
                ...employeeRows[0],
                isTeacher: links.teacher,
                isClassTeacher,
              }
            : null,
        },
        teacherAccess: links.teacher,
        classTeacherAccess: isClassTeacher,
        note:
          availableWorkspaces.length === 0
            ? "Your school account is active, but no student, verified guardian, employee, or teacher workspace is linked yet. Contact your school administrator."
            : null,
      };
    },
  );
}

export async function getOwnStudentAttendance() {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId)
    throw new WorkspaceError("Sign in to access student attendance.", 401, "UNAUTHENTICATED");
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY")
    throw new WorkspaceError(workspace.message, 403, workspace.status);

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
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
      if (!link)
        throw new WorkspaceError(
          "No active student identity is linked to this account.",
          403,
          "STUDENT_LINK_REQUIRED",
        );

      const records = await tx.studentDailyAttendance.findMany({
        where: {
          schoolId: actor.schoolId!,
          studentId: link.studentId,
          ...(workspace.context.academicSessionId
            ? { academicSessionId: workspace.context.academicSessionId }
            : {}),
        },
        orderBy: { attendanceDate: "desc" },
        take: 90,
        select: { id: true, attendanceDate: true, status: true, isLate: true },
      });
      const counts = records.reduce<Record<string, number>>((acc, row) => {
        acc[row.status] = (acc[row.status] ?? 0) + 1;
        return acc;
      }, {});
      return {
        academicSessionId: workspace.context.academicSessionId,
        recordedDays: records.filter(
          (row) => row.status !== "NOT_MARKED" && row.status !== "NOT_REQUIRED",
        ).length,
        unmarkedDays: counts.NOT_MARKED ?? 0,
        counts,
        recent: records.map((row) => ({
          id: row.id,
          date: row.attendanceDate.toISOString().slice(0, 10),
          status: row.status,
          isLate: row.isLate,
        })),
      };
    },
  );
}

export async function getOwnEmployeeAttendance(yearMonth?: string) {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId)
    throw new WorkspaceError("Sign in to access employee attendance.", 401, "UNAUTHENTICATED");
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY")
    throw new WorkspaceError(workspace.message, 403, workspace.status);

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
      const link = await tx.employeeAccountLink.findFirst({
        where: {
          schoolId: actor.schoolId!,
          userId: actor.userId,
          membershipId: actor.membershipId!,
          status: "ACTIVE",
        },
        select: { employeeId: true },
      });
      if (!link)
        throw new WorkspaceError(
          "No active employee identity is linked to this membership.",
          403,
          "EMPLOYEE_LINK_REQUIRED",
        );

      const rows = await tx.employeeDailyAttendance.findMany({
        where: {
          schoolId: actor.schoolId!,
          employeeId: link.employeeId,
          attendanceDate: { gte: start, lt: end },
        },
        orderBy: { attendanceDate: "asc" },
        take: 32,
        select: {
          id: true,
          attendanceDate: true,
          status: true,
          firstCheckInAt: true,
          lastCheckOutAt: true,
          workedMinutes: true,
          lateMinutes: true,
          isIncompleteCheckout: true,
          isFinalized: true,
        },
      });
      const counts: Record<string, number> = {};
      for (const row of rows) counts[row.status] = (counts[row.status] ?? 0) + 1;
      return {
        month,
        daysRecorded: rows.length,
        counts,
        days: rows.map((row) => ({
          id: row.id,
          date: row.attendanceDate.toISOString().slice(0, 10),
          status: row.status,
          checkInAt: row.firstCheckInAt?.toISOString() ?? null,
          checkOutAt: row.lastCheckOutAt?.toISOString() ?? null,
          workedMinutes: row.workedMinutes,
          lateMinutes: row.lateMinutes,
          incompleteCheckout: row.isIncompleteCheckout,
          finalized: row.isFinalized,
        })),
      };
    },
  );
}

export async function getOwnEmployeeLeaveOverview() {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId)
    throw new WorkspaceError("Sign in to access employee leave.", 401, "UNAUTHENTICATED");
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY")
    throw new WorkspaceError(workspace.message, 403, workspace.status);

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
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
      if (!link)
        throw new WorkspaceError(
          "No active employee identity is linked to this membership.",
          403,
          "EMPLOYEE_LINK_REQUIRED",
        );

      const [leaveTypes, applications] = await Promise.all([
        tx.leaveType.findMany({
          where: {
            schoolId: actor.schoolId!,
            isActive: true,
            applicableAudience: { in: ["EMPLOYEE", "BOTH"] },
          },
          select: { id: true, code: true, name: true, isPaid: true, allowHalfDay: true },
          orderBy: { name: "asc" },
        }),
        tx.leaveApplication.findMany({
          where: {
            schoolId: actor.schoolId!,
            employeeId: link.employeeId,
            applicantKind: "EMPLOYEE",
          },
          include: {
            leaveType: { select: { name: true, code: true } },
            approvals: { select: { comments: true }, orderBy: { createdAt: "desc" }, take: 1 },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        }),
      ]);
      return {
        leaveTypes,
        applications: applications.map((application) => ({
          id: application.id,
          leaveType: application.leaveType.name,
          startDate: application.startDate.toISOString().slice(0, 10),
          endDate: application.endDate.toISOString().slice(0, 10),
          calculatedDays: application.calculatedDaysHundredths / 100,
          status: application.status,
          reason: application.generalReason,
          schoolResponse: application.approvals[0]?.comments ?? null,
        })),
      };
    },
  );
}

export async function getVerifiedGuardianStudentLeaveOverview(studentId?: string | null) {
  const actor = await getVerifiedSchoolActor();
  if (!actor?.schoolId || !actor.membershipId)
    throw new WorkspaceError("Sign in to access linked student leave.", 401, "UNAUTHENTICATED");
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (workspace.status !== "READY")
    throw new WorkspaceError(workspace.message, 403, workspace.status);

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
          revokedAt: null,
          student: { archivedAt: null },
          canAccessAttendance: true,
        },
        select: {
          student: {
            select: { id: true, preferredDisplayName: true, admissionNumber: true },
          },
        },
        orderBy: { createdAt: "asc" },
        take: 20,
      });
      const studentIds = studentId
        ? relationships
            .filter(({ student }) => student.id === studentId)
            .map(({ student }) => student.id)
        : relationships.map((relationship) => relationship.student.id);
      if (!studentIds.length)
        throw new WorkspaceError(
          "Leave access is unavailable for this child.",
          403,
          "GUARDIAN_CHILD_FORBIDDEN",
        );
      const [leaveTypes, applications] = await Promise.all([
        tx.leaveType.findMany({
          where: {
            schoolId: actor.schoolId!,
            isActive: true,
            applicableAudience: { in: ["STUDENT", "BOTH"] },
          },
          select: { id: true, name: true, allowHalfDay: true },
          orderBy: { name: "asc" },
          take: 50,
        }),
        studentIds.length
          ? tx.leaveApplication.findMany({
              where: {
                schoolId: actor.schoolId!,
                applicantKind: "STUDENT",
                studentId: { in: studentIds },
                submittedByUserId: actor.userId,
              },
              include: {
                student: { select: { id: true, preferredDisplayName: true } },
                leaveType: { select: { name: true } },
                approvals: {
                  where: { comments: { not: null } },
                  orderBy: { stepOrder: "desc" },
                  take: 1,
                },
              },
              orderBy: { createdAt: "desc" },
              take: 100,
            })
          : Promise.resolve([]),
      ]);
      return {
        children: relationships
          .filter(({ student }) => studentIds.includes(student.id))
          .map(({ student }) => ({
            id: student.id,
            name: student.preferredDisplayName,
            admissionNumber: student.admissionNumber,
          })),
        leaveTypes,
        applications: applications.map((application) => ({
          id: application.id,
          student: application.student
            ? { id: application.student.id, name: application.student.preferredDisplayName }
            : null,
          leaveType: application.leaveType.name,
          unitDuration: application.unitDuration,
          startDate: application.startDate.toISOString().slice(0, 10),
          endDate: application.endDate.toISOString().slice(0, 10),
          calculatedDays: application.calculatedDaysHundredths / 100,
          status: application.status,
          reason: application.generalReason,
          schoolResponse: application.approvals[0]?.comments ?? null,
        })),
      };
    },
  );
}
