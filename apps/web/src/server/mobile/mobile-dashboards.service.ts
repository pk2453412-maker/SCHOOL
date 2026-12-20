import "server-only";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { z } from "zod";
import { getVerifiedSchoolActorWithSession } from "@/server/authorization-context";
import { listEmployeeAttendanceRegister } from "@/server/attendance/attendance-employee.service";
import { getAttendanceAndLeaveReportSummary } from "@/server/attendance/leave.service";
import { getDailyTimetableSchedule } from "@/server/academics/academics-timetable.service";
import { getTeacherWorkloadSummary, listAcademicCalendar } from "@/server/academics/academics-faculty-calendar.service";
import { listSchoolAnnouncements } from "@/server/communication/inbox-announcements.service";
import { getAuthorizedDashboardPayload } from "@/server/dashboard/dashboard.service";
import { listExaminations } from "@/server/examinations/exams-setup-schedule.service";
import { getFinanceDashboardSummary, getStudentFinancialLedger } from "@/server/finance/fees.service";
import { canRenewLoan } from "@arclivo/library";
import { listVerifiedOwnStudentResults, listVerifiedGuardianStudentResults } from "@/server/examinations/marks-results.service";
import {
  getOwnStudentAttendanceWorkspace,
  getOwnStudentExaminationsWorkspace,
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
import {
  listAssignments,
  listOwnStudentAssignments,
  listOwnStudentPortalQuizzes,
  listSubmissionsForAssignment,
  listVerifiedGuardianAssignments,
} from "@/server/lms/lms-assignments-quizzes.service";
import {
  listDigitalClassrooms,
  listLessonPlans,
  listTeacherLessonPlans,
} from "@/server/lms/lms-content.service";
import { saveLmsPrivateFile } from "@/server/lms/lms-auth";
import { listOwnEmployeePayslips } from "@/server/payroll/payroll.service";
import {
  getSchoolPendingTasks,
  listSchoolNotifications,
} from "@/server/school/school-erp.service";
import { getOwnStudentTimetable } from "@/server/academics/academics-timetable.service";
import {
  getOwnEmployeeAttendance,
  getOwnEmployeeLeaveOverview,
  getOwnStudentAttendance,
  getSelfServiceHome,
  getVerifiedGuardianStudentLeaveOverview,
} from "@/server/workspace/self-service.service";
import {
  getOwnEmployeeProfile,
  getOwnStudentProfile,
} from "@/server/workspace/personal-profile.service";
import { listOwnEmployeeTasks } from "@/server/workspace/employee-self-service.service";
import { getParentTeacherMeetingOverview } from "@/server/workspace/parent-meetings.service";
import { getTeacherMeetingInbox } from "@/server/workspace/teacher-meetings.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import { MobileServiceError } from "./mobile-core.service";

export async function getMobileStudentDashboard() {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    throw new MobileServiceError("Sign in to access student dashboard.", 401, "UNAUTHENTICATED");
  }
  const schoolId = verified.actor.schoolId!;

  const [profile, timetable, attendanceWs] = await Promise.all([
    getOwnStudentExtendedProfile(),
    getOwnStudentWeeklyTimetable().catch(() => ({
      date: new Date().toISOString().slice(0, 10),
      weekday: 0,
      timezone: "UTC",
      currentTime: "08:00",
      currentMinutesOfDay: 480,
      className: null,
      sectionName: null,
      isHoliday: false,
      holidayTitle: null,
      isWeekend: false,
      slots: [],
      examSchedules: [],
      weekDays: [],
    })),
    getOwnStudentAttendanceWorkspace().catch(() => null),
  ]);
  const [assignments, results, notifications] = await Promise.all([
    listOwnStudentAssignments().catch(() => []),
    listVerifiedOwnStudentResults().catch(() => []),
    listSchoolNotifications(verified.actor, { page: 0, pageSize: 6 }).catch(() => ({ items: [], unreadCount: 0 })),
  ]);
  const [noticesAndEvents, examsWs, feesOverview] = await Promise.all([
    getOwnStudentNoticesAndEvents().catch(() => ({ notices: [], events: [] })),
    getOwnStudentExaminationsWorkspace().catch(() => ({
      academicSessionId: null,
      isArchivedSession: false,
      todayDate: new Date().toISOString().slice(0, 10),
      examinations: [],
    })),
    getOwnStudentFeesIfPermitted().catch(() => ({ allowedByPolicy: false })),
  ]);

  const studentCampusServices = await withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: verified.actor.userId, actorMembershipId: verified.actor.membershipId! },
    async (tx) => {
      const link = await tx.studentAccountLink.findFirst({
        where: { schoolId, userId: verified.actor.userId, membershipId: verified.actor.membershipId!, status: "ACTIVE" },
        select: { studentId: true },
      });
      if (!link) return { libraryLoans: [], transport: null, hostel: null };

      const [member, transportAlloc, hostelAlloc] = await Promise.all([
        tx.libraryMember
          .findFirst({
            where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
            select: {
              id: true,
              loans: {
                where: { status: "ACTIVE" },
                include: { copy: { include: { edition: { include: { title: { select: { title: true } } } } } } },
                orderBy: { dueAt: "asc" },
                take: 10,
              },
            },
          })
          .catch(() => null),
        tx.studentTransportAllocation
          .findFirst({
            where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
            orderBy: { effectiveFrom: "desc" },
            select: { id: true, routeId: true, serviceMode: true, pickupRouteStopId: true, dropRouteStopId: true },
          })
          .catch(() => null),
        tx.hostelAllocation
          .findFirst({
            where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
            orderBy: { effectiveFrom: "desc" },
            select: { id: true, hostelId: true, roomId: true, bedId: true, effectiveFrom: true },
          })
          .catch(() => null),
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

  const pendingHomework = assignments.filter((a) => {
    const subs = Array.isArray((a as { submissions?: Array<{ status: string }> }).submissions)
      ? (a as { submissions: Array<{ status: string }> }).submissions
      : [];
    return !subs.some((s) => ["SUBMITTED", "SUBMITTED_LATE", "RESUBMITTED", "UNDER_REVIEW", "REVIEWED", "GRADED"].includes(s.status));
  });

  const teachingSlots = (timetable.slots ?? []).filter((s) => !s.isBreak && s.activeOverride?.overrideType !== "CANCELLED");
  const ongoingClass = teachingSlots.find((s) => timetable.currentMinutesOfDay >= s.startMinute && timetable.currentMinutesOfDay < s.endMinute) ?? null;
  const upcomingSlot = teachingSlots.find((s) => s.startMinute > timetable.currentMinutesOfDay) ?? null;
  const nextClass = ongoingClass ?? upcomingSlot ?? null;
  const dayExamSchedules = timetable.examSchedules ?? [];

  const activeExamPeriod =
    examsWs.examinations.find((e) => e.bucket === "ACTIVE") ??
    (dayExamSchedules.length > 0 ? examsWs.examinations.find((e) => e.schedule.some((s) => s.examDate === timetable.date)) : null) ??
    null;

  let scheduleState:
    | "HOLIDAY"
    | "WEEKEND"
    | "EXAM_PERIOD"
    | "BEFORE_SCHOOL"
    | "IN_SCHOOL"
    | "AFTER_SCHOOL"
    | "NO_CLASSES" = "NO_CLASSES";

  if (timetable.isHoliday) {
    scheduleState = "HOLIDAY";
  } else if (timetable.isWeekend) {
    scheduleState = "WEEKEND";
  } else if (activeExamPeriod || dayExamSchedules.length > 0) {
    scheduleState = "EXAM_PERIOD";
  } else if (teachingSlots.length === 0) {
    scheduleState = "NO_CLASSES";
  } else {
    const firstStart = teachingSlots[0]!.startMinute;
    const lastEnd = teachingSlots[teachingSlots.length - 1]!.endMinute;
    if (timetable.currentMinutesOfDay < firstStart) {
      scheduleState = "BEFORE_SCHOOL";
    } else if (timetable.currentMinutesOfDay <= lastEnd) {
      scheduleState = "IN_SCHOOL";
    } else {
      scheduleState = "AFTER_SCHOOL";
    }
  }

  const upcomingExaminations = examsWs.examinations
    .filter((e) => e.bucket === "UPCOMING" || e.bucket === "ACTIVE")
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
      ? { id: activeExamPeriod.id, name: activeExamPeriod.name, startDate: activeExamPeriod.startDate, endDate: activeExamPeriod.endDate }
      : null,
    nextClass,
    todayClasses: timetable.slots ?? [],
    todayExamSchedules: timetable.examSchedules ?? [],
    pendingHomeworkCount: pendingHomework.length,
    pendingHomework: pendingHomework.slice(0, 6),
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
        where: { schoolId, userId: verified.actor.userId, membershipId: verified.actor.membershipId!, status: "ACTIVE" },
        select: { studentId: true },
      });
      if (!link) throw new MobileServiceError("Active student link required.", 403, "STUDENT_LINK_REQUIRED");

      const [members, catalog, policies, transportAlloc, hostelAlloc] = await Promise.all([
        tx.libraryMember
          .findMany({
            where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
            orderBy: { id: "asc" },
            include: {
              loans: {
                include: {
                  copy: { include: { edition: { include: { title: true } } } },
                  renewals: { select: { renewalNumber: true }, orderBy: { renewalNumber: "desc" }, take: 1 },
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
            lastTrackingUpdate: locationEvent?.recordedAt ? locationEvent.recordedAt.toISOString() : null,
          };
        }
      }

      let hostelDetails: {
        hostelName: string;
        roomNumber: string;
        bedCode: string;
        leaveRequests: Array<{ id: string; reason: string; status: string; departureAt: string; returnBy: string }>;
      } | null = null;
      if (hostelAlloc) {
        const [hostel, room, bed, leaves] = await Promise.all([
          tx.hostel.findFirst({ where: { id: hostelAlloc.hostelId, schoolId }, select: { name: true } }),
          tx.hostelRoom.findFirst({ where: { id: hostelAlloc.roomId, schoolId }, select: { roomNumber: true } }),
          tx.hostelBed.findFirst({ where: { id: hostelAlloc.bedId, schoolId }, select: { code: true } }),
          tx.hostelLeaveRequest.findMany({
            where: { schoolId, studentId: link.studentId, allocationId: hostelAlloc.id },
            orderBy: { createdAt: "desc" },
            take: 10,
          }),
        ]);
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
        };
      }

      const now = new Date();
      const member = members[0];
      const libraryIds = new Set(members.map((entry) => entry.libraryId));
      const memberLoans = members.flatMap((entry) => entry.loans)
        .sort((a, b) => Number(b.status === "ACTIVE") - Number(a.status === "ACTIVE") || b.issuedAt.getTime() - a.issuedAt.getTime());
      const reservations = members.flatMap((entry) => entry.reservations)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      const reservedEditions = new Set(
        reservations
          .filter((r) => ["WAITING", "READY"].includes(r.status))
          .map((r) => r.editionId),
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
            const primaryLibId = copies.find((copy) => libraryIds.has(copy.libraryId))?.libraryId ??
              copies[0]?.libraryId ?? member?.libraryId ?? null;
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
  if (!cleanId.success) throw new MobileServiceError("Invalid assignment ID.", 400, "INVALID_INPUT");

  const allowedMimeTypes = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
  ]);
  if (!allowedMimeTypes.has(fileMeta.mimeType)) {
    throw new MobileServiceError(
      "Only JPEG, PNG, WebP images and PDF documents are permitted for homework uploads.",
      400,
      "UNSUPPORTED_MIME_TYPE",
    );
  }
  if (fileMeta.data.length === 0 || fileMeta.data.length > 20 * 1024 * 1024) {
    throw new MobileServiceError("Attachment must be between 1 byte and 20 MB.", 400, "INVALID_FILE_SIZE");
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
        throw new MobileServiceError("Active student link is required.", 403, "STUDENT_LINK_REQUIRED");
      }

      const assignment = await tx.assignment.findFirst({
        where: { id: cleanId.data, schoolId: verified.actor.schoolId!, status: "PUBLISHED" },
        select: { id: true, branchId: true, academicSessionId: true },
      });
      if (!assignment) {
        throw new MobileServiceError("Assignment not found or unavailable.", 404, "ASSIGNMENT_NOT_FOUND");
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
        throw new MobileServiceError("Active enrollment required for upload.", 403, "ENROLLMENT_REQUIRED");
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
    return {
      children: [],
      selectedChild: null,
      homeworkCount: 0,
      feeSummary: null,
      resultsCount: 0,
      meetings: null,
      announcements: [],
      transportHostel: null,
    };
  }

  const foundChild = selectedStudentId
    ? children.find((c) => c.id === selectedStudentId) ?? null
    : children[0]!;
  if (!foundChild) {
    throw new MobileServiceError(
      "Selected child is not linked through a verified guardian relationship.",
      403,
      "GUARDIAN_RELATIONSHIP_NOT_FOUND",
    );
  }
  const activeChild = foundChild;

  const [homework, results, feeLedger, meetings, announcements, attendanceDetail, timetableToday, examOverview] = await Promise.all([
    activeChild.can_access_academics
      ? listVerifiedGuardianAssignments(activeChild.id).catch(() => [])
      : Promise.resolve([]),
    activeChild.can_access_academics
      ? listVerifiedGuardianStudentResults(activeChild.id).catch(() => [])
      : Promise.resolve([]),
    activeChild.can_access_fees
      ? getStudentFinancialLedger(activeChild.id).catch(() => null)
      : Promise.resolve(null),
    getParentTeacherMeetingOverview().catch(() => null),
    listSchoolAnnouncements().catch(() => []),
    activeChild.can_access_attendance
      ? getVerifiedGuardianAttendanceDetail(activeChild.id).catch(() => null)
      : Promise.resolve(null),
    activeChild.can_access_academics
      ? getVerifiedGuardianChildTimetable(activeChild.id).catch(() => null)
      : Promise.resolve(null),
    activeChild.can_access_academics
      ? getVerifiedGuardianExaminationsOverview(activeChild.id).catch(() => null)
      : Promise.resolve(null),
  ]);

  const transportHostel = await withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: verified.actor.userId, actorMembershipId: verified.actor.membershipId! },
    async (tx) => {
      const [alloc, hostelAlloc, upcomingEvents, recentFeedback, notices] = await Promise.all([
        tx.studentTransportAllocation.findFirst({
          where: { schoolId, studentId: activeChild.id, status: "ACTIVE" },
          orderBy: { effectiveFrom: "desc" },
        }).catch(() => null),
        tx.hostelAllocation.findFirst({
          where: { schoolId, studentId: activeChild.id, status: "ACTIVE" },
          orderBy: { effectiveFrom: "desc" },
        }).catch(() => null),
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
        }).catch(() => []),
        tx.assignmentFeedback.findMany({
          where: {
            schoolId,
            isPublished: true,
            submission: { studentId: activeChild.id },
          },
          include: {
            submission: {
              select: {
                assignment: { select: { id: true, title: true, subject: { select: { name: true } } } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 4,
        }).catch(() => []),
        tx.schoolNotice.findMany({
          where: {
            schoolId,
            status: "APPROVED",
            isVisible: true,
            archivedAt: null,
          },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: { id: true, title: true, summary: true, category: true, priority: true, createdAt: true },
        }).catch(() => []),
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
          tx.transportRoute.findFirst({ where: { id: alloc.routeId, schoolId }, select: { name: true } }),
          tx.transportTrip.findFirst({
            where: { schoolId, routeId: alloc.routeId },
            orderBy: [{ tripDate: "desc" }, { scheduledDepartAt: "desc" }],
            select: { id: true, vehicleId: true, status: true },
          }),
          tx.transportTripEvent.findFirst({
            where: { schoolId, studentId: activeChild.id },
            orderBy: { occurredAt: "desc" },
            select: { eventType: true, occurredAt: true },
          }),
        ]);
        const loc = latestTrip?.vehicleId
          ? await tx.vehicleLocationEvent.findFirst({
              where: { schoolId, vehicleId: latestTrip.vehicleId, expiresAt: { gt: new Date() } },
              orderBy: { recordedAt: "desc" },
            }).catch(() => null)
          : null;

        transport = {
          routeName: route?.name ?? "Assigned route",
          serviceMode: alloc.serviceMode,
          latestTripStatus: latestTrip?.status ?? null,
          latestTripEvent: latestEvent ? `${latestEvent.eventType} (${latestEvent.occurredAt.toISOString()})` : null,
          liveLocation: loc
            ? {
                available: true,
                recordedAt: loc.recordedAt.toISOString(),
                freshnessSeconds: Math.max(0, Math.floor((Date.now() - loc.recordedAt.getTime()) / 1000)),
              }
            : {
                available: false,
                reason: "Live GPS tracking requires an active approved vehicle tracking integration.",
              },
        };
      }

      let hostel: { hostelName: string; roomNumber: string; bedCode: string } | null = null;
      if (hostelAlloc) {
        const [h, r, b] = await Promise.all([
          tx.hostel.findFirst({ where: { id: hostelAlloc.hostelId, schoolId }, select: { name: true } }),
          tx.hostelRoom.findFirst({ where: { id: hostelAlloc.roomId, schoolId }, select: { roomNumber: true } }),
          tx.hostelBed.findFirst({ where: { id: hostelAlloc.bedId, schoolId }, select: { code: true } }),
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
  );

  const upcomingExam =
    (examOverview?.examinations ?? []).find((ex) =>
      ex.status === "SCHEDULE_PUBLISHED" || ex.status === "IN_PROGRESS",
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
    todayTimetable: (timetableToday?.slots ?? []).filter((s) => !s.isBreak).slice(0, 6),
    upcomingExam,
    homeworkCount: homework.length,
    homework: homework.slice(0, 5),
    resultsCount: results.length,
    latestResults: results.slice(0, 3),
    feeSummary: feeLedger,
    meetings,
    announcements: Array.isArray(announcements) ? announcements.slice(0, 5) : [],
    notices: transportHostel.notices,
    upcomingEvents: transportHostel.upcomingEvents,
    recentFeedback: transportHostel.recentFeedback,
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

  const [classrooms, assignments, submissions, lessonPlans, meetings, announcements, marksExams] =
    await Promise.all([
      listDigitalClassrooms().catch(() => []),
      listAssignments().catch(() => []),
      listSubmissionsForAssignment().catch(() => []),
      listTeacherLessonPlans().catch(() => []),
      getTeacherMeetingInbox().catch(() => ({ bookings: [] })),
      listSchoolAnnouncements().catch(() => []),
      getPrismaClient().$transaction(() => Promise.resolve([])).catch(() => []),
    ]);
  void marksExams;

  const teacherData = await withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: verified.actor.userId, actorMembershipId: verified.actor.membershipId! },
    async (tx) => {
      const [empLink, school] = await Promise.all([
        tx.employeeAccountLink.findFirst({
          where: {
            schoolId,
            userId: verified.actor.userId,
            membershipId: verified.actor.membershipId!,
            status: "ACTIVE",
          },
          select: { employeeId: true },
        }),
        tx.school.findFirstOrThrow({
          where: { id: schoolId },
          select: { defaultTimezone: true },
        }),
      ]);
      if (!empLink) {
        return {
          teachingAssignments: [],
          todayPeriods: [],
          nextPeriod: null,
          pendingAttendanceDrafts: 0,
          pendingMarksCount: 0,
          upcomingExams: [],
          isClassTeacher: false,
          todayDate: getLocalClockInTimezone(school.defaultTimezone).dateIso,
        };
      }

      const clock = getLocalClockInTimezone(school.defaultTimezone);
      const todayDt = new Date(`${clock.dateIso}T00:00:00.000Z`);

      const [
        teachingAssignments,
        classTeacherAssigns,
        directSections,
        publishedTimetables,
        substitutePeriods,
        todayHolidays,
      ] = await Promise.all([
        tx.teacherAcademicAssignment.findMany({
          where: {
            schoolId,
            employeeId: empLink.employeeId,
            status: "ACTIVE",
            ...(workspace.context.academicSessionId
              ? { academicSessionId: workspace.context.academicSessionId }
              : {}),
          },
          include: {
            academicClass: { select: { id: true, name: true } },
            section: { select: { id: true, name: true } },
            subject: { select: { id: true, name: true, code: true } },
          },
          take: 60,
        }),
        tx.classTeacherAssignment.findMany({
          where: {
            schoolId,
            employeeId: empLink.employeeId,
            isActive: true,
            ...(workspace.context.academicSessionId
              ? { academicSessionId: workspace.context.academicSessionId }
              : {}),
          },
          include: {
            section: { include: { academicClass: { select: { id: true, name: true } } } },
          },
          take: 25,
        }),
        tx.classSection.findMany({
          where: {
            schoolId,
            status: "ACTIVE",
            ...(workspace.context.academicSessionId
              ? { academicSessionId: workspace.context.academicSessionId }
              : {}),
            OR: [
              { classTeacherEmployeeId: empLink.employeeId },
              { assistantClassTeacherEmployeeId: empLink.employeeId },
            ],
          },
          include: { academicClass: { select: { id: true, name: true } } },
          take: 25,
        }),
        tx.timetable.findMany({
          where: {
            schoolId,
            lifecycleStatus: "PUBLISHED",
            publishedVersionId: { not: null },
            archivedAt: null,
            ...(workspace.context.academicSessionId
              ? { academicSessionId: workspace.context.academicSessionId }
              : {}),
          },
          select: { publishedVersionId: true },
        }),
        tx.substituteTeacherAssignment.findMany({
          where: {
            schoolId,
            substituteTeacherEmployeeId: empLink.employeeId,
            substituteDate: todayDt,
            status: { in: ["ASSIGNED", "CONFIRMED"] },
          },
          include: {
            subject: { select: { name: true } },
            baseEntry: {
              include: {
                academicClass: { select: { name: true } },
                section: { select: { name: true } },
                classroom: { select: { code: true } },
              },
            },
          },
        }),
        tx.academicHoliday.findFirst({
          where: {
            schoolId,
            isWorkingOverride: false,
            startDate: { lte: todayDt },
            endDate: { gte: todayDt },
          },
          select: { title: true },
        }),
      ]);

      const versionIds = publishedTimetables
        .map((t) => t.publishedVersionId)
        .filter((id): id is string => Boolean(id));

      const [regularPeriods, todayOverrides] =
        !todayHolidays && versionIds.length > 0
          ? await Promise.all([
              tx.timetableEntry.findMany({
                where: {
                  schoolId,
                  versionId: { in: versionIds },
                  weekday: clock.weekday,
                  OR: [
                    { primaryTeacherEmployeeId: empLink.employeeId },
                    { coTeacherEmployeeIds: { array_contains: empLink.employeeId } },
                  ],
                },
                include: {
                  subject: { select: { name: true } },
                  academicClass: { select: { name: true } },
                  section: { select: { name: true } },
                  classroom: { select: { code: true } },
                },
                orderBy: { startMinute: "asc" },
                take: 15,
              }),
              tx.timetableOverride.findMany({
                where: {
                  schoolId,
                  versionId: { in: versionIds },
                  overrideDate: todayDt,
                  status: "ACTIVE",
                },
                include: { newClassroom: { select: { code: true } } },
              }),
            ])
          : [[], []];

      const scopedClassPairs = [
        ...teachingAssignments.map((a) => ({
          academicClassId: a.academicClassId,
          sectionId: a.sectionId,
        })),
        ...classTeacherAssigns.map((c) => ({
          academicClassId: c.section.academicClassId,
          sectionId: c.sectionId,
        })),
        ...directSections.map((s) => ({
          academicClassId: s.academicClassId,
          sectionId: s.id,
        })),
      ];

      const classIds = [...new Set(scopedClassPairs.map((c) => c.academicClassId))];
      const subjectIds = [...new Set(teachingAssignments.map((a) => a.subjectId))];

      const [pendingDrafts, pendingMarksCount, upcomingExams] = await Promise.all([
        scopedClassPairs.length > 0
          ? tx.studentAttendanceSession.count({
              where: {
                schoolId,
                submissionState: "DRAFT",
                OR: scopedClassPairs.map((p) => ({
                  academicClassId: p.academicClassId,
                  ...(p.sectionId ? { sectionId: p.sectionId } : {}),
                })),
              },
            })
          : Promise.resolve(0),
        teachingAssignments.length > 0
          ? tx.marksSubmission.count({
              where: {
                schoolId,
                status: { in: ["DRAFT", "CHANGES_REQUESTED", "REOPENED"] },
                OR: teachingAssignments.map((t) => ({
                  academicClassId: t.academicClassId,
                  subjectId: t.subjectId,
                })),
              },
            })
          : Promise.resolve(0),
        classIds.length > 0
          ? tx.examination.findMany({
              where: {
                schoolId,
                archivedAt: null,
                status: { in: ["SCHEDULE_PUBLISHED", "IN_PROGRESS", "MARKS_ENTRY"] },
                endDate: { gte: todayDt },
                examClasses: { some: { academicClassId: { in: classIds } } },
              },
              select: { id: true, name: true, status: true, startDate: true, endDate: true },
              orderBy: { startDate: "asc" },
              take: 5,
            })
          : Promise.resolve([]),
      ]);
      void subjectIds;

      const todayPeriods = [
        ...regularPeriods
          .filter((p) => {
            const ov = todayOverrides.find((o) => o.baseEntryId === p.id);
            return ov?.overrideType !== "CANCELLED";
          })
          .map((p) => {
            const ov = todayOverrides.find((o) => o.baseEntryId === p.id);
            return {
              id: p.id,
              startTime: ov?.newStartTime ?? p.startTime,
              endTime: ov?.newEndTime ?? p.endTime,
              startMinute: ov?.newStartMinute ?? p.startMinute,
              endMinute: ov?.newEndMinute ?? p.endMinute,
              subjectName: p.subject.name,
              className: p.academicClass.name,
              sectionName: p.section?.name ?? null,
              roomCode: ov?.newClassroom?.code ?? p.classroom?.code ?? null,
              isSubstitute: false,
            };
          }),
        ...substitutePeriods.map((s) => ({
          id: `sub:${s.id}`,
          startTime: s.startTime,
          endTime: s.endTime,
          startMinute: s.startMinute,
          endMinute: s.endMinute,
          subjectName: s.subject.name,
          className: s.baseEntry.academicClass.name,
          sectionName: s.baseEntry.section?.name ?? null,
          roomCode: s.baseEntry.classroom?.code ?? null,
          isSubstitute: true,
        })),
      ].sort((a, b) => a.startMinute - b.startMinute);

      const nextPeriod =
        todayPeriods.find((p) => p.endMinute > clock.minutesOfDay) ?? todayPeriods[0] ?? null;

      return {
        teachingAssignments: [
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
        ],
        todayPeriods,
        nextPeriod,
        pendingAttendanceDrafts: pendingDrafts,
        pendingMarksCount,
        upcomingExams: upcomingExams.map((ex) => ({
          id: ex.id,
          name: ex.name,
          status: ex.status,
          startDate: ex.startDate.toISOString().slice(0, 10),
        })),
        isClassTeacher: classTeacherAssigns.length > 0 || directSections.length > 0,
        todayDate: clock.dateIso,
      };
    },
  );

  const pendingReviews = submissions.filter((s) =>
    ["SUBMITTED", "SUBMITTED_LATE", "RESUBMITTED"].includes(s.status),
  ).length;
  const bookingRows = Array.isArray((meetings as { bookings?: Array<{ status?: string }> }).bookings)
    ? (meetings as { bookings: Array<{ status?: string }> }).bookings
    : [];
  const pendingMeetingsCount = bookingRows.filter((b) => b.status === "PENDING").length;

  return {
    todayDate: teacherData.todayDate,
    isClassTeacher: teacherData.isClassTeacher,
    nextPeriod: teacherData.nextPeriod,
    todayPeriods: teacherData.todayPeriods,
    assignedClasses: teacherData.teachingAssignments,
    digitalClassroomsCount: classrooms.length,
    pendingAttendanceDrafts: teacherData.pendingAttendanceDrafts,
    pendingHomeworkReviews: pendingReviews,
    pendingMarksCount: teacherData.pendingMarksCount,
    upcomingExams: teacherData.upcomingExams,
    assignmentsCount: assignments.length,
    lessonPlansCount: lessonPlans.length,
    meetingRequestsCount: pendingMeetingsCount,
    announcements: Array.isArray(announcements) ? announcements.slice(0, 5) : [],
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
        where: { schoolId, userId: verified.actor.userId, membershipId: verified.actor.membershipId!, status: "ACTIVE" },
        select: { employeeId: true },
      });
      if (!link) return [];
      const currentYear = new Date().getUTCFullYear();
      const rows = await tx.leaveBalance.findMany({
        where: { schoolId, employeeId: link.employeeId, yearCycle: currentYear },
        include: { leaveType: { select: { name: true, code: true } } },
        take: 20,
      }).catch(() => []);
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
    pendingTasksCount: tasks.tasks.filter((t) => t.status === "OPEN" || t.status === "IN_PROGRESS").length,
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
  if (
    !perms.has("school.dashboard.view") &&
    !perms.has("school.mobile.view") &&
    !perms.has("school.tasks.view")
  ) {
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
                ? workspace.context.branchId ?? undefined
                : undefined,
          }).catch(() => null)
        : Promise.resolve(null),
      canViewFinance
        ? getFinanceDashboardSummary({
            branchId:
              workspace.context.branchScopeMode === "SINGLE_BRANCH"
                ? workspace.context.branchId ?? undefined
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
    webPortalOrigin: (process.env.APP_URL ?? "https://portal.school.arclivolabs.com").replace(/\/$/, ""),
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
  if (
    !perms.has("school.dashboard.view") &&
    !perms.has("school.mobile.view") &&
    !perms.has("academics.view")
  ) {
    throw new MobileServiceError("Principal workspace access denied.", 403, "FORBIDDEN");
  }
  const branchId =
    workspace.context.branchScopeMode === "SINGLE_BRANCH" ? workspace.context.branchId : undefined;
  const todayIso = new Date().toISOString().slice(0, 10);

  const [
    dashboard,
    attendanceSummary,
    employeeRegister,
    dailyTimetable,
    exams,
    pendingTasks,
    lessonPlans,
    assignments,
    workloads,
    calendarItems,
    announcements,
  ] = await Promise.all([
    getAuthorizedDashboardPayload({ actor: verified.actor, presetOverride: "PRINCIPAL" }).catch(() => null),
    perms.has("attendance.view") || perms.has("attendance.reports")
      ? getAttendanceAndLeaveReportSummary({ branchId: branchId ?? undefined, targetDate: todayIso }).catch(() => null)
      : Promise.resolve(null),
    perms.has("attendance.view")
      ? listEmployeeAttendanceRegister({ branchId: branchId ?? undefined, attendanceDate: todayIso }).catch(() => null)
      : Promise.resolve(null),
    perms.has("timetable.view")
      ? getDailyTimetableSchedule({ dateIso: todayIso, branchId: branchId ?? undefined }).catch(() => null)
      : Promise.resolve(null),
    perms.has("examinations.view") || perms.has("school.exams.view")
      ? listExaminations({
          branchId: branchId ?? undefined,
          academicSessionId: workspace.context.academicSessionId ?? undefined,
        }).catch(() => [])
      : Promise.resolve([]),
    getSchoolPendingTasks({ actor: verified.actor, workspace }).catch(() => ({ items: [] })),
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

  const registerRows =
    employeeRegister && typeof employeeRegister === "object" && "rows" in employeeRegister && Array.isArray((employeeRegister as { rows?: unknown[] }).rows)
      ? ((employeeRegister as { rows: Array<Record<string, unknown>> }).rows)
      : [];
  const absentTeachers = registerRows.filter(
    (r) => r.isTeacher !== false && (r.status === "ABSENT" || r.status === "ON_LEAVE" || r.status === "LEAVE"),
  );
  const absentTeacherNames = new Set(
    absentTeachers.map((t) => String(t.displayName ?? t.employeeName ?? "")).filter(Boolean),
  );
  const scheduledSlots = dailyTimetable?.slots ?? [];
  const uncoveredSlotsCount = scheduledSlots.filter(
    (slot) => absentTeacherNames.has(slot.teacher_name) && !slot.activeOverride,
  ).length;

  const examList = Array.isArray(exams) ? exams : [];
  const upcomingExams = examList
    .filter((e) => e.status !== "ARCHIVED" && e.status !== "CANCELLED")
    .slice(0, 6);

  const planRows = Array.isArray(lessonPlans) ? lessonPlans : [];
  const pendingLessonPlansCount = planRows.filter(
    (p: { status?: string }) => p.status === "SUBMITTED" || p.status === "IN_REVIEW" || p.status === "PENDING",
  ).length;

  const academicTasks = pendingTasks.items.filter(
    (t) => t.category !== "SUBSCRIPTION_RENEWAL",
  );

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
    pendingApprovalsCount: academicTasks.length,
    pendingApprovals: academicTasks.slice(0, 20),
    announcements: Array.isArray(announcements) ? announcements.slice(0, 5) : [],
  };
}
