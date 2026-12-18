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
import { listVerifiedOwnStudentResults, listVerifiedGuardianStudentResults } from "@/server/examinations/marks-results.service";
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

  const [profile, timetable, attendance, assignments, results, notifications, announcements] =
    await Promise.all([
      getOwnStudentProfile(),
      getOwnStudentTimetable().catch(() => ({ date: new Date().toISOString().slice(0, 10), weekday: 0, className: null, sectionName: null, slots: [] })),
      getOwnStudentAttendance().catch(() => null),
      listOwnStudentAssignments().catch(() => []),
      listVerifiedOwnStudentResults().catch(() => []),
      listSchoolNotifications(verified.actor, { page: 0, pageSize: 5 }).catch(() => ({ items: [], unreadCount: 0 })),
      listSchoolAnnouncements().catch(() => []),
    ]);

  const studentCampusServices = await withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: verified.actor.userId, actorMembershipId: verified.actor.membershipId! },
    async (tx) => {
      const link = await tx.studentAccountLink.findFirst({
        where: { schoolId, userId: verified.actor.userId, membershipId: verified.actor.membershipId!, status: "ACTIVE" },
        select: { studentId: true },
      });
      if (!link) return { libraryLoans: [], transport: null, hostel: null, upcomingExams: [] };

      const [member, transportAlloc, hostelAlloc, examCandidates] = await Promise.all([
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
        tx.examinationCandidate
          .findMany({
            where: { schoolId, studentId: link.studentId },
            include: {
              examination: { select: { id: true, name: true, startDate: true, endDate: true, status: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 5,
          })
          .catch(() => []),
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
        upcomingExams: examCandidates
          .filter((c) => c.examination && ["SCHEDULED", "ACTIVE"].includes(c.examination.status))
          .map((c) => ({
            id: c.examination.id,
            title: c.examination.name,
            startDate: c.examination.startDate.toISOString().slice(0, 10),
            endDate: c.examination.endDate.toISOString().slice(0, 10),
          })),
      };
    },
  );

  const pendingHomework = assignments.filter((a) => {
    const subs = Array.isArray((a as { submissions?: Array<{ status: string }> }).submissions)
      ? (a as { submissions: Array<{ status: string }> }).submissions
      : [];
    return !subs.some((s) => s.status === "SUBMITTED" || s.status === "GRADED");
  });

  const presentCount = attendance?.counts?.PRESENT ?? 0;
  const recordedDays = attendance?.recordedDays ?? 0;
  const attendancePercent = recordedDays > 0 ? Math.round((presentCount / recordedDays) * 100) : null;

  return {
    profile,
    todayClasses: timetable.slots ?? [],
    pendingHomeworkCount: pendingHomework.length,
    pendingHomework: pendingHomework.slice(0, 5),
    upcomingExaminations: studentCampusServices.upcomingExams,
    attendanceSummary: {
      recordedDays,
      presentDays: presentCount,
      absentDays: attendance?.counts?.ABSENT ?? 0,
      unmarkedDays: attendance?.unmarkedDays ?? 0,
      percentage: attendancePercent,
    },
    publishedResultsCount: results.length,
    latestResults: results.slice(0, 3),
    announcements: Array.isArray(announcements) ? announcements.slice(0, 5) : [],
    notifications: notifications.items ?? [],
    unreadNotificationCount: notifications.unreadCount ?? 0,
    libraryReminders: studentCampusServices.libraryLoans,
    hasTransport: Boolean(studentCampusServices.transport),
    hasHostel: Boolean(studentCampusServices.hostel),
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

      const [member, catalog, transportAlloc, hostelAlloc] = await Promise.all([
        tx.libraryMember.findFirst({
          where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
          include: {
            loans: {
              include: { copy: { include: { edition: { include: { title: true } } } } },
              orderBy: { issuedAt: "desc" },
              take: 20,
            },
            reservations: {
              include: { edition: { include: { title: true } } },
              orderBy: { createdAt: "desc" },
              take: 15,
            },
          },
        }).catch(() => null),
        tx.libraryBookTitle.findMany({
          where: { schoolId },
          include: { editions: { select: { id: true, isbn13: true, publicationYear: true }, take: 3 } },
          orderBy: { title: "asc" },
          take: 30,
        }).catch(() => []),
        tx.studentTransportAllocation.findFirst({
          where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
          orderBy: { effectiveFrom: "desc" },
        }).catch(() => null),
        tx.hostelAllocation.findFirst({
          where: { schoolId, studentId: link.studentId, status: "ACTIVE" },
          orderBy: { effectiveFrom: "desc" },
        }).catch(() => null),
      ]);

      let transportDetails: {
        routeName: string;
        routeCode: string;
        serviceMode: string;
        pickupTime: string | null;
        dropTime: string | null;
        recentTrips: Array<{ id: string; tripDate: string; direction: string; status: string }>;
      } | null = null;
      if (transportAlloc) {
        const [route, routeStops, trips] = await Promise.all([
          tx.transportRoute.findFirst({ where: { id: transportAlloc.routeId, schoolId }, select: { name: true, code: true } }),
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
            select: { id: true, tripDate: true, direction: true, status: true },
          }),
        ]);
        if (route) {
          const pickup = routeStops.find((s) => s.id === transportAlloc.pickupRouteStopId);
          const drop = routeStops.find((s) => s.id === transportAlloc.dropRouteStopId);
          transportDetails = {
            routeName: route.name,
            routeCode: route.code,
            serviceMode: transportAlloc.serviceMode,
            pickupTime: pickup?.pickupTime ?? null,
            dropTime: drop?.dropTime ?? null,
            recentTrips: trips.map((t) => ({
              id: t.id,
              tripDate: t.tripDate.toISOString().slice(0, 10),
              direction: t.direction,
              status: t.status,
            })),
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

      return {
        library: {
          memberId: member?.id ?? null,
          loans: (member?.loans ?? []).map((l) => ({
            id: l.id,
            title: l.copy.edition.title.title,
            barcode: l.copy.barcode,
            dueAt: l.dueAt.toISOString().slice(0, 10),
            status: l.status,
          })),
          reservations: (member?.reservations ?? []).map((r) => ({
            id: r.id,
            title: r.edition.title.title,
            status: r.status,
          })),
          catalog: catalog.map((c) => ({
            id: c.id,
            title: c.title,
            editionCount: c.editions.length,
          })),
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

  const [homework, results, feeLedger, meetings, announcements] = await Promise.all([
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
  ]);

  const transportHostel = await withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: verified.actor.userId, actorMembershipId: verified.actor.membershipId! },
    async (tx) => {
      const [alloc, hostelAlloc] = await Promise.all([
        tx.studentTransportAllocation.findFirst({
          where: { schoolId, studentId: activeChild.id, status: "ACTIVE" },
          orderBy: { effectiveFrom: "desc" },
        }).catch(() => null),
        tx.hostelAllocation.findFirst({
          where: { schoolId, studentId: activeChild.id, status: "ACTIVE" },
          orderBy: { effectiveFrom: "desc" },
        }).catch(() => null),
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

      return { transport, hostel };
    },
  );

  return {
    children,
    selectedChild: activeChild,
    homeworkCount: homework.length,
    homework: homework.slice(0, 5),
    resultsCount: results.length,
    latestResults: results.slice(0, 3),
    feeSummary: feeLedger,
    meetings,
    announcements: Array.isArray(announcements) ? announcements.slice(0, 5) : [],
    transportHostel,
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

  const [classrooms, assignments, submissions, lessonPlans, meetings] = await Promise.all([
    listDigitalClassrooms().catch(() => []),
    listAssignments().catch(() => []),
    listSubmissionsForAssignment().catch(() => []),
    listTeacherLessonPlans().catch(() => []),
    getTeacherMeetingInbox().catch(() => ({ bookings: [] })),
  ]);

  const teacherData = await withTenantTransaction(
    getPrismaClient(),
    { schoolId, actorId: verified.actor.userId, actorMembershipId: verified.actor.membershipId! },
    async (tx) => {
      const empLink = await tx.employeeAccountLink.findFirst({
        where: { schoolId, userId: verified.actor.userId, membershipId: verified.actor.membershipId!, status: "ACTIVE" },
        select: { employeeId: true },
      });
      if (!empLink) return { teachingAssignments: [], todayPeriods: [], pendingAttendanceDrafts: 0 };

      const todayWeekday = new Date().getUTCDay();
      const [teachingAssignments, todayPeriods, pendingDrafts] = await Promise.all([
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
          take: 40,
        }),
        tx.timetableEntry.findMany({
          where: {
            schoolId,
            primaryTeacherEmployeeId: empLink.employeeId,
            weekday: todayWeekday,
            ...(workspace.context.academicSessionId
              ? { academicSessionId: workspace.context.academicSessionId }
              : {}),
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
        tx.studentAttendanceSession.count({
          where: { schoolId, submissionState: "DRAFT" },
        }).catch(() => 0),
      ]);

      return {
        teachingAssignments: teachingAssignments.map((a) => ({
          id: a.id,
          branchId: a.branchId,
          academicClassId: a.academicClassId,
          className: a.academicClass.name,
          sectionId: a.sectionId,
          sectionName: a.section?.name ?? null,
          subjectId: a.subjectId,
          subjectName: a.subject.name,
        })),
        todayPeriods: todayPeriods.map((p) => ({
          id: p.id,
          startTime: p.startTime,
          endTime: p.endTime,
          subjectName: p.subject.name,
          className: p.academicClass.name,
          sectionName: p.section?.name ?? null,
          roomCode: p.classroom?.code ?? null,
        })),
        pendingAttendanceDrafts: pendingDrafts,
      };
    },
  );

  const pendingReviews = submissions.filter((s) => s.status === "SUBMITTED").length;

  return {
    todayPeriods: teacherData.todayPeriods,
    assignedClasses: teacherData.teachingAssignments,
    digitalClassroomsCount: classrooms.length,
    pendingAttendanceDrafts: teacherData.pendingAttendanceDrafts,
    pendingHomeworkReviews: pendingReviews,
    assignmentsCount: assignments.length,
    lessonPlansCount: lessonPlans.length,
    meetingRequestsCount: Array.isArray((meetings as { bookings?: unknown[] }).bookings)
      ? (meetings as { bookings: unknown[] }).bookings.length
      : 0,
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
