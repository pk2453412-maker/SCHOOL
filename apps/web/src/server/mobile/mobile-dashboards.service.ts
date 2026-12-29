import "server-only";
import {schoolNoticesForChild} from "@/server/workspace/parent-notices";
import { hasTeacherRole, teacherDashboardAccess, isActiveOrUpcomingExam, isTeachingPeriod, pendingStudentWork } from "@arclivo/portal-core";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { z } from "zod";
import { classifyVehicleLocationStatus } from "@arclivo/operations/transport";
import { getVerifiedSchoolActorWithSession } from "@/server/authorization-context";
import {
  listAbsentTeachersForDay,
  listAttendanceCorrectionRequests,
  listEmployeeAttendanceRegister,
} from "@/server/attendance/attendance-employee.service";
import { getAttendanceAndLeaveReportSummary, listLeaveApplications } from "@/server/attendance/leave.service";
import {
  getDailyTimetableSchedule,
  listTimetables,
} from "@/server/academics/academics-timetable.service";
import {
  getTeacherWorkloadSummary,
  listAcademicCalendar,
  listTeacherAssignments,
} from "@/server/academics/academics-faculty-calendar.service";
import {
  listAcademicClasses,
  listClassSections,
  listFacilityAndTimingConfig,
  listSubjectsAndGroups,
} from "@/server/academics/academics-structure.service";
import { listSchoolAnnouncements } from "@/server/communication/inbox-announcements.service";
import { getAuthorizedDashboardPayload } from "@/server/dashboard/dashboard.service";
import { listExaminations } from "@/server/examinations/exams-setup-schedule.service";
import {
  getFinanceDashboardSummary,
  getStudentFinancialLedger,
} from "@/server/finance/fees.service";
import { listSchoolStudents } from "@/server/students/student-core.service";
import {
  countAvailableTransportDrivers,
  loadExtendedTransportDashboardExtras,
  loadLatestVehicleLocationEvents,
  loadTransportAllocationMetrics,
} from "@/server/operations/transport-dashboard-enricher";
import { canRenewLoan } from "@arclivo/library";
import {
  listVerifiedGuardianStudentResults,
} from "@/server/examinations/marks-results.service";
import {
  getOwnStudentAttendanceWorkspace,
  getOwnStudentExaminationsWorkspace,
  getOwnStudentResultsWorkspace,
  getOwnStudentExtendedProfile,
  getOwnStudentFeesIfPermitted,
  getOwnStudentNoticesAndEvents,
  getOwnStudentWeeklyTimetable,
} from "@/server/workspace/student-portal.service";
import {
  getVerifiedGuardianAttendanceDetail,
  getVerifiedGuardianChildTimetable,
  getVerifiedGuardianExaminationsOverview,
} from "@/server/workspace/parent-portal.service";
import { getLocalClockInTimezone } from "@/server/workspace/portal-time";
import { resolveTeacherScheduleForDates } from "@/server/workspace/teacher-schedule-core";
import {
  listAssignments,
  listOwnStudentAssignments,
  listVerifiedGuardianAssignments,
} from "@/server/lms/lms-assignments-quizzes.service";
import {
  listDigitalClassrooms,
  listLessonPlans,
  listSyllabuses,
  listTeacherLessonPlans,
} from "@/server/lms/lms-content.service";
import {
  getLmsAnalyticsAndProgress,
  getLmsOverviewSummary,
} from "@/server/lms/lms-operations.service";
import { saveLmsPrivateFile } from "@/server/lms/lms-auth";
import { listOwnEmployeePayslips } from "@/server/payroll/payroll.service";
import { getSchoolPendingTasks, listSchoolNotifications } from "@/server/school/school-erp.service";
import {
  getOwnEmployeeAttendance,
  getOwnEmployeeLeaveOverview,
  getSelfServiceHome,
} from "@/server/workspace/self-service.service";
import { getOwnEmployeeProfile } from "@/server/workspace/personal-profile.service";
import { listOwnEmployeeTasks } from "@/server/workspace/employee-self-service.service";
import { getParentTeacherMeetingOverview } from "@/server/workspace/parent-meetings.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import { MobileServiceError } from "./mobile-core.service";
import {
  getTeacherMarksAssignmentScopes,
  selectTeacherCurrentAndNextPeriod,
} from "./teacher-dashboard-metrics";
import {
  getPrincipalDashboardDateIso,
  countUncoveredPrincipalSlots,
  selectPrincipalApprovals,
  selectUpcomingPrincipalExams,
  selectUpcomingSchoolExams,
} from "./principal-dashboard-metrics";
import {
  resolveParentDashboardSection,
  type ParentDashboardSection,
} from "./parent-dashboard-metrics";
import {
  getStudentScheduleState,
  resolveStudentDashboardSection,
} from "./student-dashboard-metrics";

export async function getMobileStudentDashboard() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    throw new MobileServiceError("Sign in to access student dashboard.", 401, "UNAUTHENTICATED");
  }
  const schoolId = verified.actor.schoolId!;
  const unavailableSections = new Set<string>();

  const [profile, timetable, attendanceWs] = await Promise.all([
    getOwnStudentExtendedProfile(),
    getOwnStudentWeeklyTimetable(),
    resolveStudentDashboardSection(
      getOwnStudentAttendanceWorkspace(),
      "attendance",
      unavailableSections,
      null,
    ),
  ]);
  const [assignments, results, notifications] = await Promise.all([
    resolveStudentDashboardSection(
      listOwnStudentAssignments(),
      "homework",
      unavailableSections,
      [],
    ),
    resolveStudentDashboardSection(
      getOwnStudentResultsWorkspace().then(({ results }) => results),
      "results",
      unavailableSections,
      [],
    ),
    resolveStudentDashboardSection(
      listSchoolNotifications(verified.actor, { page: 0, pageSize: 6 }),
      "notifications",
      unavailableSections,
      { items: [], total: 0, unreadCount: 0, page: 0, pageSize: 6 },
    ),
  ]);
  const [noticesAndEvents, examsWs, feesOverview] = await Promise.all([
    resolveStudentDashboardSection(
      getOwnStudentNoticesAndEvents(),
      "notices",
      unavailableSections,
      { notices: [], events: [] },
    ),
    resolveStudentDashboardSection(
      getOwnStudentExaminationsWorkspace(),
      "examinations",
      unavailableSections,
      { academicSessionId: null, isArchivedSession: false, examinations: [] },
    ),
    resolveStudentDashboardSection(getOwnStudentFeesIfPermitted(), "fees", unavailableSections, {
      allowedByPolicy: false,
      reason: "Fee information is temporarily unavailable.",
      currency: "INR",
      outstandingMinor: 0,
      invoices: [],
      payments: [],
      receipts: [],
    }),
  ]);

  const studentCampusServices = await withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: verified.actor.userId, actorMembershipId: verified.actor.membershipId! },
    async (tx) => {
      const link = await tx.studentAccountLink.findFirst({
        where: {
          schoolId,
          userId: verified.actor.userId,
          membershipId: verified.actor.membershipId!,
          status: "ACTIVE",
        },
        select: { studentId: true },
      });
      if (!link) return { libraryLoans: [], transport: null, hostel: null };

      const [member, transportAlloc, hostelAlloc] = await Promise.all([
        resolveStudentDashboardSection(
          tx.libraryMember.findFirst({
            where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
            select: {
              id: true,
              loans: {
                where: { status: "ACTIVE" },
                include: {
                  copy: {
                    include: { edition: { include: { title: { select: { title: true } } } } },
                  },
                },
                orderBy: { dueAt: "asc" },
                take: 10,
              },
            },
          }),
          "library",
          unavailableSections,
          null,
        ),
        resolveStudentDashboardSection(
          tx.studentTransportAllocation.findFirst({
            where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
            orderBy: { effectiveFrom: "desc" },
            select: {
              id: true,
              routeId: true,
              serviceMode: true,
              pickupRouteStopId: true,
              dropRouteStopId: true,
            },
          }),
          "transport",
          unavailableSections,
          null,
        ),
        resolveStudentDashboardSection(
          tx.hostelAllocation.findFirst({
            where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
            orderBy: { effectiveFrom: "desc" },
            select: { id: true, hostelId: true, roomId: true, bedId: true, effectiveFrom: true },
          }),
          "hostel",
          unavailableSections,
          null,
        ),
      ]);

      return {
        libraryLoans: (member?.loans ?? []).map((loan) => ({
          id: loan.id,
          title: loan.copy.edition.title.title,
          dueAt: loan.dueAt.toISOString().slice(0, 10),
          status: loan.status,
        })),
        transport: transportAlloc,
        hostel: hostelAlloc
          ? {
              allocationId: hostelAlloc.id,
              hostelId: hostelAlloc.hostelId,
              roomId: hostelAlloc.roomId,
              bedId: hostelAlloc.bedId,
              effectiveFrom: hostelAlloc.effectiveFrom.toISOString().slice(0, 10),
            }
          : null,
      };
    },
  );

  const pendingHomework = pendingStudentWork<(typeof assignments)[number]>(assignments, timetable.date, timetable.timezone);
  const teachingSlots = (timetable.slots ?? []).filter(isTeachingPeriod);
  const ongoingClass =
    teachingSlots.find(
      (s) =>
        timetable.currentMinutesOfDay >= s.startMinute &&
        timetable.currentMinutesOfDay < s.endMinute,
    ) ?? null;
  const upcomingSlot =
    teachingSlots.find((s) => s.startMinute > timetable.currentMinutesOfDay) ?? null;
  const nextClass = ongoingClass ?? upcomingSlot ?? null;
  const dayExamSchedules = timetable.examSchedules ?? [];

  const activeExamPeriod =
    examsWs.examinations.find((e) => e.bucket === "ACTIVE") ??
    (dayExamSchedules.length > 0
      ? examsWs.examinations.find((e) => e.schedule.some((s) => s.examDate === timetable.date))
      : null) ??
    null;

  const scheduleState = getStudentScheduleState({
    currentMinutesOfDay: timetable.currentMinutesOfDay,
    isHoliday: timetable.isHoliday,
    isWeekend: Boolean(timetable.isWeekend),
    hasExam: Boolean(activeExamPeriod || dayExamSchedules.length > 0),
    teachingPeriods: teachingSlots,
  });

  const scheduledExams = examsWs.examinations.filter(isActiveOrUpcomingExam);
  const upcomingExaminations = scheduledExams
    .slice(0, 5)
    .map((e) => ({
      id: e.id,
      title: e.name,
      startDate: e.startDate,
      endDate: e.endDate,
      bucket: e.bucket,
      hasAdmitCard: Boolean(e.admitCard),
    }));

  return {
    profile,
    schoolTimezone: timetable.timezone,
    todayDate: timetable.date,
    currentTime: timetable.currentTime,
    scheduleState,
    todayHolidayName: timetable.holidayTitle,
    activeExamPeriod: activeExamPeriod
      ? {
          id: activeExamPeriod.id,
          name: activeExamPeriod.name,
          startDate: activeExamPeriod.startDate,
          endDate: activeExamPeriod.endDate,
        }
      : null,
    nextClass,
    todayClasses: timetable.slots ?? [],
    todayExamSchedules: timetable.examSchedules ?? [],
    pendingHomeworkCount: pendingHomework.length,
    pendingHomework: pendingHomework.slice(0, 6).map(({ item }) => item),
    upcomingExaminationsCount: scheduledExams.length,
    upcomingExaminations,
    upcomingEvents: noticesAndEvents.events.slice(0, 4),
    attendanceSummary: {
      todayStatus: attendanceWs?.todayStatus ?? "NOT_MARKED",
      recordedDays: attendanceWs?.overall.recordedDays ?? 0,
      presentDays: attendanceWs?.overall.presentDays ?? 0,
      absentDays: attendanceWs?.overall.absentDays ?? 0,
      leaveDays: attendanceWs?.overall.leaveDays ?? 0,
      lateDays: attendanceWs?.overall.lateDays ?? 0,
      unmarkedDays: attendanceWs?.overall.unmarkedDays ?? 0,
      percentage: attendanceWs?.overall.percentage ?? null,
    },
    publishedResultsCount: results.length,
    latestResults: results.slice(0, 3),
    announcements: noticesAndEvents.notices.slice(0, 5),
    notifications: notifications.items ?? [],
    unreadNotificationCount: notifications.unreadCount ?? 0,
    libraryReminders: studentCampusServices.libraryLoans,
    hasTransport: Boolean(studentCampusServices.transport),
    hasHostel: Boolean(studentCampusServices.hostel),
    hasFeesAccess: Boolean(feesOverview.allowedByPolicy),
    unavailableSections: [...unavailableSections],
  };
}

export async function getStudentLibraryAndTransportOverview() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");
  const schoolId = verified.actor.schoolId!;

  return withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: verified.actor.userId, actorMembershipId: verified.actor.membershipId! },
    async (tx) => {
      const link = await tx.studentAccountLink.findFirst({
        where: {
          schoolId,
          userId: verified.actor.userId,
          membershipId: verified.actor.membershipId!,
          status: "ACTIVE",
        },
        select: { studentId: true },
      });
      if (!link)
        throw new MobileServiceError("Active student link required.", 403, "STUDENT_LINK_REQUIRED");

      const [members, catalog, policies, transportAlloc, hostelAlloc] = await Promise.all([
        tx.libraryMember
          .findMany({
            where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
            orderBy: { id: "asc" },
            include: {
              loans: {
                include: {
                  copy: { include: { edition: { include: { title: true } } } },
                  renewals: {
                    select: { renewalNumber: true },
                    orderBy: { renewalNumber: "desc" },
                    take: 1,
                  },
                },
                orderBy: { issuedAt: "desc" },
                take: 25,
              },
              reservations: {
                include: { edition: { include: { title: true } } },
                orderBy: { createdAt: "desc" },
                take: 20,
              },
            },
          })
          .catch(() => []),
        tx.libraryBookTitle
          .findMany({
            where: { schoolId },
            include: {
              authors: {
                include: { author: { select: { name: true } } },
                orderBy: { sortOrder: "asc" },
              },
              editions: {
                include: {
                  category: { select: { name: true } },
                  copies: { select: { id: true, status: true, libraryId: true } },
                },
                take: 3,
              },
            },
            orderBy: { title: "asc" },
            take: 60,
          })
          .catch(() => []),
        tx.libraryPolicy
          .findMany({
            where: { schoolId, isActive: true },
            select: { libraryId: true, memberType: true, maxRenewals: true },
          })
          .catch(() => []),
        tx.studentTransportAllocation
          .findFirst({
            where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
            orderBy: { effectiveFrom: "desc" },
          })
          .catch(() => null),
        tx.hostelAllocation
          .findFirst({
            where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
            orderBy: { effectiveFrom: "desc" },
          })
          .catch(() => null),
      ]);

      let transportDetails: {
        routeName: string;
        routeCode: string;
        vehicleNo: string | null;
        vehicleName: string | null;
        serviceMode: string;
        pickupStopName: string | null;
        dropStopName: string | null;
        pickupTime: string | null;
        dropTime: string | null;
        recentTrips: Array<{ id: string; tripDate: string; direction: string; status: string }>;
        lastTrackingUpdate: string | null;
      } | null = null;

      if (transportAlloc) {
        const [route, routeStops, trips] = await Promise.all([
          tx.transportRoute.findFirst({
            where: { id: transportAlloc.routeId, schoolId },
            select: { name: true, code: true, vehicleId: true },
          }),
          tx.transportRouteStop.findMany({
            where: {
              schoolId,
              id: {
                in: [transportAlloc.pickupRouteStopId, transportAlloc.dropRouteStopId].filter(
                  (v): v is string => Boolean(v),
                ),
              },
            },
          }),
          tx.transportTrip.findMany({
            where: { schoolId, routeId: transportAlloc.routeId },
            orderBy: [{ tripDate: "desc" }, { scheduledDepartAt: "desc" }],
            take: 5,
            select: { id: true, tripDate: true, direction: true, status: true, vehicleId: true },
          }),
        ]);
        const stopIds = [...new Set(routeStops.map((rs) => rs.stopId))];
        const [vehicle, stops, locationEvent] = await Promise.all([
          route?.vehicleId
            ? tx.transportVehicle.findFirst({
                where: { id: route.vehicleId, schoolId },
                select: { vehicleNo: true, name: true },
              })
            : Promise.resolve(null),
          stopIds.length > 0
            ? tx.transportStop.findMany({
                where: { id: { in: stopIds }, schoolId },
                select: { id: true, name: true },
              })
            : Promise.resolve([]),
          route?.vehicleId
            ? tx.vehicleLocationEvent
                .findFirst({
                  where: { schoolId, vehicleId: route.vehicleId },
                  orderBy: { recordedAt: "desc" },
                  select: { recordedAt: true },
                })
                .catch(() => null)
            : Promise.resolve(null),
        ]);
        if (route) {
          const stopMap = new Map(stops.map((s) => [s.id, s.name]));
          const pickup = routeStops.find((s) => s.id === transportAlloc.pickupRouteStopId);
          const drop = routeStops.find((s) => s.id === transportAlloc.dropRouteStopId);
          transportDetails = {
            routeName: route.name,
            routeCode: route.code,
            vehicleNo: vehicle?.vehicleNo ?? null,
            vehicleName: vehicle?.name ?? null,
            serviceMode: transportAlloc.serviceMode,
            pickupStopName: pickup ? (stopMap.get(pickup.stopId) ?? null) : null,
            dropStopName: drop ? (stopMap.get(drop.stopId) ?? null) : null,
            pickupTime: pickup?.pickupTime ?? null,
            dropTime: drop?.dropTime ?? null,
            recentTrips: trips.map((t) => ({
              id: t.id,
              tripDate: t.tripDate.toISOString().slice(0, 10),
              direction: t.direction,
              status: t.status,
            })),
            lastTrackingUpdate: locationEvent?.recordedAt
              ? locationEvent.recordedAt.toISOString()
              : null,
          };
        }
      }

      let hostelDetails: {
        hostelName: string;
        roomNumber: string;
        bedCode: string;
        leaveRequests: Array<{
          id: string;
          reason: string;
          status: string;
          departureAt: string;
          returnBy: string;
        }>;
        attendanceSummary: Array<{ date: string; session: string; status: string }>;
        messMenu: Array<{
          id: string;
          title: string;
          date: string | null;
          meal: string | null;
          items: string | null;
        }>;
        hostelNotices: Array<{ id: string; title: string; createdAt: string; priority: string }>;
      } | null = null;
      if (hostelAlloc) {
        const [hostel, room, bed, leaves, obsRows, hostelRecs] = await Promise.all([
          tx.hostel.findFirst({
            where: { id: hostelAlloc.hostelId, schoolId },
            select: { name: true },
          }),
          tx.hostelRoom.findFirst({
            where: { id: hostelAlloc.roomId, schoolId },
            select: { roomNumber: true },
          }),
          tx.hostelBed.findFirst({
            where: { id: hostelAlloc.bedId, schoolId },
            select: { code: true },
          }),
          tx.hostelLeaveRequest.findMany({
            where: { schoolId, studentId: link.studentId, allocationId: hostelAlloc.id },
            orderBy: { createdAt: "desc" },
            take: 10,
          }),
          tx.hostelSessionObservation.findMany({
            where: { schoolId, allocationId: hostelAlloc.id },
            orderBy: [{ attendanceDate: "desc" }, { updatedAt: "desc" }],
            take: 14,
            select: { attendanceDate: true, session: true, status: true },
          }),
          tx.hostelWorkspaceRecord.findMany({
            where: {
              schoolId,
              hostelId: hostelAlloc.hostelId,
              kind: { in: ["MENU", "NOTICE", "ACTIVITY"] },
              confidential: false,
            },
            orderBy: { createdAt: "desc" },
            take: 25,
            select: {
              id: true,
              kind: true,
              title: true,
              status: true,
              priority: true,
              payload: true,
              createdAt: true,
            },
          }),
        ]);
        const pubMenus = hostelRecs
          .filter((r) => r.kind === "MENU" && ["PUBLISHED", "APPROVED"].includes(r.status))
          .slice(0, 6)
          .map((r) => {
            const req =
              (r.payload as { request?: { data?: Record<string, unknown> } } | null)?.request
                ?.data ?? {};
            return {
              id: r.id,
              title: r.title,
              date: typeof req.date === "string" ? req.date : null,
              meal: typeof req.meal === "string" ? req.meal : null,
              items: typeof req.items === "string" ? req.items : null,
            };
          });
        const pubNotices = hostelRecs
          .filter((r) => r.kind === "NOTICE" || r.kind === "ACTIVITY")
          .slice(0, 8)
          .map((r) => ({
            id: r.id,
            title: r.title,
            createdAt: r.createdAt.toISOString(),
            priority: r.priority,
          }));
        hostelDetails = {
          hostelName: hostel?.name ?? "Hostel",
          roomNumber: room?.roomNumber ?? "-",
          bedCode: bed?.code ?? "-",
          leaveRequests: leaves.map((l) => ({
            id: l.id,
            reason: l.reason,
            status: l.status,
            departureAt: l.departureAt.toISOString(),
            returnBy: l.returnBy.toISOString(),
          })),
          attendanceSummary: obsRows.map((o) => ({
            date: o.attendanceDate.toISOString().slice(0, 10),
            session: o.session,
            status: o.status,
          })),
          messMenu: pubMenus,
          hostelNotices: pubNotices,
        };
      }

      const now = new Date();
      const member = members[0];
      const libraryIds = new Set(members.map((entry) => entry.libraryId));
      const memberLoans = members
        .flatMap((entry) => entry.loans)
        .sort(
          (a, b) =>
            Number(b.status === "ACTIVE") - Number(a.status === "ACTIVE") ||
            b.issuedAt.getTime() - a.issuedAt.getTime(),
        );
      const reservations = members
        .flatMap((entry) => entry.reservations)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      const reservedEditions = new Set(
        reservations.filter((r) => ["WAITING", "READY"].includes(r.status)).map((r) => r.editionId),
      );

      return {
        library: {
          memberId: member?.id ?? null,
          loans: memberLoans.slice(0, 40).map((l) => {
            const renewalCount = l.renewals[0]?.renewalNumber ?? 0;
            const pol = policies.find(
              (p) => p.libraryId === l.libraryId && p.memberType === "STUDENT",
            );
            const maxRenewals = pol?.maxRenewals ?? 0;
            return {
              id: l.id,
              title: l.copy.edition.title.title,
              barcode: l.copy.barcode,
              issuedAt: l.issuedAt.toISOString().slice(0, 10),
              dueAt: l.dueAt.toISOString().slice(0, 10),
              status: l.status,
              isOverdue: l.status === "ACTIVE" && l.dueAt < now,
              renewalCount,
              maxRenewals,
              canRenew: canRenewLoan({
                status: l.status as "ACTIVE" | "RETURNED" | "LOST",
                renewalCount,
                maxRenewals,
                hasActiveReservation: false,
              }),
            };
          }),
          reservations: reservations.slice(0, 40).map((r, idx) => ({
            id: r.id,
            editionId: r.editionId,
            title: r.edition.title.title,
            status: r.status,
            queuePosition: idx + 1,
            createdAt: r.createdAt.toISOString().slice(0, 10),
          })),
          catalog: catalog.map((c) => {
            const primaryEdition = c.editions[0] ?? null;
            const copies = primaryEdition?.copies ?? [];
            const availableCopies = copies.filter((cp) => cp.status === "AVAILABLE").length;
            const primaryLibId =
              copies.find((copy) => libraryIds.has(copy.libraryId))?.libraryId ??
              copies[0]?.libraryId ??
              member?.libraryId ??
              null;
            return {
              id: c.id,
              title: c.title,
              authors: c.authors.map((a) => a.author.name).join(", ") || null,
              categoryName: primaryEdition?.category?.name ?? null,
              isbn13: primaryEdition?.isbn13 ?? null,
              editionId: primaryEdition?.id ?? null,
              libraryId: primaryLibId,
              editionCount: c.editions.length,
              totalCopies: copies.length,
              availableCopies,
              canReserve:
                Boolean(primaryEdition?.id && primaryLibId && libraryIds.has(primaryLibId)) &&
                !reservedEditions.has(primaryEdition?.id ?? ""),
            };
          }),
        },
        transport: transportDetails,
        hostel: hostelDetails,
      };
    },
  );
}

export async function uploadStudentHomeworkAttachment(
  assignmentId: string,
  fileMeta: { originalName: string; mimeType: string; data: Buffer },
) {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");
  const cleanId = z.string().uuid().safeParse(assignmentId);
  if (!cleanId.success)
    throw new MobileServiceError("Invalid assignment ID.", 400, "INVALID_INPUT");

  const allowedMimeTypes = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
  if (!allowedMimeTypes.has(fileMeta.mimeType)) {
    throw new MobileServiceError(
      "Only JPEG, PNG, WebP images and PDF documents are permitted for homework uploads.",
      400,
      "UNSUPPORTED_MIME_TYPE",
    );
  }
  if (fileMeta.data.length === 0 || fileMeta.data.length > 20 * 1024 * 1024) {
    throw new MobileServiceError(
      "Attachment must be between 1 byte and 20 MB.",
      400,
      "INVALID_FILE_SIZE",
    );
  }

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: verified.actor.schoolId!,
      actorId: verified.actor.userId,
      actorMembershipId: verified.actor.membershipId!,
    },
    async (tx) => {
      const studentLink = await tx.studentAccountLink.findFirst({
        where: {
          schoolId: verified.actor.schoolId!,
          userId: verified.actor.userId,
          membershipId: verified.actor.membershipId!,
          status: "ACTIVE",
        },
        select: { studentId: true },
      });
      if (!studentLink) {
        throw new MobileServiceError(
          "Active student link is required.",
          403,
          "STUDENT_LINK_REQUIRED",
        );
      }

      const assignment = await tx.assignment.findFirst({
        where: { id: cleanId.data, schoolId: verified.actor.schoolId!, status: "PUBLISHED" },
        select: { id: true, branchId: true, academicSessionId: true },
      });
      if (!assignment) {
        throw new MobileServiceError(
          "Assignment not found or unavailable.",
          404,
          "ASSIGNMENT_NOT_FOUND",
        );
      }

      const enrollment = await tx.studentEnrollment.findFirst({
        where: {
          schoolId: verified.actor.schoolId!,
          studentId: studentLink.studentId,
          academicSessionId: assignment.academicSessionId,
          branchId: assignment.branchId,
          status: "ACTIVE",
        },
        select: { id: true },
      });
      if (!enrollment) {
        throw new MobileServiceError(
          "Active enrollment required for upload.",
          403,
          "ENROLLMENT_REQUIRED",
        );
      }

      const saved = await saveLmsPrivateFile({
        tx,
        schoolId: verified.actor.schoolId!,
        branchId: assignment.branchId,
        bucket: "submissions",
        originalName: fileMeta.originalName,
        mimeType: fileMeta.mimeType,
        data: fileMeta.data,
        categoryKind: "OTHER",
      });

      return {
        fileAssetId: saved.fileAssetId,
        originalName: fileMeta.originalName.slice(0, 200),
        mimeType: fileMeta.mimeType,
        sizeBytes: fileMeta.data.length,
      };
    },
  );
}

export async function getMobileParentDashboard(selectedStudentId?: string) {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");
  const schoolId = verified.actor.schoolId!;
  const selfService = await getSelfServiceHome();
  const children = selfService.identities.children;
  if (!children.length) {
    if (!selfService.availableWorkspaces.includes("PARENT")) {
      throw new MobileServiceError("Parent dashboard access denied.", 403, "FORBIDDEN");
    }
    return {
      children: [],
      selectedChild: null,
      homeworkCount: 0,
      feeSummary: null,
      resultsCount: 0,
      meetings: null,
      announcements: [],
      transportHostel: null,
      unavailableSections: [],
    };
  }

  const foundChild = selectedStudentId
    ? (children.find((c) => c.id === selectedStudentId) ?? null)
    : children[0]!;
  if (!foundChild) {
    throw new MobileServiceError(
      "Selected child is not linked through a verified guardian relationship.",
      403,
      "GUARDIAN_RELATIONSHIP_NOT_FOUND",
    );
  }
  const activeChild = foundChild;
  const unavailableSections = new Set<ParentDashboardSection>();
  const [
    homework,
    results,
    feeLedger,
    meetings,
    announcements,
    attendanceDetail,
    timetableToday,
    examOverview,
  ] = await Promise.all([
    resolveParentDashboardSection(
      activeChild.can_access_academics
        ? listVerifiedGuardianAssignments(activeChild.id)
        : Promise.resolve([]),
      "homework",
      unavailableSections,
      [],
    ),
    resolveParentDashboardSection(
      activeChild.can_access_academics
        ? listVerifiedGuardianStudentResults(activeChild.id)
        : Promise.resolve([]),
      "results",
      unavailableSections,
      [],
    ),
    resolveParentDashboardSection(
      activeChild.can_access_fees
        ? getStudentFinancialLedger(activeChild.id)
        : Promise.resolve(null),
      "fees",
      unavailableSections,
      null,
    ),
    resolveParentDashboardSection(
      activeChild.can_access_academics ? getParentTeacherMeetingOverview() : Promise.resolve(null),
      "meetings",
      unavailableSections,
      null,
    ),
    resolveParentDashboardSection(
      activeChild.can_receive_notifications
        ? listSchoolAnnouncements(activeChild.id)
        : Promise.resolve([]),
      "announcements",
      unavailableSections,
      [],
    ),
    resolveParentDashboardSection(
      activeChild.can_access_attendance
        ? getVerifiedGuardianAttendanceDetail(activeChild.id)
        : Promise.resolve(null),
      "attendance",
      unavailableSections,
      null,
    ),
    resolveParentDashboardSection(
      activeChild.can_access_academics
        ? getVerifiedGuardianChildTimetable(activeChild.id)
        : Promise.resolve(null),
      "timetable",
      unavailableSections,
      null,
    ),
    resolveParentDashboardSection(
      activeChild.can_access_academics
        ? getVerifiedGuardianExaminationsOverview(activeChild.id)
        : Promise.resolve(null),
      "examinations",
      unavailableSections,
      null,
    ),
  ]);

  const transportHostel = await withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: verified.actor.userId, actorMembershipId: verified.actor.membershipId! },
    async (tx) => {
      const today = new Date(getLocalClockInTimezone(selfService.school.timezone).dateIso);
      const effective = {
        effectiveFrom: { lte: today },
        OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: today } }],
      };
      const [alloc, hostelAlloc, upcomingEvents, recentFeedback, notices] = await Promise.all([
        tx.studentTransportAllocation.findFirst({
          where: { schoolId, studentId: activeChild.id, status: "ACTIVE", ...effective },
          orderBy: { effectiveFrom: "desc" },
        }),
        tx.hostelAllocation.findFirst({
          where: { schoolId, studentId: activeChild.id, status: "ACTIVE", ...effective },
          orderBy: { effectiveFrom: "desc" },
        }),
        tx.schoolEvent.findMany({
          where: {
            schoolId,
            status: "APPROVED",
            archivedAt: null,
            endAt: { gte: new Date() },
          },
          orderBy: { startAt: "asc" },
          take: 5,
          select: { id: true, title: true, category: true, startAt: true, venue: true },
        }),
        activeChild.can_access_academics
          ? tx.assignmentFeedback.findMany({
              where: {
                schoolId,
                isPublished: true,
                submission: { studentId: activeChild.id },
              },
              include: {
                submission: {
                  select: {
                    assignment: {
                      select: { id: true, title: true, subject: { select: { name: true } } },
                    },
                  },
                },
              },
              orderBy: { createdAt: "desc" },
              take: 4,
            })
          : Promise.resolve([]),
        activeChild.can_receive_notifications
          ? schoolNoticesForChild(tx, schoolId, activeChild.id, 5)
          : Promise.resolve([]),
      ]);

      let transport: {
        routeName: string;
        serviceMode: string;
        latestTripStatus: string | null;
        latestTripEvent: string | null;
        liveLocation: {
          available: boolean;
          reason?: string;
          recordedAt?: string;
          freshnessSeconds?: number;
        };
      } | null = null;
      if (alloc) {
        const [route, latestTrip, latestEvent] = await Promise.all([
          tx.transportRoute.findFirst({
            where: { id: alloc.routeId, schoolId },
            select: { name: true },
          }),
          tx.transportTrip.findFirst({
            where: {
              schoolId,
              routeId: alloc.routeId,
              tripDate: { lte: today, gte: alloc.effectiveFrom },
              ...(alloc.serviceMode !== "BOTH" ? { direction: alloc.serviceMode } : {}),
            },
            orderBy: [{ tripDate: "desc" }, { scheduledDepartAt: "desc" }],
            select: {
              id: true,
              vehicleId: true,
              status: true,
              actualDepartAt: true,
              direction: true,
            },
          }),
          tx.transportTripEvent.findFirst({
            where: { schoolId, studentId: activeChild.id },
            orderBy: { occurredAt: "desc" },
            select: { eventType: true, occurredAt: true },
          }),
        ]);
        const activeTrackingTrip = await tx.transportTrip.findFirst({
          where: {
            schoolId,
            routeId: alloc.routeId,
            status: { in: ["IN_PROGRESS", "DELAYED"] },
            actualDepartAt: { not: null },
            ...(alloc.serviceMode !== "BOTH" ? { direction: alloc.serviceMode } : {}),
          },
          orderBy: { actualDepartAt: "desc" },
          select: { id: true, vehicleId: true, status: true, actualDepartAt: true },
        });
        const loc = activeTrackingTrip?.actualDepartAt
          ? await tx.vehicleLocationEvent.findFirst({
              where: {
                schoolId,
                vehicleId: activeTrackingTrip.vehicleId,
                expiresAt: { gt: new Date() },
                recordedAt: { gte: activeTrackingTrip.actualDepartAt },
                OR: [
                  { deviceId: "driver-trip:" + activeTrackingTrip.id },
                  { deviceId: { not: { startsWith: "driver-trip:" } } },
                ],
              },
              orderBy: { recordedAt: "desc" },
            })
          : null;

        transport = {
          routeName: route?.name ?? "Assigned route",
          serviceMode: alloc.serviceMode,
          latestTripStatus: activeTrackingTrip?.status ?? latestTrip?.status ?? null,
          latestTripEvent: latestEvent
            ? `${latestEvent.eventType} (${latestEvent.occurredAt.toISOString()})`
            : null,
          liveLocation: loc
            ? {
                available: true,
                recordedAt: loc.recordedAt.toISOString(),
                freshnessSeconds: Math.max(
                  0,
                  Math.floor((Date.now() - loc.recordedAt.getTime()) / 1000),
                ),
              }
            : {
                available: false,
                reason:
                  "Live GPS tracking requires an active approved vehicle tracking integration.",
              },
        };
      }

      let hostel: { hostelName: string; roomNumber: string; bedCode: string } | null = null;
      if (hostelAlloc) {
        const [h, r, b] = await Promise.all([
          tx.hostel.findFirst({
            where: { id: hostelAlloc.hostelId, schoolId },
            select: { name: true },
          }),
          tx.hostelRoom.findFirst({
            where: { id: hostelAlloc.roomId, schoolId },
            select: { roomNumber: true },
          }),
          tx.hostelBed.findFirst({
            where: { id: hostelAlloc.bedId, schoolId },
            select: { code: true },
          }),
        ]);
        hostel = {
          hostelName: h?.name ?? "Hostel",
          roomNumber: r?.roomNumber ?? "-",
          bedCode: b?.code ?? "-",
        };
      }

      return {
        transport,
        hostel,
        upcomingEvents: upcomingEvents.map((e) => ({
          id: e.id,
          title: e.title,
          category: e.category,
          startAt: e.startAt.toISOString(),
          venue: e.venue,
        })),
        recentFeedback: recentFeedback.map((fb) => ({
          id: fb.id,
          assignmentId: fb.submission.assignment.id,
          assignmentTitle: fb.submission.assignment.title,
          subjectName: fb.submission.assignment.subject.name,
          feedbackText: fb.feedbackText,
          createdAt: fb.createdAt.toISOString(),
        })),
        notices: notices.map((n) => ({
          id: n.id,
          title: n.title,
          summary: n.summary,
          category: n.category,
          priority: n.priority,
          createdAt: n.createdAt.toISOString(),
        })),
      };
    },
  ).catch(() => {
    unavailableSections.add("transportHostel");
    return {
      transport: null,
      hostel: null,
      upcomingEvents: [],
      recentFeedback: [],
      notices: [],
    };
  });

  const timezone = selfService.school.timezone;
  const clock = getLocalClockInTimezone(timezone);
  const pending = pendingStudentWork<(typeof homework)[number]>(homework, clock.dateIso, timezone);
  const upcomingExam =
    (examOverview?.examinations ?? []).find(
      (ex) => ex.status === "SCHEDULE_PUBLISHED" || ex.status === "IN_PROGRESS",
    ) ?? null;

  return {
    children,
    selectedChild: activeChild,
    todayAttendance: attendanceDetail
      ? {
          status: attendanceDetail.todayStatus,
          remarks: attendanceDetail.todayRemarks ?? null,
          isLate: attendanceDetail.todayIsLate ?? false,
          overallPercentage: attendanceDetail.overallPercentage,
          monthPercentage: attendanceDetail.monthSummary.percentage,
        }
      : null,
    todayTimetable: (timetableToday?.slots ?? []).filter((s) => !s.isBreak),
    currentMinutes: timetableToday?.currentMinutes ?? clock.minutesOfDay,
    isHoliday: timetableToday?.isHoliday ?? false,
    isWeekend: timetableToday?.isWeekend ?? false,
    holidayTitle: timetableToday?.holidayTitle ?? null,
    upcomingExam,
    homeworkCount: pending.length,
    homework: pending.slice(0, 5).map(({ item, state }) => ({ ...item, state })),
    resultsCount: results.length,
    latestResults: results.slice(0, 3),
    feeSummary: feeLedger,
    meetings: meetings
      ? { bookings: meetings.bookings.filter((row) => row.studentId === activeChild.id) }
      : null,
    announcements: Array.isArray(announcements) ? announcements.slice(0, 5) : [],
    notices: transportHostel.notices,
    upcomingEvents: transportHostel.upcomingEvents,
    recentFeedback: transportHostel.recentFeedback,
    unavailableSections: [...unavailableSections],
    transportHostel: {
      transport: transportHostel.transport,
      hostel: transportHostel.hostel,
    },
  };
}

export async function getMobileTeacherDashboard() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");
  const schoolId = verified.actor.schoolId!;

  const workspace = await resolveSchoolWorkspaceContext({
    actor: verified.actor,
    rawSessionToken: verified.rawSessionToken,
  });
  if (workspace.status !== "READY") {
    throw new MobileServiceError(workspace.message, 403, workspace.status);
  }

  if (!hasTeacherRole(workspace.context.roleKeys)) {
    throw new MobileServiceError("Teacher access required.", 403, "FORBIDDEN");
  }

  const combinedPermissions = [
    ...workspace.context.permissions,
    ...workspace.context.scopedPermissions,
  ];
  const access = teacherDashboardAccess(combinedPermissions, workspace.context.enabledFeatures);
  const selectedBranchId =
    workspace.context.branchScopeMode === "SINGLE_BRANCH" ? workspace.context.branchId : undefined;
  const branchFilter = selectedBranchId
    ? { branchId: selectedBranchId }
    : workspace.context.hasSchoolWideAccess
      ? {}
      : { branchId: { in: workspace.context.authorizedBranchIds } };
  const sessionFilter = workspace.context.academicSessionId
    ? { academicSessionId: workspace.context.academicSessionId }
    : {};

  const txMeta = {
    schoolId,
    actorId: verified.actor.userId,
    actorMembershipId: verified.actor.membershipId!,
  };

  const baseTeacher = await withTenantTransaction(
    getPrismaClient(),
    txMeta,
    async (tx) => {
      const [empLink, school, sessionRow] = await Promise.all([
        tx.employeeAccountLink.findFirst({
          where: {
            schoolId,
            userId: verified.actor.userId,
            membershipId: verified.actor.membershipId!,
            status: "ACTIVE",
            employee: { status: "ACTIVE" },
          },
          select: {
            employeeId: true,
            employee: { select: { displayName: true } },
          },
        }),
        tx.school.findFirstOrThrow({
          where: { id: schoolId },
          select: { defaultTimezone: true },
        }),
        workspace.context.academicSessionId
          ? tx.academicSession.findFirst({
              where: { id: workspace.context.academicSessionId, schoolId },
              select: { name: true },
            })
          : Promise.resolve(null),
      ]);
      if (!empLink) {
        throw new MobileServiceError("Active teacher profile required.", 403, "TEACHER_EMPLOYEE_REQUIRED");
      }

      const schoolTimezone = workspace.context.timezone || school.defaultTimezone || "UTC";
      const clock = getLocalClockInTimezone(schoolTimezone);
      const todayDt = new Date(`${clock.dateIso}T00:00:00.000Z`);

      const [teachingAssignments, classTeacherAssigns, directSections] = await Promise.all([
        tx.teacherAcademicAssignment.findMany({
          where: {
            schoolId,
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
          include: {
            academicClass: { select: { id: true, name: true } },
            section: { select: { id: true, name: true } },
            subject: { select: { id: true, name: true, code: true } },
          },
          take: 80,
        }),
        tx.classTeacherAssignment.findMany({
          where: {
            schoolId,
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
            section: { include: { academicClass: { select: { id: true, name: true } } } },
          },
          take: 30,
        }),
        tx.classSection.findMany({
          where: {
            schoolId,
            status: "ACTIVE",
            academicClass: { status: "ACTIVE", archivedAt: null },
            ...branchFilter,
            ...sessionFilter,
            OR: [
              { classTeacherEmployeeId: empLink.employeeId },
              { assistantClassTeacherEmployeeId: empLink.employeeId },
            ],
          },
          include: { academicClass: { select: { id: true, name: true } } },
          take: 30,
        }),
      ]);

      return {
        employeeId: empLink.employeeId,
        employeeName: empLink.employee.displayName,
        schoolTimezone,
        clock,
        todayDt,
        academicSessionName: sessionRow?.name ?? null,
        teachingAssignments,
        classTeacherAssigns,
        directSections,
      };
    },
  );

  const {
    employeeId,
    employeeName,
    schoolTimezone,
    clock,
    todayDt,
    academicSessionName,
    teachingAssignments,
    classTeacherAssigns,
    directSections,
  } = baseTeacher;

  const scopedPairMap = new Map<
    string,
    { academicClassId: string; sectionId: string | null; sectionName: string | null }
  >();
  for (const a of teachingAssignments) {
    const key = `${a.academicClassId}:${a.sectionId ?? "ALL"}`;
    if (!scopedPairMap.has(key)) {
      scopedPairMap.set(key, {
        academicClassId: a.academicClassId,
        sectionId: a.sectionId,
        sectionName: a.section?.name ?? null,
      });
    }
  }
  for (const c of classTeacherAssigns) {
    const key = `${c.section.academicClassId}:${c.sectionId}`;
    if (!scopedPairMap.has(key)) {
      scopedPairMap.set(key, {
        academicClassId: c.section.academicClassId,
        sectionId: c.sectionId,
        sectionName: c.section.name,
      });
    }
  }
  for (const ds of directSections) {
    const key = `${ds.academicClassId}:${ds.id}`;
    if (!scopedPairMap.has(key)) {
      scopedPairMap.set(key, {
        academicClassId: ds.academicClassId,
        sectionId: ds.id,
        sectionName: ds.name,
      });
    }
  }
  const scopedClassPairs = [...scopedPairMap.values()];
  const isClassTeacher = classTeacherAssigns.length > 0 || directSections.length > 0;
  const primaryBranchId =
    selectedBranchId ??
    (workspace.authorizedBranches.length === 1 ? workspace.authorizedBranches[0]?.id ?? null : null);
  const branchName =
    workspace.authorizedBranches.find((b) => b.id === primaryBranchId)?.name ?? null;

  const unavailableSections: string[] = [];
  async function optional<T>(key: string, request: () => Promise<T>): Promise<T | null> {
    try {
      return await request();
    } catch {
      if (!unavailableSections.includes(key)) unavailableSections.push(key);
      return null;
    }
  }

  const [
    timetableResult,
    pendingDrafts,
    pendingReviews,
    pendingMarksCount,
    upcomingExamsResult,
    pendingMeetingsCount,
    classrooms,
    assignments,
    lessonPlans,
    announcementsResult,
    notificationsResult,
  ] = await Promise.all([
    optional("timetable", async () =>
      withTenantTransaction(getPrismaClient(), txMeta, async (tx) => {
        const resolved = await resolveTeacherScheduleForDates(tx, {
          schoolId,
          employeeId,
          branchIds: selectedBranchId
            ? [selectedBranchId]
            : workspace.context.hasSchoolWideAccess
              ? null
              : workspace.context.authorizedBranchIds,
          authorizedBranchesForHoliday: workspace.context.hasSchoolWideAccess
            ? null
            : workspace.context.authorizedBranchIds,
          primaryBranchId,
          activeAcademicSessionId: workspace.context.academicSessionId ?? null,
          timezone: schoolTimezone,
          dates: [clock.dateIso],
        });
        const day = resolved.days[0];
        const sortedPeriods = day?.activePeriods ?? [];
        const { currentPeriod, nextPeriod } = selectTeacherCurrentAndNextPeriod(
          sortedPeriods,
          clock.minutesOfDay,
        );

        const todayPeriods = sortedPeriods.map((p) => ({
          id: p.id,
          branchId: p.branchId,
          academicClassId: p.academicClassId,
          sectionId: p.sectionId,
          subjectId: p.subjectId,
          startTime: p.startTime,
          endTime: p.endTime,
          startMinute: p.startMinute,
          endMinute: p.endMinute,
          subjectName: p.subjectName,
          className: p.className,
          sectionName: p.sectionName,
          roomCode: p.roomCode,
          isSubstitute: p.isSubstitute,
          status: (
            currentPeriod?.id === p.id
              ? "CURRENT"
              : nextPeriod?.id === p.id
                ? "NEXT"
                : p.endMinute <= clock.minutesOfDay
                  ? "COMPLETED"
                  : "UPCOMING"
          ) as "CURRENT" | "NEXT" | "COMPLETED" | "UPCOMING",
        }));

        const holiday = todayPeriods.length ? null : (day?.holidayTitle ?? null);
        const isWeekend = !holiday && todayPeriods.length === 0 && Boolean(day?.isWeekend);

        return {
          currentPeriod: todayPeriods.find((p) => p.id === currentPeriod?.id) ?? null,
          nextPeriod: todayPeriods.find((p) => p.id === nextPeriod?.id) ?? null,
          todayPeriods,
          holiday,
          isWeekend,
        };
      }),
    ),
    access.attendance
      ? optional("attendance", async () => {
          if (scopedClassPairs.length === 0) return 0;
          return withTenantTransaction(getPrismaClient(), txMeta, (tx) =>
            tx.studentAttendanceSession.count({
              where: {
                schoolId,
                submissionState: "DRAFT",
                ...sessionFilter,
                ...branchFilter,
                OR: scopedClassPairs.map((p) => ({
                  academicClassId: p.academicClassId,
                  ...(p.sectionId ? { sectionId: p.sectionId } : {}),
                })),
              },
            }),
          );
        })
      : Promise.resolve(null),
    access.reviews
      ? optional("reviews", async () => {
          if (teachingAssignments.length === 0) return 0;
          return withTenantTransaction(getPrismaClient(), txMeta, (tx) =>
            tx.assignmentSubmission.count({
              where: {
                schoolId,
                status: { in: ["SUBMITTED", "SUBMITTED_LATE", "RESUBMITTED"] },
                OR: teachingAssignments.map((a) => {
                  const sectionName = a.section?.name ?? null;
                  return {
                    ...(a.sectionId && sectionName
                      ? { studentEnrollment: { sectionName } }
                      : {}),
                    assignment: {
                      branchId: a.branchId,
                      academicSessionId: a.academicSessionId,
                      academicClassId: a.academicClassId,
                      subjectId: a.subjectId,
                      status: { in: ["PUBLISHED", "CLOSED"] },
                      ...(a.sectionId
                        ? {
                            OR: [
                              { classroom: { classSectionId: a.sectionId } },
                              {
                                AND: [
                                  {
                                    OR: [
                                      { classroomId: null },
                                      { classroom: { classSectionId: null } },
                                    ],
                                  },
                                  {
                                    OR: [
                                      {
                                        audiences: {
                                          some: { audienceType: "SECTION", targetId: a.sectionId },
                                        },
                                      },
                                      { audiences: { none: { audienceType: "SECTION" } } },
                                    ],
                                  },
                                ],
                              },
                            ],
                          }
                        : {}),
                    },
                  };
                }),
              },
            }),
          );
        })
      : Promise.resolve(null),
    access.marks
      ? optional("marks", async () => {
          if (teachingAssignments.length === 0) return 0;
          return withTenantTransaction(getPrismaClient(), txMeta, (tx) =>
            tx.marksSubmission.count({
              where: {
                schoolId,
                status: { in: ["DRAFT", "CHANGES_REQUESTED", "REOPENED"] },
                assignedEmployeeId: employeeId,
                examination: {
                  archivedAt: null,
                  status: { in: ["CONFIGURED", "SCHEDULE_PUBLISHED", "IN_PROGRESS", "MARKS_ENTRY"] },
                  ...branchFilter,
                  ...sessionFilter,
                },
                OR: getTeacherMarksAssignmentScopes(teachingAssignments),
              },
            }),
          );
        })
      : Promise.resolve(null),
    access.exams
      ? optional("exams", async () => {
          if (scopedClassPairs.length === 0) return [];
          return withTenantTransaction(getPrismaClient(), txMeta, (tx) =>
            tx.examination.findMany({
              where: {
                schoolId,
                archivedAt: null,
                ...branchFilter,
                ...sessionFilter,
                status: { in: ["SCHEDULE_PUBLISHED", "IN_PROGRESS", "MARKS_ENTRY"] },
                endDate: { gte: todayDt },
                examClasses: {
                  some: {
                    OR: scopedClassPairs.map((p) => ({
                      academicClassId: p.academicClassId,
                      ...(p.sectionId
                        ? { OR: [{ classSectionId: null }, { classSectionId: p.sectionId }] }
                        : {}),
                    })),
                  },
                },
              },
              select: { id: true, name: true, status: true, startDate: true, endDate: true },
              orderBy: { startDate: "asc" },
              take: 5,
            }),
          );
        })
      : Promise.resolve([]),
    access.meetings
      ? optional("meetings", async () =>
          withTenantTransaction(getPrismaClient(), txMeta, (tx) =>
            tx.parentTeacherMeetingBooking.count({
              where: {
                schoolId,
                status: "PENDING",
                slot: { teacherId: employeeId, startTime: { gt: new Date() } },
                meeting: {
                  isActive: true,
                  ...branchFilter,
                  ...sessionFilter,
                },
              },
            }),
          ),
        )
      : Promise.resolve(null),
    optional("classrooms", () => listDigitalClassrooms()),
    access.homework ? optional("homework", () => listAssignments()) : Promise.resolve(null),
    access.lessons ? optional("lessons", () => listTeacherLessonPlans()) : Promise.resolve(null),
    optional("announcements", async () => {
      const now = new Date();
      const allowedBranches = new Set(
        selectedBranchId ? [selectedBranchId] : workspace.context.authorizedBranchIds,
      );
      const teacherClassIds = new Set(scopedClassPairs.map((c) => c.academicClassId));
      const teacherSectionIds = new Set(
        scopedClassPairs.map((c) => c.sectionId).filter((id): id is string => Boolean(id)),
      );
      return withTenantTransaction(getPrismaClient(), txMeta, async (tx) => {
        const rows = await tx.schoolAnnouncement.findMany({
          where: {
            schoolId,
            status: "PUBLISHED",
            AND: [
              { OR: [{ publishedAt: null }, { publishedAt: { lte: now } }] },
              { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
              ...(selectedBranchId
                ? [{ OR: [{ branchId: null }, { branchId: selectedBranchId }] }]
                : workspace.context.hasSchoolWideAccess
                  ? []
                  : [{ OR: [{ branchId: null }, { branchId: { in: workspace.context.authorizedBranchIds } }] }]),
              ...(workspace.context.academicSessionId
                ? [
                    {
                      OR: [
                        { academicSessionId: null },
                        { academicSessionId: workspace.context.academicSessionId },
                      ],
                    },
                  ]
                : []),
            ],
          },
          include: { audiences: true },
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
          take: 30,
        });
        return rows.filter((row) => {
          if (row.branchId && !workspace.context.hasSchoolWideAccess && !allowedBranches.has(row.branchId)) {
            return false;
          }
          if (selectedBranchId && row.branchId && row.branchId !== selectedBranchId) {
            return false;
          }
          if (row.audiences.length === 0) return true;
          return row.audiences.some((a) => {
            const kind = a.audienceKind.toUpperCase();
            if (kind === "ALL" || kind === "ALL_SCHOOL" || kind === "SCHOOL") return true;
            if (
              kind === "TEACHERS" ||
              kind === "TEACHER" ||
              kind === "ALL_TEACHERS" ||
              kind === "STAFF" ||
              kind === "EMPLOYEES"
            ) {
              return true;
            }
            if (kind === "BRANCH" && a.targetId) {
              return selectedBranchId
                ? a.targetId === selectedBranchId
                : workspace.context.hasSchoolWideAccess || allowedBranches.has(a.targetId);
            }
            if (kind === "CLASS" && a.targetId) return teacherClassIds.has(a.targetId);
            if ((kind === "SECTION" || kind === "CLASS_SECTION") && a.targetId) {
              return teacherSectionIds.has(a.targetId);
            }
            if (kind === "EMPLOYEE" && a.targetId) return a.targetId === employeeId;
            if (kind === "USER" && a.targetId) return a.targetId === verified.actor.userId;
            return false;
          });
        });
      });
    }),
    optional("notifications", () => listSchoolNotifications(verified.actor, { page: 0, pageSize: 1 })),
  ]);

  const mappedAssignments = [
    ...teachingAssignments.map((a) => ({
      id: a.id,
      branchId: a.branchId,
      academicClassId: a.academicClassId,
      className: a.academicClass.name,
      sectionId: a.sectionId,
      sectionName: a.section?.name ?? null,
      subjectId: a.subjectId,
      subjectName: a.subject.name,
    })),
    ...classTeacherAssigns.map((c) => ({
      id: `ct:${c.id}`,
      branchId: c.branchId,
      academicClassId: c.section.academicClassId,
      className: c.section.academicClass.name,
      sectionId: c.sectionId,
      sectionName: c.section.name,
      subjectId: null,
      subjectName: "Class Teacher",
    })),
    ...directSections
      .filter((ds) => !classTeacherAssigns.some((c) => c.sectionId === ds.id))
      .map((ds) => ({
        id: `sec:${ds.id}`,
        branchId: ds.branchId,
        academicClassId: ds.academicClassId,
        className: ds.academicClass.name,
        sectionId: ds.id,
        sectionName: ds.name,
        subjectId: null,
        subjectName: "Class Teacher",
      })),
  ];

  const todayPeriods = timetableResult?.todayPeriods ?? [];
  const hasTeachingAssignment =
    mappedAssignments.length > 0 || isClassTeacher || todayPeriods.length > 0;

  let scheduleState:
    | "CURRENT"
    | "NEXT"
    | "COMPLETE"
    | "NO_CLASSES"
    | "HOLIDAY"
    | "UNAVAILABLE"
    | "NO_ASSIGNMENT";
  if (unavailableSections.includes("timetable")) {
    scheduleState = "UNAVAILABLE";
  } else if (timetableResult?.currentPeriod) {
    scheduleState = "CURRENT";
  } else if (timetableResult?.nextPeriod) {
    scheduleState = "NEXT";
  } else if (timetableResult?.holiday) {
    scheduleState = "HOLIDAY";
  } else if (todayPeriods.length > 0) {
    scheduleState = "COMPLETE";
  } else if (!hasTeachingAssignment) {
    scheduleState = "NO_ASSIGNMENT";
  } else {
    scheduleState = "NO_CLASSES";
  }

  return {
    access,
    unavailableSections,
    holiday: timetableResult?.holiday ?? null,
    isWeekend: timetableResult?.isWeekend ?? false,
    hasTeachingAssignment,
    scheduleState,
    schoolName: workspace.branding.schoolName,
    schoolLogoUrl: workspace.branding.logoUrl,
    schoolTimezone,
    branchId: primaryBranchId,
    branchName,
    academicSessionId: workspace.context.academicSessionId ?? null,
    academicSessionName,
    employeeName,
    unreadNotificationsCount: notificationsResult?.unreadCount ?? 0,
    todayDate: clock.dateIso,
    isClassTeacher,
    currentPeriod: timetableResult?.currentPeriod ?? null,
    nextPeriod: timetableResult?.nextPeriod ?? null,
    todayPeriods,
    assignedClasses: mappedAssignments,
    digitalClassroomsCount: classrooms?.length ?? null,
    pendingAttendanceDrafts: access.attendance ? pendingDrafts : null,
    pendingHomeworkReviews: access.reviews ? pendingReviews : null,
    pendingMarksCount: access.marks ? pendingMarksCount : null,
    upcomingExams: (upcomingExamsResult ?? []).map((ex) => ({
      id: ex.id,
      name: ex.name,
      status: ex.status,
      startDate: ex.startDate.toISOString().slice(0, 10),
      endDate: ex.endDate.toISOString().slice(0, 10),
    })),
    assignmentsCount: assignments?.length ?? null,
    lessonPlansCount: lessonPlans?.length ?? null,
    meetingRequestsCount: access.meetings ? pendingMeetingsCount : null,
    announcements: Array.isArray(announcementsResult)
      ? announcementsResult.slice(0, 5).map((item) => {
          const pub = item.publishedAt ?? item.createdAt;
          return {
            id: item.id,
            title: item.title,
            content: item.content,
            publishedAt: pub ? new Date(pub).toISOString() : undefined,
            priority: item.priority,
          };
        })
      : [],
  };
}

export async function getMobileEmployeeDashboard() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");
  const schoolId = verified.actor.schoolId!;

  const [profile, attendance, leaveOverview, tasks, payslips, announcements] = await Promise.all([
    getOwnEmployeeProfile(),
    getOwnEmployeeAttendance().catch(() => null),
    getOwnEmployeeLeaveOverview().catch(() => ({ leaveTypes: [], applications: [] })),
    listOwnEmployeeTasks().catch(() => ({ tasks: [] })),
    listOwnEmployeePayslips().catch(() => []),
    listSchoolAnnouncements().catch(() => []),
  ]);

  const employeeBalances = await withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: verified.actor.userId, actorMembershipId: verified.actor.membershipId! },
    async (tx) => {
      const link = await tx.employeeAccountLink.findFirst({
        where: {
          schoolId,
          userId: verified.actor.userId,
          membershipId: verified.actor.membershipId!,
          status: "ACTIVE",
        },
        select: { employeeId: true },
      });
      if (!link) return [];
      const currentYear = new Date().getUTCFullYear();
      const rows = await tx.leaveBalance
        .findMany({
          where: { schoolId, employeeId: link.employeeId, yearCycle: currentYear },
          include: { leaveType: { select: { name: true, code: true } } },
          take: 20,
        })
        .catch(() => []);
      return rows.map((r) => ({
        leaveType: r.leaveType.name,
        code: r.leaveType.code,
        availableDays: r.availableHundredths / 100,
        usedDays: r.usedHundredths / 100,
        pendingDays: r.pendingReservedHundredths / 100,
      }));
    },
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayAttendance = attendance?.days?.find((d) => d.date === todayIso) ?? null;

  return {
    profile,
    todayAttendance,
    monthlyAttendance: attendance,
    leaveBalances: employeeBalances,
    leaveApplications: leaveOverview.applications.slice(0, 5),
    pendingTasksCount: tasks.tasks.filter((t) => t.status === "OPEN" || t.status === "IN_PROGRESS")
      .length,
    publishedPayslipsCount: payslips.length,
    latestPayslip: payslips[0] ?? null,
    announcements: Array.isArray(announcements) ? announcements.slice(0, 5) : [],
  };
}

export async function getMobileAdminDashboard() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");

  const workspace = await resolveSchoolWorkspaceContext({
    actor: verified.actor,
    rawSessionToken: verified.rawSessionToken,
  });
  if (workspace.status !== "READY") {
    throw new MobileServiceError(workspace.message, 403, workspace.status);
  }
  const perms = new Set(workspace.context.permissions);
  const hasAdminDashboardAccess =
    perms.has("school.update") ||
    perms.has("users.view") ||
    perms.has("roles.view") ||
    perms.has("leave.approve") ||
    perms.has("attendance.approve") ||
    perms.has("admissions.review") ||
    perms.has("admissions.view") ||
    perms.has("school.admission_enquiries.view") ||
    perms.has("school.fees.collect") ||
    perms.has("fees.collect") ||
    perms.has("accounts.approve") ||
    perms.has("examinations.approve_results") ||
    perms.has("academics.assign_teachers") ||
    perms.has("school.reports.view") ||
    perms.has("school.cms.pages.manage") ||
    perms.has("school.mobile.manage");
  if (!hasAdminDashboardAccess) {
    throw new MobileServiceError("School leadership dashboard access denied.", 403, "FORBIDDEN");
  }
  const canViewFinance =
    perms.has("school.finance.dashboard.view") ||
    perms.has("school.fees.view") ||
    perms.has("fees.view");
  const canViewAttendance = perms.has("attendance.view") || perms.has("attendance.reports");
  const canViewAdmissions =
    perms.has("admissions.view") || perms.has("school.admission_applications.view");

  const [dashboard, pendingTasks, announcements, attendanceSummary, financeSummary] =
    await Promise.all([
      getAuthorizedDashboardPayload({ actor: verified.actor, workspace }).catch(() => null),
      getSchoolPendingTasks({ actor: verified.actor, workspace }).catch(() => ({ items: [] })),
      listSchoolAnnouncements().catch(() => []),
      canViewAttendance
        ? getAttendanceAndLeaveReportSummary({
            branchId:
              workspace.context.branchScopeMode === "SINGLE_BRANCH"
                ? (workspace.context.branchId ?? undefined)
                : undefined,
          }).catch(() => null)
        : Promise.resolve(null),
      canViewFinance
        ? getFinanceDashboardSummary({
            branchId:
              workspace.context.branchScopeMode === "SINGLE_BRANCH"
                ? (workspace.context.branchId ?? undefined)
                : undefined,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);

  return {
    dashboard,
    attendanceSummary,
    financeSummary,
    canViewAdmissions,
    pendingApprovalsCount: pendingTasks.items.length,
    pendingApprovals: pendingTasks.items.slice(0, 20),
    announcements: Array.isArray(announcements) ? announcements.slice(0, 5) : [],
    webPortalOrigin: (process.env.APP_URL ?? "https://portal.school.arclivolabs.com").replace(
      /\/$/,
      "",
    ),
  };
}

export async function getMobilePrincipalDashboard() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");

  const workspace = await resolveSchoolWorkspaceContext({
    actor: verified.actor,
    rawSessionToken: verified.rawSessionToken,
  });
  if (workspace.status !== "READY") {
    throw new MobileServiceError(workspace.message, 403, workspace.status);
  }
  const perms = new Set(workspace.context.permissions);
  const roleKeys = new Set(workspace.context.roleKeys.map((r) => r.toUpperCase()));
  const hasPrincipalLeadershipAccess =
    roleKeys.has("PRINCIPAL") ||
    roleKeys.has("VICE_PRINCIPAL") ||
    roleKeys.has("SCHOOL_OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleKeys.has("BRANCH_ADMIN") ||
    roleKeys.has("ACADEMIC_COORDINATOR") ||
    roleKeys.has("EXAMINATION_CONTROLLER") ||
    perms.has("academics.assign_teachers") ||
    perms.has("examinations.approve_results") ||
    perms.has("school.lms.lesson_plans.approve") ||
    perms.has("school.update");
  if (!hasPrincipalLeadershipAccess) {
    throw new MobileServiceError("Principal workspace access denied.", 403, "FORBIDDEN");
  }
  const branchId =
    workspace.context.branchScopeMode === "SINGLE_BRANCH" ? workspace.context.branchId : undefined;
  const todayIso = getPrincipalDashboardDateIso(workspace.context.timezone ?? "Asia/Kolkata");
  const canViewLeave = perms.has("leave.view") || perms.has("leave.approve") || perms.has("hr.leave.view");
  const features = workspace.context.enabledFeatures;
  const canViewCorrections = (features.length === 0 || features.includes("attendance")) &&
    (perms.has("attendance.view") || perms.has("attendance.approve") ||
      (perms.has("attendance.reports") && perms.has("attendance.correct")));

  const [
    dashboard,
    attendanceSummary,
    absentTeachers,
    dailyTimetable,
    exams,
    pendingTasks,
    leaveInbox,
    correctionInbox,
    lessonPlans,
    assignments,
    workloads,
    calendarItems,
    announcements,
  ] = await Promise.all([
    getAuthorizedDashboardPayload({ actor: verified.actor, presetOverride: "PRINCIPAL" }).catch(
      () => null,
    ),
    perms.has("attendance.view") || perms.has("attendance.reports")
      ? getAttendanceAndLeaveReportSummary({
          branchId: branchId ?? undefined,
          targetDate: todayIso,
        }).catch(() => null)
      : Promise.resolve(null),
    perms.has("attendance.view")
      ? listAbsentTeachersForDay({
          branchId: branchId ?? undefined,
          attendanceDate: todayIso,
        }).catch(() => [])
      : Promise.resolve([]),
    perms.has("timetable.view")
      ? getDailyTimetableSchedule({ dateIso: todayIso, branchId: branchId ?? undefined }).catch(
          () => null,
        )
      : Promise.resolve(null),
    perms.has("examinations.view") || perms.has("school.exams.view")
      ? listExaminations({
          branchId: branchId ?? undefined,
          academicSessionId: workspace.context.academicSessionId ?? undefined,
        }).catch(() => [])
      : Promise.resolve([]),
    getSchoolPendingTasks({ actor: verified.actor, workspace }).catch(() => ({ items: [] })),
    canViewLeave ? listLeaveApplications({ branchId }).catch(() => []) : Promise.resolve([]),
    canViewCorrections ? listAttendanceCorrectionRequests({ branchId }).catch(() => []) : Promise.resolve([]),
    perms.has("school.lms.view") || perms.has("school.lms.lesson_plans.approve")
      ? listLessonPlans().catch(() => [])
      : Promise.resolve([]),
    perms.has("homework.view") || perms.has("school.lms.view")
      ? listAssignments({ isDailyHomework: true }).catch(() => [])
      : Promise.resolve([]),
    perms.has("academics.view_workload") || perms.has("academics.view")
      ? getTeacherWorkloadSummary({
          branchId: branchId ?? undefined,
          academicSessionId: workspace.context.academicSessionId ?? undefined,
        }).catch(() => null)
      : Promise.resolve(null),
    perms.has("academics.view") || perms.has("school.calendar.view")
      ? listAcademicCalendar({
          branchId: branchId ?? undefined,
          academicSessionId: workspace.context.academicSessionId ?? undefined,
        }).catch(() => [])
      : Promise.resolve([]),
    listSchoolAnnouncements().catch(() => []),
  ]);

  const scheduledSlots = dailyTimetable?.slots ?? [];
  const uncoveredSlotsCount = countUncoveredPrincipalSlots(absentTeachers, scheduledSlots);

  const examList = Array.isArray(exams) ? exams : [];
  const upcomingExams = selectUpcomingPrincipalExams(examList, todayIso, 6);

  const planRows = Array.isArray(lessonPlans) ? lessonPlans : [];
  const pendingLessonPlansCount = planRows.filter(
    (p: { status?: string }) =>
      p.status === "SUBMITTED" || p.status === "IN_REVIEW" || p.status === "PENDING",
  ).length;

  const approvals = selectPrincipalApprovals(pendingTasks.items, leaveInbox, correctionInbox);

  return {
    dashboard,
    attendanceSummary,
    scheduledClassesToday: scheduledSlots.length,
    absentTeachersCount: absentTeachers.length,
    uncoveredSlotsCount,
    absentTeachers: absentTeachers.slice(0, 10),
    dailySlots: scheduledSlots.slice(0, 12),
    upcomingExams,
    upcomingEventsCount: Array.isArray(calendarItems) ? calendarItems.length : 0,
    upcomingEvents: Array.isArray(calendarItems) ? calendarItems.slice(0, 6) : [],
    homeworkCount: Array.isArray(assignments) ? assignments.length : 0,
    pendingLessonPlansCount,
    workloadSummary: Array.isArray(workloads)
      ? {
          teacherCount: workloads.length,
          overloadedTeachers: workloads.filter(
            (w) => w.exceedsPreferredLimit || w.exceedsContractualLimit || w.exceedsDailyLimit,
          ).length,
        }
      : { teacherCount: 0, overloadedTeachers: 0 },
    pendingTasksCount: pendingTasks.items.length,
    pendingApprovalsCount: approvals.length,
    pendingApprovals: approvals.slice(0, 20),
    announcements: Array.isArray(announcements) ? announcements.slice(0, 5) : [],
  };
}

export async function getMobileAcademicCoordinatorDashboard() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");

  const workspace = await resolveSchoolWorkspaceContext({
    actor: verified.actor,
    rawSessionToken: verified.rawSessionToken,
  });
  if (workspace.status !== "READY") {
    throw new MobileServiceError(workspace.message, 403, workspace.status);
  }

  const perms = new Set(workspace.context.permissions);
  const roleKeys = new Set(workspace.context.roleKeys.map((r) => r.toUpperCase()));
  const roleNames = new Set(workspace.context.roleNames.map((n) => n.trim().toUpperCase()));
  const hasCoordinatorAccess =
    roleKeys.has("ACADEMIC_COORDINATOR") ||
    roleNames.has("ACADEMIC COORDINATOR") ||
    roleKeys.has("PRINCIPAL") ||
    roleNames.has("PRINCIPAL") ||
    roleKeys.has("VICE_PRINCIPAL") ||
    roleNames.has("VICE PRINCIPAL") ||
    roleKeys.has("SCHOOL_OWNER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleNames.has("SCHOOL ADMIN");
  if (!hasCoordinatorAccess) {
    throw new MobileServiceError("Academic Coordinator workspace access denied.", 403, "FORBIDDEN");
  }

  const branchId =
    workspace.context.branchScopeMode === "SINGLE_BRANCH" ? workspace.context.branchId : undefined;
  const sessionId = workspace.context.academicSessionId ?? undefined;
  const timezone = workspace.context.timezone ?? "Asia/Kolkata";
  const localClock = getLocalClockInTimezone(timezone);
  const todayIso = localClock.dateIso;

  const [
    classes,
    sections,
    subjectsRes,
    assignments,
    workloads,
    syllabuses,
    lessonPlans,
    lmsOverview,
    lmsAnalytics,
    timetables,
    dailyTimetable,
    exams,
    calendarItems,
    pendingTasks,
  ] = await Promise.all([
    perms.has("classes.view") || perms.has("academics.view")
      ? listAcademicClasses({
          branchId: branchId ?? undefined,
          academicSessionId: sessionId,
        }).catch(() => [])
      : Promise.resolve([]),
    perms.has("sections.view") || perms.has("academics.view")
      ? listClassSections({ branchId: branchId ?? undefined, academicSessionId: sessionId }).catch(
          () => [],
        )
      : Promise.resolve([]),
    perms.has("subjects.view") || perms.has("academics.view")
      ? listSubjectsAndGroups().catch(() => ({ subjects: [], subjectGroups: [] }))
      : Promise.resolve({ subjects: [], subjectGroups: [] }),
    perms.has("academics.view")
      ? listTeacherAssignments({
          branchId: branchId ?? undefined,
          academicSessionId: sessionId,
        }).catch(() => [])
      : Promise.resolve([]),
    perms.has("academics.view_workload") || perms.has("academics.view")
      ? getTeacherWorkloadSummary({
          branchId: branchId ?? undefined,
          academicSessionId: sessionId,
        }).catch(() => null)
      : Promise.resolve(null),
    perms.has("school.lms.view") || perms.has("curriculum.view")
      ? listSyllabuses(sessionId).catch(() => [])
      : Promise.resolve([]),
    perms.has("school.lms.view") || perms.has("school.lms.lesson_plans.approve")
      ? listLessonPlans().catch(() => [])
      : Promise.resolve([]),
    perms.has("school.lms.view") || perms.has("homework.view")
      ? getLmsOverviewSummary().catch(() => null)
      : Promise.resolve(null),
    perms.has("school.lms.progress.view") || perms.has("school.lms.reports.view")
      ? getLmsAnalyticsAndProgress().catch(() => null)
      : Promise.resolve(null),
    perms.has("timetable.view")
      ? listTimetables({ branchId: branchId ?? undefined, academicSessionId: sessionId }).catch(
          () => [],
        )
      : Promise.resolve([]),
    perms.has("timetable.view")
      ? getDailyTimetableSchedule({ dateIso: todayIso, branchId: branchId ?? undefined }).catch(
          () => null,
        )
      : Promise.resolve(null),
    perms.has("examinations.view") || perms.has("school.exams.view")
      ? listExaminations({ branchId: branchId ?? undefined, academicSessionId: sessionId }).catch(
          () => [],
        )
      : Promise.resolve([]),
    perms.has("academics.view") || perms.has("school.calendar.view")
      ? listAcademicCalendar({
          branchId: branchId ?? undefined,
          academicSessionId: sessionId,
        }).catch(() => [])
      : Promise.resolve([]),
    getSchoolPendingTasks({ actor: verified.actor, workspace }).catch(() => ({ items: [] })),
  ]);

  const planRows = Array.isArray(lessonPlans) ? lessonPlans : [];
  const pendingPlans = planRows.filter(
    (p: { status?: string }) =>
      p.status === "SUBMITTED" || p.status === "IN_REVIEW" || p.status === "PENDING",
  );
  const revisionPlans = planRows.filter(
    (p: { status?: string }) => p.status === "REVISION_REQUESTED",
  );

  const syllabusList = Array.isArray(syllabuses) ? syllabuses : [];
  const completionPcts = syllabusList
    .map(
      (s) =>
        (s as { completionSummary?: { completionPercent?: number } }).completionSummary
          ?.completionPercent,
    )
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const avgSyllabusCompletionPercent =
    completionPcts.length > 0
      ? Math.round(completionPcts.reduce((sum, v) => sum + v, 0) / completionPcts.length)
      : null;
  const behindSyllabusCount = completionPcts.filter((v) => v < 50).length;

  const ttList = Array.isArray(timetables) ? timetables : [];
  const publishedTimetablesCount = ttList.filter((t) => t.lifecycle_status === "PUBLISHED").length;
  const draftTimetablesCount = ttList.filter((t) => t.lifecycle_status !== "PUBLISHED").length;

  const dailySlots = dailyTimetable?.slots ?? [];
  const activeSubstitutionsCount = dailySlots.filter((s) => Boolean(s.activeOverride)).length;

  const workloadList = Array.isArray(workloads) ? workloads : [];
  const overloadedTeachersCount = workloadList.filter(
    (w) => w.exceedsPreferredLimit || w.exceedsContractualLimit || w.exceedsDailyLimit,
  ).length;

  const examList = Array.isArray(exams) ? exams : [];
  const upcomingExams = examList
    .filter((e) => e.status !== "ARCHIVED" && e.status !== "CANCELLED")
    .slice(0, 6);

  const academicTasks = pendingTasks.items.filter((t) => t.category !== "SUBSCRIPTION_RENEWAL");
  const calendarItemList = Array.isArray(calendarItems)
    ? calendarItems
    : ((calendarItems as { items?: unknown[] } | null)?.items ?? []);

  return {
    timezone,
    todayIso,
    currentTimeMinutes: localClock.minutesOfDay,
    counts: {
      totalClasses: Array.isArray(classes) ? classes.length : 0,
      activeSections: Array.isArray(sections) ? sections.length : 0,
      totalSubjects: Array.isArray(subjectsRes?.subjects) ? subjectsRes.subjects.length : 0,
      teacherAllocations: Array.isArray(assignments) ? assignments.length : 0,
      assignedTeachers: workloadList.length,
      overloadedTeachers: overloadedTeachersCount,
      syllabusesCount: syllabusList.length,
      avgSyllabusCompletionPercent,
      behindSyllabusCount,
      pendingLessonPlans: pendingPlans.length,
      revisionRequestedPlans: revisionPlans.length,
      publishedTimetables: publishedTimetablesCount,
      draftTimetables: draftTimetablesCount,
      scheduledClassesToday: dailySlots.length,
      activeSubstitutionsToday: activeSubstitutionsCount,
      assignmentsCount: lmsOverview?.assignmentsCount ?? 0,
      quizzesCount: lmsOverview?.quizzesCount ?? 0,
      materialsCount: lmsOverview?.materialsCount ?? 0,
      pendingGradingCount:
        lmsAnalytics?.cohort?.pendingGradingCount ?? lmsOverview?.pendingGradingCount ?? 0,
      upcomingExamsCount: upcomingExams.length,
      upcomingEventsCount: calendarItemList.length,
      pendingTasksCount: academicTasks.length,
    },
    pendingLessonPlans: pendingPlans.slice(0, 6),
    dailySlots: dailySlots.slice(0, 40),
    upcomingExams,
    pendingTasks: academicTasks.slice(0, 12),
    lmsAnalytics,
  };
}

export async function getMobileVicePrincipalDashboard() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");

  const workspace = await resolveSchoolWorkspaceContext({
    actor: verified.actor,
    rawSessionToken: verified.rawSessionToken,
  });
  if (workspace.status !== "READY") {
    throw new MobileServiceError(workspace.message, 403, workspace.status);
  }

  const perms = new Set(workspace.context.permissions);
  const roleKeys = new Set(workspace.context.roleKeys.map((r) => r.toUpperCase()));
  const roleNames = new Set(workspace.context.roleNames.map((n) => n.trim().toUpperCase()));
  const hasVpAccess =
    roleKeys.has("VICE_PRINCIPAL") ||
    roleNames.has("VICE PRINCIPAL") ||
    roleKeys.has("PRINCIPAL") ||
    roleNames.has("PRINCIPAL") ||
    roleKeys.has("SCHOOL_OWNER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleNames.has("SCHOOL ADMIN");
  if (!hasVpAccess) {
    throw new MobileServiceError("Vice Principal workspace access denied.", 403, "FORBIDDEN");
  }

  const branchId =
    workspace.context.branchScopeMode === "SINGLE_BRANCH" ? workspace.context.branchId : undefined;
  const sessionId = workspace.context.academicSessionId ?? undefined;
  const timezone = workspace.context.timezone ?? "Asia/Kolkata";
  const localClock = getLocalClockInTimezone(timezone);
  const todayIso = localClock.dateIso;

  const [
    attendanceSummary,
    employeeRegister,
    dailyTimetable,
    studentPage,
    facilityConfig,
    lmsOverview,
    lessonPlans,
    exams,
    pendingTasks,
    workloads,
    calendarItems,
    announcements,
  ] = await Promise.all([
    perms.has("attendance.view") || perms.has("attendance.reports")
      ? getAttendanceAndLeaveReportSummary({
          branchId: branchId ?? undefined,
          targetDate: todayIso,
        }).catch(() => null)
      : Promise.resolve(null),
    perms.has("attendance.view")
      ? listEmployeeAttendanceRegister({
          branchId: branchId ?? undefined,
          attendanceDate: todayIso,
        }).catch(() => null)
      : Promise.resolve(null),
    perms.has("timetable.view")
      ? getDailyTimetableSchedule({ dateIso: todayIso, branchId: branchId ?? undefined }).catch(
          () => null,
        )
      : Promise.resolve(null),
    perms.has("students.view")
      ? listSchoolStudents({
          page: 0,
          pageSize: 1,
          branchId: branchId ?? undefined,
          academicSessionId: sessionId,
        }).catch(() => null)
      : Promise.resolve(null),
    perms.has("academics.view")
      ? listFacilityAndTimingConfig({
          branchId: branchId ?? undefined,
          academicSessionId: sessionId,
        }).catch(() => null)
      : Promise.resolve(null),
    perms.has("school.lms.view") || perms.has("homework.view")
      ? getLmsOverviewSummary().catch(() => null)
      : Promise.resolve(null),
    perms.has("school.lms.view") || perms.has("school.lms.lesson_plans.approve")
      ? listLessonPlans().catch(() => [])
      : Promise.resolve([]),
    perms.has("examinations.view") || perms.has("school.exams.view")
      ? listExaminations({ branchId: branchId ?? undefined, academicSessionId: sessionId }).catch(
          () => [],
        )
      : Promise.resolve([]),
    getSchoolPendingTasks({ actor: verified.actor, workspace }).catch(() => ({ items: [] })),
    perms.has("academics.view_workload") || perms.has("academics.view")
      ? getTeacherWorkloadSummary({
          branchId: branchId ?? undefined,
          academicSessionId: sessionId,
        }).catch(() => null)
      : Promise.resolve(null),
    perms.has("academics.view") || perms.has("school.calendar.view")
      ? listAcademicCalendar({
          branchId: branchId ?? undefined,
          academicSessionId: sessionId,
        }).catch(() => [])
      : Promise.resolve([]),
    perms.has("school.communication.view") || perms.has("communication.view")
      ? listSchoolAnnouncements().catch(() => [])
      : Promise.resolve([]),
  ]);

  const registerRows =
    employeeRegister &&
    typeof employeeRegister === "object" &&
    "rows" in employeeRegister &&
    Array.isArray((employeeRegister as { rows?: unknown[] }).rows)
      ? (employeeRegister as { rows: Array<Record<string, unknown>> }).rows
      : [];
  const teacherRows = registerRows.filter((r) => r.isTeacher !== false);
  const absentTeachers = teacherRows.filter(
    (r) => r.status === "ABSENT" || r.status === "ON_LEAVE" || r.status === "LEAVE",
  );
  const presentTeachersCount = teacherRows.filter(
    (r) => r.status === "PRESENT" || r.status === "LATE",
  ).length;

  const absentTeacherNames = new Set(
    absentTeachers.map((t) => String(t.displayName ?? t.employeeName ?? "")).filter(Boolean),
  );
  const scheduledSlots = dailyTimetable?.slots ?? [];
  const activeSubstitutions = scheduledSlots.filter((slot) => Boolean(slot.activeOverride));
  const uncoveredSlotsCount = scheduledSlots.filter(
    (slot) => absentTeacherNames.has(slot.teacher_name) && !slot.activeOverride,
  ).length;

  const weekday = new Date(`${todayIso}T00:00:00Z`).getUTCDay();
  const workingDayConfig = facilityConfig?.workingDays?.find((d) => d.weekday === weekday) ?? null;

  const examList = Array.isArray(exams) ? exams : [];
  const upcomingExams = selectUpcomingSchoolExams(examList, todayIso, 6);

  const planRows = Array.isArray(lessonPlans) ? lessonPlans : [];
  const pendingLessonPlansCount = planRows.filter(
    (p: { status?: string }) =>
      p.status === "SUBMITTED" || p.status === "IN_REVIEW" || p.status === "PENDING",
  ).length;

  const academicTasks = pendingTasks.items.filter((t) => t.category !== "SUBSCRIPTION_RENEWAL");
  const calendarItemList = Array.isArray(calendarItems)
    ? calendarItems
    : ((calendarItems as { items?: unknown[] } | null)?.items ?? []);

  return {
    timezone,
    todayIso,
    currentTimeMinutes: localClock.minutesOfDay,
    isWorkingDay: workingDayConfig ? workingDayConfig.is_working_day : weekday !== 0,
    shifts: facilityConfig?.shifts ?? [],
    attendanceSummary,
    totalStudentsCount: studentPage?.totalCount ?? null,
    totalTeachersCount: teacherRows.length,
    presentTeachersCount,
    scheduledClassesToday: scheduledSlots.length,
    activeSubstitutionsCount: activeSubstitutions.length,
    absentTeachersCount: absentTeachers.length,
    uncoveredSlotsCount,
    absentTeachers: absentTeachers.slice(0, 12),
    dailySlots: scheduledSlots.slice(0, 40),
    upcomingExams,
    upcomingEventsCount: calendarItemList.length,
    homeworkCount: lmsOverview?.assignmentsCount ?? 0,
    homeworkPendingGradingCount: lmsOverview?.pendingGradingCount ?? 0,
    pendingLessonPlansCount,
    workloadSummary: Array.isArray(workloads)
      ? {
          teacherCount: workloads.length,
          overloadedTeachers: workloads.filter(
            (w) => w.exceedsPreferredLimit || w.exceedsContractualLimit || w.exceedsDailyLimit,
          ).length,
        }
      : { teacherCount: 0, overloadedTeachers: 0 },
    pendingApprovalsCount: academicTasks.length,
    pendingApprovals: academicTasks.slice(0, 20),
    announcements: Array.isArray(announcements) ? announcements.slice(0, 5) : [],
  };
}

export async function getMobileReceptionistDashboard() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");

  const workspace = await resolveSchoolWorkspaceContext({
    actor: verified.actor,
    rawSessionToken: verified.rawSessionToken,
  });
  if (workspace.status !== "READY") {
    throw new MobileServiceError(workspace.message, 403, workspace.status);
  }

  const perms = new Set(workspace.context.permissions);
  const roleKeys = new Set(workspace.context.roleKeys.map((r) => r.toUpperCase()));
  const roleNames = new Set(workspace.context.roleNames.map((n) => n.trim().toUpperCase()));
  const hasReceptionAccess =
    roleKeys.has("RECEPTIONIST") ||
    roleKeys.has("FRONT_OFFICE_STAFF") ||
    roleNames.has("RECEPTIONIST") ||
    roleNames.has("FRONT OFFICE STAFF") ||
    roleKeys.has("PRINCIPAL") ||
    roleNames.has("PRINCIPAL") ||
    roleKeys.has("VICE_PRINCIPAL") ||
    roleNames.has("VICE PRINCIPAL") ||
    roleKeys.has("BRANCH_ADMIN") ||
    roleNames.has("BRANCH ADMIN") ||
    roleKeys.has("SCHOOL_OWNER") ||
    roleNames.has("SCHOOL OWNER") ||
    roleKeys.has("SCHOOL_ADMIN") ||
    roleNames.has("SCHOOL ADMIN") ||
    perms.has("visitors.view") ||
    perms.has("school.admission_enquiries.view");
  if (!hasReceptionAccess) {
    throw new MobileServiceError(
      "Receptionist front-desk workspace access denied.",
      403,
      "FORBIDDEN",
    );
  }

  const schoolId = workspace.context.schoolId;
  const branchId =
    workspace.context.branchScopeMode === "SINGLE_BRANCH" ? workspace.context.branchId : undefined;
  const timezone = workspace.context.timezone ?? "Asia/Kolkata";
  const localClock = getLocalClockInTimezone(timezone);
  const todayIso = localClock.dateIso;

  const [deskData, pendingTasks, calendarItems] = await Promise.all([
    withTenantTransaction(
      getPrismaClient(),
      {
        schoolId,
        branchId: branchId ?? undefined,
        actorId: verified.actor.userId,
        actorMembershipId: verified.actor.membershipId!,
      },
      async (tx) => {
        const branchWhere = branchId ? { branchId } : {};
        const [
          visitors,
          appointments,
          pickups,
          lostFound,
          hosts,
          admEnqCounts,
          cntEnqCounts,
          openInboxCount,
          hostelPasses,
        ] = await Promise.all([
          perms.has("visitors.view")
            ? tx.frontOfficeVisitor.findMany({
                where: { schoolId, ...branchWhere },
                orderBy: [{ checkedInAt: "desc" }],
                take: 80,
                select: {
                  id: true,
                  visitorName: true,
                  organization: true,
                  hostEmployeeId: true,
                  purpose: true,
                  visitorCount: true,
                  status: true,
                  passToken: true,
                  passExpiresAt: true,
                  checkedInAt: true,
                  checkedOutAt: true,
                  branchId: true,
                },
              })
            : Promise.resolve([]),
          perms.has("visitors.view")
            ? tx.frontOfficeAppointment.findMany({
                where: { schoolId, ...branchWhere },
                orderBy: [{ scheduledAt: "asc" }],
                take: 80,
                select: {
                  id: true,
                  visitorName: true,
                  contactPhone: true,
                  hostEmployeeId: true,
                  purpose: true,
                  scheduledAt: true,
                  status: true,
                  branchId: true,
                  createdAt: true,
                },
              })
            : Promise.resolve([]),
          perms.has("visitors.view")
            ? tx.studentPickupRelease.findMany({
                where: { schoolId, ...branchWhere },
                orderBy: [{ createdAt: "desc" }],
                take: 50,
                select: {
                  id: true,
                  studentId: true,
                  guardianId: true,
                  pickupPersonName: true,
                  reason: true,
                  status: true,
                  guardianConsentAt: true,
                  guardianUserId: true,
                  identityVerifiedAt: true,
                  releasedAt: true,
                  createdAt: true,
                  branchId: true,
                },
              })
            : Promise.resolve([]),
          perms.has("visitors.view")
            ? tx.lostFoundItem.findMany({
                where: { schoolId, ...branchWhere },
                orderBy: [{ foundAt: "desc" }],
                take: 50,
                select: {
                  id: true,
                  reference: true,
                  description: true,
                  foundAt: true,
                  storageLocation: true,
                  status: true,
                  claimedByUserId: true,
                  claimNotes: true,
                  returnedAt: true,
                  branchId: true,
                },
              })
            : Promise.resolve([]),
          tx.employee.findMany({
            where: {
              schoolId,
              status: "ACTIVE",
              archivedAt: null,
              ...(branchId ? { currentBranchId: branchId } : {}),
            },
            orderBy: [{ displayName: "asc" }],
            take: 150,
            select: {
              id: true,
              displayName: true,
              isTeacher: true,
              currentDepartment: { select: { name: true } },
              currentDesignation: { select: { name: true } },
            },
          }),
          perms.has("school.admission_enquiries.view")
            ? tx.$queryRaw<Array<{ total: bigint; pending: bigint }>>`
                  SELECT
                    COUNT(*)::bigint AS total,
                    COUNT(*) FILTER (WHERE "status" IN ('NEW', 'CONTACTED', 'FOLLOW_UP', 'INTERESTED'))::bigint AS pending
                  FROM "admission_enquiries"
                  WHERE "school_id" = ${schoolId}::uuid
                `.catch(() => [{ total: 0n, pending: 0n }])
            : Promise.resolve([{ total: 0n, pending: 0n }]),
          perms.has("school.contact_enquiries.view")
            ? tx.$queryRaw<Array<{ total: bigint; open_cnt: bigint }>>`
                  SELECT
                    COUNT(*)::bigint AS total,
                    COUNT(*) FILTER (WHERE "status" IN ('NEW', 'ASSIGNED', 'IN_PROGRESS'))::bigint AS open_cnt
                  FROM "contact_enquiries"
                  WHERE "school_id" = ${schoolId}::uuid
                `.catch(() => [{ total: 0n, open_cnt: 0n }])
            : Promise.resolve([{ total: 0n, open_cnt: 0n }]),
          perms.has("school.communication.inbox.view")
            ? tx.communicationConversation
                .count({
                  where: {
                    schoolId,
                    status: { in: ["OPEN", "PENDING"] },
                  },
                })
                .catch(() => 0)
            : Promise.resolve(0),
          perms.has("visitors.view")
            ? tx.hostelGatePass.findMany({
                where: { schoolId, ...branchWhere, status: { in: ["APPROVED", "RELEASED"] } },
                orderBy: { createdAt: "desc" },
                take: 30,
                select: {
                  id: true,
                  leaveRequestId: true,
                  passNumber: true,
                  pickupPersonName: true,
                  purpose: true,
                  status: true,
                  validUntil: true,
                  releasedAt: true,
                  pickupIdentityVerifiedAt: true,
                  returnedAt: true,
                },
              })
            : Promise.resolve([]),
        ]);

        const gatePassLeaveIds = [...new Set(hostelPasses.map((p) => p.leaveRequestId))];
        const gatePassLeaves =
          gatePassLeaveIds.length > 0
            ? await tx.hostelLeaveRequest.findMany({
                where: { schoolId, id: { in: gatePassLeaveIds } },
                select: {
                  id: true,
                  studentId: true,
                  allocationId: true,
                  departureAt: true,
                  returnBy: true,
                },
              })
            : [];
        const hostelStudentIds = [...new Set(gatePassLeaves.map((l) => l.studentId))];
        const gatePassAllocIds = [...new Set(gatePassLeaves.map((l) => l.allocationId))];
        const gatePassAllocs =
          gatePassAllocIds.length > 0
            ? await tx.hostelAllocation.findMany({
                where: { schoolId, id: { in: gatePassAllocIds } },
                select: { id: true, hostelId: true },
              })
            : [];
        const hostelIds = [...new Set(gatePassAllocs.map((a) => a.hostelId))];

        const studentIds = [...new Set([...pickups.map((p) => p.studentId), ...hostelStudentIds])];
        const relIds = [...new Set(pickups.map((p) => p.guardianId))];

        const [students, enrollments, guardianRels, passHostels] = await Promise.all([
          studentIds.length > 0
            ? tx.student.findMany({
                where: { schoolId, id: { in: studentIds } },
                select: { id: true, preferredDisplayName: true, admissionNumber: true },
              })
            : Promise.resolve([]),
          studentIds.length > 0
            ? tx.studentEnrollment.findMany({
                where: { schoolId, studentId: { in: studentIds }, status: "ACTIVE" },
                select: { studentId: true, className: true, sectionName: true },
              })
            : Promise.resolve([]),
          relIds.length > 0
            ? tx.studentGuardianRelationship.findMany({
                where: { schoolId, id: { in: relIds } },
                select: {
                  id: true,
                  relationshipType: true,
                  isAuthorizedPickup: true,
                  status: true,
                  revokedAt: true,
                  guardian: { select: { fullName: true } },
                },
              })
            : Promise.resolve([]),
          hostelIds.length > 0
            ? tx.hostel.findMany({
                where: { schoolId, id: { in: hostelIds } },
                select: { id: true, name: true },
              })
            : Promise.resolve([]),
        ]);

        return {
          visitors,
          appointments,
          pickups,
          lostFound,
          hosts,
          admEnqCounts,
          cntEnqCounts,
          openInboxCount,
          students,
          enrollments,
          guardianRels,
          hostelPasses,
          gatePassLeaves,
          gatePassAllocs,
          passHostels,
        };
      },
    ),
    getSchoolPendingTasks({ actor: verified.actor, workspace }).catch(() => ({ items: [] })),
    perms.has("school.calendar.view")
      ? listAcademicCalendar({ branchId: branchId ?? undefined }).catch(() => [])
      : Promise.resolve([]),
  ]);

  const hostMap = new Map(deskData.hosts.map((h) => [h.id, h.displayName]));
  const studentMap = new Map(deskData.students.map((s) => [s.id, s]));
  const enrollMap = new Map(deskData.enrollments.map((e) => [e.studentId, e]));
  const relMap = new Map(deskData.guardianRels.map((r) => [r.id, r]));
  const passLeaveMap = new Map(deskData.gatePassLeaves.map((l) => [l.id, l]));
  const passHostelMap = new Map(deskData.passHostels.map((h) => [h.id, h.name]));
  const passAllocHostelMap = new Map(
    deskData.gatePassAllocs.map((a) => [a.id, passHostelMap.get(a.hostelId) ?? null]),
  );

  const now = new Date();
  const activeVisitors = deskData.visitors.filter((v) => v.status === "CHECKED_IN");
  const todaysVisitors = deskData.visitors.filter(
    (v) => v.checkedInAt.toISOString().slice(0, 10) === todayIso,
  );
  const expiredPasses = activeVisitors.filter((v) => v.passExpiresAt < now);
  const todaysAppointments = deskData.appointments.filter(
    (a) => a.scheduledAt.toISOString().slice(0, 10) === todayIso,
  );
  const pendingAppointments = deskData.appointments.filter(
    (a) => a.status === "REQUESTED" || a.status === "CONFIRMED",
  );
  const pendingPickups = deskData.pickups.filter((p) => p.status === "REQUESTED");
  const openLostFound = deskData.lostFound.filter((l) => l.status !== "RETURNED");
  const frontDeskTasks = pendingTasks.items.filter((t) => t.category !== "SUBSCRIPTION_RENEWAL");
  const calendarList = Array.isArray(calendarItems)
    ? calendarItems
    : ((calendarItems as { items?: unknown[] } | null)?.items ?? []);

  return {
    timezone,
    todayIso,
    currentTimeMinutes: localClock.minutesOfDay,
    counts: {
      todaysVisitors: todaysVisitors.length,
      activeVisitors: activeVisitors.length,
      expiredPasses: expiredPasses.length,
      todaysAppointments: todaysAppointments.length,
      pendingAppointments: pendingAppointments.length,
      admissionEnquiriesCount: Number(deskData.admEnqCounts[0]?.total ?? 0n),
      pendingEnquiriesCount: Number(deskData.admEnqCounts[0]?.pending ?? 0n),
      contactEnquiriesCount: Number(deskData.cntEnqCounts[0]?.total ?? 0n),
      openContactEnquiries: Number(deskData.cntEnqCounts[0]?.open_cnt ?? 0n),
      pendingPickupsCount: pendingPickups.length,
      foundItemsCount: openLostFound.length,
      openInboxThreads: deskData.openInboxCount,
      upcomingEventsCount: calendarList.length,
      pendingTasksCount: frontDeskTasks.length,
    },
    hosts: deskData.hosts.map((h) => ({
      id: h.id,
      displayName: h.displayName,
      isTeacher: h.isTeacher,
      department: h.currentDepartment?.name ?? null,
      designation: h.currentDesignation?.name ?? null,
    })),
    visitors: deskData.visitors.map((v) => ({
      id: v.id,
      visitorName: v.visitorName,
      organization: v.organization,
      hostEmployeeId: v.hostEmployeeId,
      hostName: v.hostEmployeeId ? (hostMap.get(v.hostEmployeeId) ?? null) : null,
      purpose: v.purpose,
      visitorCount: v.visitorCount,
      status: v.status,
      passToken: v.passToken,
      passExpiresAt: v.passExpiresAt.toISOString(),
      checkedInAt: v.checkedInAt.toISOString(),
      checkedOutAt: v.checkedOutAt ? v.checkedOutAt.toISOString() : null,
      branchId: v.branchId,
    })),
    appointments: deskData.appointments.map((a) => ({
      id: a.id,
      visitorName: a.visitorName,
      contactPhone: a.contactPhone,
      hostEmployeeId: a.hostEmployeeId,
      hostName: a.hostEmployeeId ? (hostMap.get(a.hostEmployeeId) ?? null) : null,
      purpose: a.purpose,
      scheduledAt: a.scheduledAt.toISOString(),
      status: a.status,
      branchId: a.branchId,
    })),
    pickupReleases: deskData.pickups.map((p) => {
      const stu = studentMap.get(p.studentId);
      const enr = enrollMap.get(p.studentId);
      const rel = relMap.get(p.guardianId);
      const authorizationValid = Boolean(
        rel && rel.status === "ACTIVE" && rel.isAuthorizedPickup && !rel.revokedAt,
      );
      return {
        id: p.id,
        studentId: p.studentId,
        studentName: stu?.preferredDisplayName ?? null,
        admissionNumber: stu?.admissionNumber ?? null,
        className: enr?.className ?? null,
        sectionName: enr?.sectionName ?? null,
        guardianId: p.guardianId,
        guardianName: rel?.guardian?.fullName ?? null,
        relationshipType: rel?.relationshipType ?? null,
        authorizationValid,
        pickupPersonName: p.pickupPersonName,
        reason: p.reason,
        status: p.status,
        guardianConsentAt: p.guardianConsentAt.toISOString(),
        identityVerifiedAt: p.identityVerifiedAt ? p.identityVerifiedAt.toISOString() : null,
        releasedAt: p.releasedAt ? p.releasedAt.toISOString() : null,
        canReleaseByCurrentUser: p.guardianUserId !== verified.actor.userId,
        createdAt: p.createdAt.toISOString(),
      };
    }),
    lostFound: deskData.lostFound.map((l) => ({
      id: l.id,
      reference: l.reference,
      description: l.description,
      foundAt: l.foundAt.toISOString(),
      storageLocation: l.storageLocation,
      status: l.status,
      claimNotes: l.claimNotes,
      returnedAt: l.returnedAt ? l.returnedAt.toISOString() : null,
      canDecideByCurrentUser: l.claimedByUserId !== verified.actor.userId,
    })),
    hostelGatePasses: deskData.hostelPasses.map((gp) => {
      const lv = passLeaveMap.get(gp.leaveRequestId);
      const stu = lv ? studentMap.get(lv.studentId) : undefined;
      return {
        id: gp.id,
        passNumber: gp.passNumber,
        studentName: stu?.preferredDisplayName ?? null,
        admissionNumber: stu?.admissionNumber ?? null,
        hostelName: lv ? (passAllocHostelMap.get(lv.allocationId) ?? null) : null,
        pickupPersonName: gp.pickupPersonName,
        purpose: gp.purpose,
        status: gp.status,
        validUntil: gp.validUntil.toISOString(),
        releasedAt: gp.releasedAt ? gp.releasedAt.toISOString() : null,
        pickupVerified: Boolean(gp.pickupIdentityVerifiedAt),
        returnedAt: gp.returnedAt ? gp.returnedAt.toISOString() : null,
      };
    }),
    pendingTasks: frontDeskTasks.slice(0, 12),
  };
}

export async function getMobileTransportManagerDashboard() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) throw new MobileServiceError("Authentication required.", 401, "UNAUTHENTICATED");

  const workspace = await resolveSchoolWorkspaceContext({
    actor: verified.actor,
    rawSessionToken: verified.rawSessionToken,
  });
  if (workspace.status !== "READY") {
    throw new MobileServiceError(workspace.message, 403, workspace.status);
  }

  const perms = new Set(workspace.context.permissions);
  const roleKeys = new Set(workspace.context.roleKeys.map((r) => r.toUpperCase()));
  const roleNames = new Set(workspace.context.roleNames.map((n) => n.trim().toUpperCase()));
  const isPureCrewRole =
    (roleKeys.has("TRANSPORT_DRIVER") ||
      roleKeys.has("DRIVER") ||
      roleKeys.has("BUS_ATTENDANT") ||
      roleNames.has("DRIVER") ||
      roleNames.has("TRANSPORT DRIVER") ||
      roleNames.has("BUS ATTENDANT")) &&
    !roleKeys.has("TRANSPORT_MANAGER") &&
    !roleNames.has("TRANSPORT MANAGER") &&
    !perms.has("transport.manage_vehicles") &&
    !perms.has("transport.manage_routes") &&
    !perms.has("transport.manage_drivers");

  const hasTransportManagerAccess =
    !isPureCrewRole &&
    (roleKeys.has("TRANSPORT_MANAGER") ||
      roleNames.has("TRANSPORT MANAGER") ||
      roleKeys.has("SCHOOL_OWNER") ||
      roleNames.has("SCHOOL OWNER") ||
      roleKeys.has("SCHOOL_ADMIN") ||
      roleNames.has("SCHOOL ADMIN") ||
      roleKeys.has("BRANCH_ADMIN") ||
      roleNames.has("BRANCH ADMIN") ||
      roleKeys.has("PRINCIPAL") ||
      roleNames.has("PRINCIPAL") ||
      perms.has("transport.manage_vehicles") ||
      perms.has("transport.manage_routes") ||
      perms.has("transport.manage_drivers") ||
      perms.has("transport.assign_students") ||
      perms.has("transport.manage_trips"));

  if (!hasTransportManagerAccess) {
    throw new MobileServiceError("Transport manager workspace access denied.", 403, "FORBIDDEN");
  }

  const schoolId = workspace.context.schoolId;
  const branchId =
    workspace.context.branchScopeMode === "SINGLE_BRANCH" ? workspace.context.branchId : undefined;
  const authorizedBranchIds = workspace.context.authorizedBranchIds;
  const hasSchoolWideAccess = workspace.context.hasSchoolWideAccess;
  const branchWhere = branchId
    ? { branchId }
    : hasSchoolWideAccess
      ? {}
      : { branchId: { in: authorizedBranchIds } };
  const employeeBranchWhere = branchId
    ? { currentBranchId: branchId }
    : hasSchoolWideAccess
      ? {}
      : { currentBranchId: { in: authorizedBranchIds } };
  const timezone = workspace.context.timezone ?? "Asia/Kolkata";
  const localClock = getLocalClockInTimezone(timezone);
  const todayIso = localClock.dateIso;
  const todayDate = new Date(`${todayIso}T00:00:00.000Z`);
  const externalTelemetryEnabled = Boolean(process.env.TRANSPORT_TELEMETRY_SECRET?.trim());
  const driverLocationSharingEnabled = process.env.TRANSPORT_DRIVER_GPS_ENABLED === "true";

  const [fleetData, pendingTasks, calendarItems] = await Promise.all([
    withTenantTransaction(
      getPrismaClient(),
      {
        schoolId,
        branchId: branchId ?? undefined,
        actorId: verified.actor.userId,
        actorMembershipId: verified.actor.membershipId!,
      },
      async (tx) => {
        const [
          schoolMeta,
          vehicles,
          routes,
          allocations,
          trips,
          crewRoleAssignments,
          transportExpenses,
          complaints,
          commThreads,
          earlyReleases,
        ] = await Promise.all([
          tx.school.findUnique({ where: { id: schoolId }, select: { defaultCurrency: true } }),
          tx.transportVehicle.findMany({
            where: { schoolId, ...branchWhere },
            orderBy: [{ vehicleNo: "asc" }],
            take: 100,
            select: {
              id: true,
              branchId: true,
              vehicleNo: true,
              registrationNo: true,
              name: true,
              vehicleType: true,
              manufacturer: true,
              model: true,
              gpsDeviceRef: true,
              passengerCapacity: true,
              fuelType: true,
              odometerKm: true,
              status: true,
            },
          }),
          tx.transportRoute.findMany({
            where: { schoolId, ...branchWhere },
            orderBy: [{ code: "asc" }, { version: "desc" }],
            take: 120,
            select: {
              id: true,
              branchId: true,
              vehicleId: true,
              code: true,
              name: true,
              version: true,
              serviceDays: true,
              effectiveFrom: true,
              effectiveUntil: true,
              isActive: true,
              supersedesRouteId: true,
            },
          }),
          tx.studentTransportAllocation.findMany({
            where: { schoolId, ...branchWhere },
            orderBy: [{ createdAt: "desc" }],
            take: 250,
            select: {
              id: true,
              branchId: true,
              studentId: true,
              academicSessionId: true,
              routeId: true,
              pickupRouteStopId: true,
              dropRouteStopId: true,
              serviceMode: true,
              status: true,
              effectiveFrom: true,
              effectiveUntil: true,
            },
          }),
          tx.transportTrip.findMany({
            where: { schoolId, ...branchWhere },
            orderBy: [{ tripDate: "desc" }, { scheduledDepartAt: "asc" }],
            take: 100,
          }),
          tx.schoolRoleAssignment
            .findMany({
              where: {
                schoolId,
                status: "ACTIVE",
                role: { key: { in: ["TRANSPORT_DRIVER", "DRIVER", "BUS_ATTENDANT"] } },
              },
              select: {
                role: { select: { key: true } },
                membership: {
                  select: {
                    employeeAccountLinks: {
                      where: { status: "ACTIVE" },
                      select: { employeeId: true },
                      take: 1,
                    },
                  },
                },
              },
              take: 150,
            })
            .catch(() => []),
          tx.expenseRecord
            .findMany({
              where: {
                schoolId,
                ...branchWhere,
                sourceModule: { in: ["TRANSPORT_FUEL", "TRANSPORT_MAINTENANCE"] },
              },
              orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
              take: 60,
              select: {
                id: true,
                expenseNumber: true,
                sourceModule: true,
                sourceId: true,
                description: true,
                transactionDate: true,
                currency: true,
                amountMinor: true,
                status: true,
              },
            })
            .catch(() => []),
          tx.portalServiceRequest
            .findMany({
              where: {
                schoolId,
                OR: [
                  { routedDepartment: "TRANSPORT" },
                  { subject: { contains: "bus", mode: "insensitive" } },
                  { subject: { contains: "transport", mode: "insensitive" } },
                ],
              },
              orderBy: [{ createdAt: "desc" }],
              take: 40,
              select: {
                id: true,
                requestCategory: true,
                subject: true,
                description: true,
                priority: true,
                status: true,
                routedDepartment: true,
                resolutionNotes: true,
                createdAt: true,
              },
            })
            .catch(() => []),
          tx.communicationConversation
            .findMany({
              where: {
                schoolId,
                ...branchWhere,
                assignedDepartment: "TRANSPORT",
                status: { in: ["OPEN", "PENDING"] },
              },
              orderBy: [{ lastMessageAt: "desc" }],
              take: 30,
              select: {
                id: true,
                subject: true,
                status: true,
                channel: true,
                lastMessageAt: true,
                unreadCount: true,
              },
            })
            .catch(() => []),
          tx.studentPickupRelease
            .findMany({
              where: {
                schoolId,
                ...branchWhere,
                status: "RELEASED",
                releasedAt: { gte: todayDate },
              },
              select: {
                id: true,
                studentId: true,
                releasedAt: true,
              },
              take: 100,
            })
            .catch(() => []),
        ]);

        const allocationMetrics = await loadTransportAllocationMetrics(tx, schoolId, branchWhere);

        const vehicleIds = vehicles.map((vehicle) => vehicle.id);
        const [vehicleDocuments, locationEvents] = await Promise.all([
          vehicleIds.length > 0
            ? tx.transportVehicleDocument.findMany({
                where: { schoolId, vehicleId: { in: vehicleIds } },
                orderBy: [{ expiresAt: "asc" }, { createdAt: "desc" }],
                take: 200,
              })
            : Promise.resolve([]),
          loadLatestVehicleLocationEvents(tx, schoolId, vehicleIds).catch(() => []),
        ]);

        const routeIds = routes.map((r) => r.id);
        const tripIds = trips.map((t) => t.id);
        const allocatedStudentIds = [...new Set(allocations.map((a) => a.studentId))];
        const crewEmpIds = [
          ...new Set([
            ...crewRoleAssignments
              .map((a) => a.membership.employeeAccountLinks[0]?.employeeId)
              .filter((id): id is string => Boolean(id)),
            ...trips.map((t) => t.driverEmployeeId).filter((id): id is string => Boolean(id)),
            ...trips.map((t) => t.attendantEmployeeId).filter((id): id is string => Boolean(id)),
          ]),
        ];

        const [
          routeStops,
          tripEvents,
          students,
          enrollments,
          crewEmployees,
          transportInvoiceItems,
        ] = await Promise.all([
          routeIds.length > 0
            ? tx.transportRouteStop.findMany({
                where: { schoolId, routeId: { in: routeIds } },
                orderBy: [{ stopOrder: "asc" }],
              })
            : Promise.resolve([]),
          tripIds.length > 0
            ? tx.transportTripEvent.findMany({
                where: { schoolId, tripId: { in: tripIds } },
                orderBy: [{ occurredAt: "asc" }],
              })
            : Promise.resolve([]),
          allocatedStudentIds.length > 0
            ? tx.student.findMany({
                where: { schoolId, id: { in: allocatedStudentIds } },
                select: { id: true, preferredDisplayName: true, admissionNumber: true },
              })
            : Promise.resolve([]),
          allocatedStudentIds.length > 0
            ? tx.studentEnrollment.findMany({
                where: {
                  schoolId,
                  ...branchWhere,
                  studentId: { in: allocatedStudentIds },
                  status: "ACTIVE",
                },
                select: { studentId: true, className: true, sectionName: true },
              })
            : Promise.resolve([]),
          crewEmpIds.length > 0
            ? tx.employee.findMany({
                where: {
                  schoolId,
                  id: { in: crewEmpIds },
                  status: "ACTIVE",
                  archivedAt: null,
                  ...employeeBranchWhere,
                },
                orderBy: [{ displayName: "asc" }],
                select: {
                  id: true,
                  employeeCode: true,
                  displayName: true,
                  officialEmail: true,
                  personalPhone: true,
                  currentBranchId: true,
                  currentDesignation: { select: { name: true } },
                },
              })
            : Promise.resolve([]),
          allocatedStudentIds.length > 0
            ? tx.studentFeeInvoiceItem
                .findMany({
                  where: {
                    schoolId,
                    feeCategory: {
                      OR: [
                        { code: { contains: "TRANSPORT", mode: "insensitive" } },
                        { name: { contains: "transport", mode: "insensitive" } },
                      ],
                    },
                    invoice: {
                      studentId: { in: allocatedStudentIds },
                      ...branchWhere,
                      status: { in: ["ISSUED", "PARTIALLY_PAID", "PAID", "OVERDUE"] },
                    },
                  },
                  select: {
                    amountMinor: true,
                    invoice: { select: { status: true, studentId: true } },
                  },
                  take: 300,
                })
                .catch(() => [])
            : Promise.resolve([]),
        ]);

        const visibleCrewIds = crewEmployees.map((employee) => employee.id);
        const [crewAttendance, crewLeaves, crewDocuments] = await Promise.all([
          visibleCrewIds.length > 0
            ? tx.employeeDailyAttendance
                .findMany({
                  where: {
                    schoolId,
                    employeeId: { in: visibleCrewIds },
                    attendanceDate: todayDate,
                  },
                  select: { employeeId: true, status: true },
                })
                .catch(() => [])
            : Promise.resolve([]),
          visibleCrewIds.length > 0
            ? tx.leaveApplication
                .findMany({
                  where: {
                    schoolId,
                    employeeId: { in: visibleCrewIds },
                    applicantKind: "EMPLOYEE",
                    status: "APPROVED",
                    startDate: { lte: todayDate },
                    endDate: { gte: todayDate },
                  },
                  select: { employeeId: true, startDate: true, endDate: true },
                })
                .catch(() => [])
            : Promise.resolve([]),
          visibleCrewIds.length > 0
            ? tx.employeeDocument
                .findMany({
                  where: { schoolId, employeeId: { in: visibleCrewIds }, isArchived: false },
                  select: {
                    id: true,
                    employeeId: true,
                    category: true,
                    title: true,
                    verificationStatus: true,
                    expiresAt: true,
                  },
                })
                .catch(() => [])
            : Promise.resolve([]),
        ]);

        const crewRoleByEmployee = new Map<string, "DRIVER" | "ATTENDANT">();
        for (const assignment of crewRoleAssignments) {
          const employeeId = assignment.membership.employeeAccountLinks[0]?.employeeId;
          if (employeeId) {
            crewRoleByEmployee.set(
              employeeId,
              assignment.role.key === "BUS_ATTENDANT" ? "ATTENDANT" : "DRIVER",
            );
          }
        }
        for (const trip of trips) {
          if (trip.driverEmployeeId && !crewRoleByEmployee.has(trip.driverEmployeeId)) {
            crewRoleByEmployee.set(trip.driverEmployeeId, "DRIVER");
          }
          if (trip.attendantEmployeeId && !crewRoleByEmployee.has(trip.attendantEmployeeId)) {
            crewRoleByEmployee.set(trip.attendantEmployeeId, "ATTENDANT");
          }
        }
        const dashboardDriverIds = crewEmployees
          .filter((employee) => crewRoleByEmployee.get(employee.id) === "DRIVER")
          .map((employee) => employee.id);
        const busyDriverIds = new Set(
          trips
            .filter(
              (trip) =>
                trip.tripDate.getTime() === todayDate.getTime() &&
                ["SCHEDULED", "AWAITING_READINESS", "READY", "IN_PROGRESS", "DELAYED"].includes(
                  trip.status,
                ),
            )
            .map((trip) => trip.driverEmployeeId)
            .filter((id): id is string => Boolean(id)),
        );
        const availableDrivers = countAvailableTransportDrivers(
          dashboardDriverIds,
          busyDriverIds,
          new Set(
            crewLeaves.map((leave) => leave.employeeId).filter((id): id is string => Boolean(id)),
          ),
        );

        const stopIds = [...new Set(routeStops.map((s) => s.stopId))];
        const stops =
          stopIds.length > 0
            ? await tx.transportStop.findMany({
                where: { schoolId, id: { in: stopIds } },
                select: { id: true, code: true, name: true, latitude: true, longitude: true },
              })
            : [];

        const extendedExtras = await loadExtendedTransportDashboardExtras(
          tx,
          schoolId,
          branchWhere,
          {
            totalVehicles: vehicles.length,
            availableVehicles: vehicles.filter((v) => v.status === "AVAILABLE").length,
            underMaintenance: vehicles.filter((v) => v.status === "UNDER_MAINTENANCE").length,
            activeRoutes: routes.filter((r) => r.isActive).length,
            runningTrips: trips.filter((t) => t.status === "IN_PROGRESS").length,
            delayedTrips: trips.filter((t) => t.status === "DELAYED").length,
            assignedStudents: allocationMetrics.activeAllocationCount,
            studentsOnboard: 0,
            availableDrivers,
            expiringDocs: vehicleDocuments.filter(
              (d) => d.expiresAt !== null && d.expiresAt <= new Date(Date.now() + 30 * 86_400_000),
            ).length,
            openComplaints: complaints.length + commThreads.length,
          },
        );

        return {
          currency: schoolMeta?.defaultCurrency ?? "INR",
          vehicles,
          vehicleDocuments,
          routes,
          routeStops,
          stops,
          allocations,
          allocationMetrics,
          trips,
          tripEvents,
          locationEvents,
          crewRoleAssignments,
          crewEmployees,
          crewAttendance,
          crewLeaves,
          crewDocuments,
          availableDrivers,
          students,
          enrollments,
          transportExpenses,
          transportInvoiceItems,
          complaints,
          commThreads,
          earlyReleases,
          extendedExtras,
        };
      },
    ),
    getSchoolPendingTasks({ actor: verified.actor, workspace }).catch(() => ({ items: [] })),
    perms.has("school.calendar.view")
      ? listAcademicCalendar({ branchId: branchId ?? undefined }).catch(() => [])
      : Promise.resolve([]),
  ]);

  const gpsConfigured =
    driverLocationSharingEnabled ||
    (externalTelemetryEnabled &&
      fleetData.vehicles.some((vehicle) => Boolean(vehicle.gpsDeviceRef)));

  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 86_400_000);
  const branchVehicleIds = new Set(fleetData.vehicles.map((v) => v.id));
  const vehicleDocsInBranch = fleetData.vehicleDocuments.filter((d) =>
    branchVehicleIds.has(d.vehicleId),
  );
  const stopMap = new Map(fleetData.stops.map((s) => [s.id, s]));
  const studentMap = new Map(fleetData.students.map((s) => [s.id, s]));
  const enrollMap = new Map(fleetData.enrollments.map((e) => [e.studentId, e]));
  const earlyReleaseMap = new Map(
    fleetData.earlyReleases.map((r) => [r.studentId, r.releasedAt?.toISOString() ?? null]),
  );

  const activeRoutes = fleetData.routes.filter((r) => r.isActive);
  const todaysTrips = fleetData.trips.filter(
    (t) => t.tripDate.toISOString().slice(0, 10) === todayIso,
  );
  const runningTrips = todaysTrips.filter((t) => t.status === "IN_PROGRESS");
  const delayedTrips = todaysTrips.filter((t) => t.status === "DELAYED");
  const scheduledDepartures = todaysTrips.filter(
    (t) => t.status === "SCHEDULED" || t.status === "READY",
  );

  const onboardCount = runningTrips.reduce((sum, trip) => {
    const evs = fleetData.tripEvents.filter((e) => e.tripId === trip.id);
    const boarded = new Set(evs.filter((e) => e.eventType === "BOARDED").map((e) => e.studentId));
    const dropped = new Set(evs.filter((e) => e.eventType === "DROPPED").map((e) => e.studentId));
    let on = 0;
    for (const sid of boarded) {
      if (!dropped.has(sid) && !earlyReleaseMap.has(sid)) on += 1;
    }
    return sum + on;
  }, 0);

  const latestGpsByVehicle = new Map<string, (typeof fleetData.locationEvents)[number]>();
  for (const ev of fleetData.locationEvents) {
    if (!branchVehicleIds.has(ev.vehicleId)) continue;
    if (!latestGpsByVehicle.has(ev.vehicleId)) {
      latestGpsByVehicle.set(ev.vehicleId, ev);
    }
  }

  const roleKeyByEmpId = new Map<string, "DRIVER" | "ATTENDANT">();
  for (const ra of fleetData.crewRoleAssignments) {
    const empId = ra.membership.employeeAccountLinks[0]?.employeeId;
    if (empId) {
      roleKeyByEmpId.set(empId, ra.role.key === "BUS_ATTENDANT" ? "ATTENDANT" : "DRIVER");
    }
  }
  for (const trip of fleetData.trips) {
    if (trip.driverEmployeeId && !roleKeyByEmpId.has(trip.driverEmployeeId)) {
      roleKeyByEmpId.set(trip.driverEmployeeId, "DRIVER");
    }
    if (trip.attendantEmployeeId && !roleKeyByEmpId.has(trip.attendantEmployeeId)) {
      roleKeyByEmpId.set(trip.attendantEmployeeId, "ATTENDANT");
    }
  }
  const attByEmpId = new Map(fleetData.crewAttendance.map((a) => [a.employeeId, a.status]));
  const leaveEmpIds = new Set(
    fleetData.crewLeaves.map((l) => l.employeeId).filter((id): id is string => Boolean(id)),
  );

  const expiringVehicleDocs = vehicleDocsInBranch.filter(
    (d) => d.expiresAt !== null && d.expiresAt <= in30Days,
  );
  const expiringCrewDocs = fleetData.crewDocuments.filter(
    (d) => d.expiresAt !== null && d.expiresAt <= in30Days,
  );
  const routeActiveCountMap = fleetData.allocationMetrics.routeAllocationCounts;

  const unresolvedExceptionsCount = fleetData.tripEvents.filter(
    (e) => e.eventType === "EXCEPTION",
  ).length;
  const pendingComplaintsCount =
    fleetData.complaints.filter((c) => !["COMPLETED", "REJECTED", "CANCELLED"].includes(c.status))
      .length + fleetData.commThreads.length;

  let totalBilledMinor = 0;
  let outstandingMinor = 0;
  const billedStudentIds = new Set<string>();
  for (const item of fleetData.transportInvoiceItems) {
    const amt = Number(item.amountMinor);
    totalBilledMinor += amt;
    billedStudentIds.add(item.invoice.studentId);
    if (["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(item.invoice.status)) {
      outstandingMinor += amt;
    }
  }

  const transportTasks = pendingTasks.items.filter((t) => t.category !== "SUBSCRIPTION_RENEWAL");
  const calendarList = Array.isArray(calendarItems)
    ? calendarItems
    : ((calendarItems as { items?: unknown[] } | null)?.items ?? []);

  return {
    timezone,
    todayIso,
    currency: fleetData.currency,
    counts: {
      totalVehicles: fleetData.vehicles.length,
      activeVehicles: fleetData.vehicles.filter((v) => v.status === "ASSIGNED").length,
      availableVehicles: fleetData.vehicles.filter((v) => v.status === "AVAILABLE").length,
      maintenanceVehicles: fleetData.vehicles.filter((v) => v.status === "UNDER_MAINTENANCE")
        .length,
      outOfServiceVehicles: fleetData.vehicles.filter((v) => v.status === "OUT_OF_SERVICE").length,
      activeRoutes: activeRoutes.length,
      runningTrips: runningTrips.length,
      delayedTrips: delayedTrips.length,
      scheduledDepartures: scheduledDepartures.length,
      studentsAssigned: fleetData.allocationMetrics.activeAllocationCount,
      studentsOnboard: onboardCount,
      availableDrivers: fleetData.availableDrivers,
      pendingComplaints: pendingComplaintsCount,
      expiringDocuments: expiringVehicleDocs.length + expiringCrewDocs.length,
      unresolvedExceptions: unresolvedExceptionsCount,
      upcomingEventsCount: calendarList.length,
      pendingTasksCount: transportTasks.length,
    },
    gps: {
      configured: gpsConfigured,
      liveVehicleCount: [...latestGpsByVehicle.values()].filter((e) => e.expiresAt > now).length,
      providerNotice: gpsConfigured
        ? "Authorized driver phone sharing and configured tracker pings are shown with their last-update time."
        : "No driver phone sharing or configured vehicle GPS tracker is available in this branch.",
    },
    vehicles: fleetData.vehicles.map((v) => {
      const gpsEvent = latestGpsByVehicle.get(v.id) ?? null;
      const gpsState = classifyVehicleLocationStatus(gpsEvent, {
        configured:
          driverLocationSharingEnabled || (externalTelemetryEnabled && Boolean(v.gpsDeviceRef)),
        now,
      });
      const assignedRoutes = activeRoutes.filter((r) => r.vehicleId === v.id);
      const allocatedSeats = assignedRoutes.reduce(
        (sum, r) => sum + (routeActiveCountMap.get(r.id) ?? 0),
        0,
      );
      return {
        id: v.id,
        branchId: v.branchId,
        vehicleNo: v.vehicleNo,
        registrationNo: v.registrationNo,
        name: v.name,
        vehicleType: v.vehicleType,
        manufacturer: v.manufacturer,
        model: v.model,
        gpsDeviceRef: v.gpsDeviceRef,
        passengerCapacity: v.passengerCapacity,
        allocatedSeats,
        fuelType: v.fuelType,
        odometerKm: v.odometerKm,
        status: v.status,
        gpsStatus: gpsState.status,
        gpsFreshnessSeconds: gpsState.freshnessSeconds,
        lastLocation: gpsEvent
          ? {
              latitude: Number(gpsEvent.latitude),
              longitude: Number(gpsEvent.longitude),
              recordedAt: gpsEvent.recordedAt.toISOString(),
              expiresAt: gpsEvent.expiresAt.toISOString(),
            }
          : null,
      };
    }),
    vehicleDocuments: vehicleDocsInBranch.map((d) => ({
      id: d.id,
      vehicleId: d.vehicleId,
      documentType: d.documentType,
      documentNumber: d.documentNumber,
      issuedAt: d.issuedAt ? d.issuedAt.toISOString().slice(0, 10) : null,
      expiresAt: d.expiresAt ? d.expiresAt.toISOString().slice(0, 10) : null,
      verificationStatus: d.verificationStatus,
      isExpired: d.expiresAt !== null && d.expiresAt < now,
      isExpiringSoon: d.expiresAt !== null && d.expiresAt >= now && d.expiresAt <= in30Days,
    })),
    routes: fleetData.routes.map((r) => ({
      id: r.id,
      branchId: r.branchId,
      vehicleId: r.vehicleId,
      code: r.code,
      name: r.name,
      version: r.version,
      serviceDays: r.serviceDays,
      effectiveFrom: r.effectiveFrom.toISOString().slice(0, 10),
      effectiveUntil: r.effectiveUntil ? r.effectiveUntil.toISOString().slice(0, 10) : null,
      isActive: r.isActive,
      supersedesRouteId: r.supersedesRouteId,
      activeStudentCount: routeActiveCountMap.get(r.id) ?? 0,
      stops: fleetData.routeStops
        .filter((rs) => rs.routeId === r.id)
        .map((rs) => {
          const st = stopMap.get(rs.stopId);
          return {
            id: rs.id,
            stopId: rs.stopId,
            stopOrder: rs.stopOrder,
            pickupTime: rs.pickupTime,
            dropTime: rs.dropTime,
            stop: st
              ? {
                  id: st.id,
                  code: st.code,
                  name: st.name,
                  latitude: st.latitude ? Number(st.latitude) : null,
                  longitude: st.longitude ? Number(st.longitude) : null,
                }
              : null,
          };
        }),
    })),
    allocations: fleetData.allocations.map((a) => {
      const stu = studentMap.get(a.studentId);
      const enr = enrollMap.get(a.studentId);
      return {
        id: a.id,
        branchId: a.branchId,
        studentId: a.studentId,
        studentName: stu?.preferredDisplayName ?? null,
        admissionNumber: stu?.admissionNumber ?? null,
        className: enr?.className ?? null,
        sectionName: enr?.sectionName ?? null,
        academicSessionId: a.academicSessionId,
        routeId: a.routeId,
        pickupRouteStopId: a.pickupRouteStopId,
        dropRouteStopId: a.dropRouteStopId,
        serviceMode: a.serviceMode,
        status: a.status,
        effectiveFrom: a.effectiveFrom.toISOString().slice(0, 10),
        effectiveUntil: a.effectiveUntil ? a.effectiveUntil.toISOString().slice(0, 10) : null,
        earlyDepartureReleasedAt: earlyReleaseMap.get(a.studentId) ?? null,
      };
    }),
    trips: fleetData.trips.map((t) => ({
      id: t.id,
      branchId: t.branchId,
      routeId: t.routeId,
      vehicleId: t.vehicleId,
      driverEmployeeId: t.driverEmployeeId,
      attendantEmployeeId: t.attendantEmployeeId,
      tripDate: t.tripDate.toISOString().slice(0, 10),
      direction: t.direction,
      scheduledDepartAt: t.scheduledDepartAt.toISOString(),
      actualDepartAt: t.actualDepartAt ? t.actualDepartAt.toISOString() : null,
      actualArriveAt: t.actualArriveAt ? t.actualArriveAt.toISOString() : null,
      status: t.status,
      passengerEvents: fleetData.tripEvents
        .filter((e) => e.tripId === t.id)
        .map((e) => ({
          id: e.id,
          studentId: e.studentId,
          routeStopId: e.routeStopId,
          eventType: e.eventType,
          occurredAt: e.occurredAt.toISOString(),
          reason: e.reason,
        })),
    })),
    crew: fleetData.crewEmployees.map((emp) => ({
      id: emp.id,
      employeeCode: emp.employeeCode,
      displayName: emp.displayName,
      designation: emp.currentDesignation?.name ?? null,
      roleTag: roleKeyByEmpId.get(emp.id) ?? "DRIVER",
      contactPhone: emp.personalPhone ?? null,
      attendanceToday: attByEmpId.get(emp.id) ?? "NOT_MARKED",
      onApprovedLeave: leaveEmpIds.has(emp.id),
      documents: fleetData.crewDocuments
        .filter((d) => d.employeeId === emp.id)
        .map((d) => ({
          id: d.id,
          category: d.category,
          title: d.title,
          verificationStatus: d.verificationStatus,
          expiresAt: d.expiresAt ? d.expiresAt.toISOString().slice(0, 10) : null,
          isExpiringSoon: d.expiresAt !== null && d.expiresAt <= in30Days,
        })),
    })),
    expenses: fleetData.transportExpenses.map((ex) => ({
      id: ex.id,
      expenseNumber: ex.expenseNumber,
      expenseType: ex.sourceModule === "TRANSPORT_FUEL" ? "FUEL" : "MAINTENANCE",
      vehicleId: ex.sourceId?.split(":")[0] ?? null,
      description: ex.description,
      transactionDate: ex.transactionDate.toISOString().slice(0, 10),
      currency: ex.currency,
      amountMinor: Number(ex.amountMinor),
      status: ex.status,
    })),
    feeSummary: {
      allocatedStudentsWithInvoices: billedStudentIds.size,
      totalBilledMinor,
      outstandingMinor,
      currency: fleetData.currency,
    },
    complaints: [
      ...fleetData.complaints.map((c) => ({
        id: c.id,
        source: "SERVICE_REQUEST" as const,
        subject: c.subject,
        summary: c.description,
        priority: c.priority,
        status: c.status,
        createdAt: c.createdAt.toISOString(),
      })),
      ...fleetData.commThreads.map((th) => ({
        id: th.id,
        source: "INBOX" as const,
        subject: th.subject,
        summary: `${th.channel} • ${th.unreadCount} unread`,
        priority: "NORMAL",
        status: th.status,
        createdAt: th.lastMessageAt.toISOString(),
      })),
    ],
    pendingTasks: transportTasks.slice(0, 12),
    kpiOverview: fleetData.extendedExtras.kpiOverview,
    alertCategories: fleetData.extendedExtras.alertCategories,
    extendedCollections: fleetData.extendedExtras.extendedCollections,
  };
}
