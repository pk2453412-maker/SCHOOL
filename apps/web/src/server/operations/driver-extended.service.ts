import "server-only";
import { writeSchoolFiles } from "@/server/school/storage-quota";
import { createHash, randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import { nextTenantNumber } from "@arclivo/database/numbering";
import {
  driverCommunicationSchema,
  driverDelayReportSchema,
  driverDutyChangeRequestSchema,
  driverLocationPrefix,
  driverOdometerLogSchema,
  sanitizeLockScreenNotification,
  shouldSuppressDuplicateDelayAlert,
  validateOdometerSequence,
} from "@arclivo/operations/transport";
import {
  assertUploadSize,
  createTransportPrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  inspectUploadedFileSignature,
  resolveTransportPrivateStoragePath,
  sanitizeFilename,
} from "@arclivo/storage";
import { z } from "zod";
import { recordEmployeePunch } from "@/server/attendance/attendance-employee.service";
import { submitOwnEmployeeLeaveApplication } from "@/server/attendance/leave.service";
import { getOwnEmployeeAttendance, getOwnEmployeeLeaveOverview } from "@/server/workspace/self-service.service";
import {
  lockOperationsIdempotencyKey,
  OperationsServiceError,
  type OperationsTransactionScope,
} from "./operations-auth";
import {
  assertDriverTripBranchAccess,
  runDriverOperationsTransaction,
} from "./driver-auth.helper";
import { lockDriverTrip } from "./driver-workflow.service";

const DRIVER_UPLOAD_BUCKETS = [
  "checklists",
  "fuel-receipts",
  "incidents",
  "driver-documents",
  "handover",
] as const;

async function getActiveEmployeeLinks(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
) {
  return tx.employeeAccountLink.findMany({
    where: {
      schoolId: scope.schoolId,
      userId: scope.actor.userId,
      status: "ACTIVE",
      employee: { status: "ACTIVE", archivedAt: null },
    },
    select: { employeeId: true },
  });
}

async function assertTripDriverOrConductor(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  trip: { driverEmployeeId: string | null; attendantEmployeeId: string | null },
) {
  const links = await getActiveEmployeeLinks(tx, scope);
  const employeeIds = new Set(links.map((row) => row.employeeId));
  const assigned =
    (trip.driverEmployeeId && employeeIds.has(trip.driverEmployeeId)) ||
    (trip.attendantEmployeeId && employeeIds.has(trip.attendantEmployeeId));
  if (!assigned) {
    throw new OperationsServiceError(
      "Only the assigned driver or conductor may access this trip.",
      403,
      "TRIP_ASSIGNMENT_FORBIDDEN",
    );
  }
  return Array.from(employeeIds);
}

/**
 * Enriches the assigned driver/conductor transport workspace without altering any
 * existing response keys or weakening student/guardian privacy isolation.
 */
export async function enrichDriverWorkspaceData(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  base: {
    employeeIds: string[];
    tripIds: string[];
    routeIds: string[];
    vehicleIds: string[];
    studentIds: string[];
    trips: Array<{
      id: string;
      tripNumber: string | null;
      tripCategory: string;
      direction: string;
      status: string;
      tripDate: Date;
      scheduledDepartAt: Date;
      expectedCompleteAt: Date | null;
      actualDepartAt: Date | null;
      actualArriveAt: Date | null;
      delayMinutes: number;
      delayReason: string | null;
      instructions: string | null;
      driverEmployeeId: string | null;
      attendantEmployeeId: string | null;
      vehicleId: string;
      routeId: string;
    }>;
    documents: Array<{
      id: string;
      vehicleId: string;
      documentType: string;
      expiresAt: Date | null;
      verificationStatus: string;
    }>;
  },
) {
  const { employeeIds, tripIds, vehicleIds, studentIds, trips } = base;
  const primaryEmployeeId = employeeIds[0] ?? null;
  const attendantIds = Array.from(
    new Set(trips.map((t) => t.attendantEmployeeId).filter((v): v is string => Boolean(v))),
  );
  const todayUtc = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

  const [
    driverEmp,
    verification,
    conductors,
    todayAttendanceRow,
    recentAttendanceRows,
    leaveBalances,
    leaveApplications,
    preTripChecklists,
    stopProgress,
    maintenanceRecords,
    fuelLogs,
    expenseEntries,
    incidents,
    emergencies,
    earlyReleases,
    notifications,
    studentRecords,
    enrollments,
    school,
    branch,
    session,
    managerAssignments,
    latestLocation,
    historyDetailedTrips,
    historyRecords,
  ] = await Promise.all([
    primaryEmployeeId
      ? tx.employee.findFirst({
          where: { schoolId: scope.schoolId, id: primaryEmployeeId, status: "ACTIVE", archivedAt: null },
          select: {
            id: true,
            employeeCode: true,
            displayName: true,
            photoAssetId: true,
            currentBranchId: true,
            officialEmail: true,
            personalPhone: true,
            joiningDate: true,
            employmentType: true,
          },
        })
      : null,
    employeeIds.length
      ? tx.transportEmployeeVerification.findFirst({
          where: { schoolId: scope.schoolId, employeeId: { in: employeeIds } },
          select: {
            id: true,
            staffRole: true,
            licenceNumber: true,
            licenceCategory: true,
            licenceExpiresAt: true,
            identityVerificationStatus: true,
            schoolVerificationStatus: true,
            medicalFitnessStatus: true,
            medicalExpiresAt: true,
            trainingCompleted: true,
            trainingCompletedAt: true,
            dutyScheduleLabel: true,
            documentFileAssetId: true,
          },
        })
      : null,
    attendantIds.length
      ? tx.employee.findMany({
          where: { schoolId: scope.schoolId, id: { in: attendantIds } },
          select: { id: true, employeeCode: true, displayName: true, officialEmail: true },
        })
      : [],
    primaryEmployeeId
      ? tx.employeeDailyAttendance.findFirst({
          where: { schoolId: scope.schoolId, employeeId: primaryEmployeeId, attendanceDate: todayUtc },
          select: {
            id: true,
            attendanceDate: true,
            status: true,
            firstCheckInAt: true,
            lastCheckOutAt: true,
            lateMinutes: true,
            workedMinutes: true,
          },
        })
      : null,
    primaryEmployeeId
      ? tx.employeeDailyAttendance.findMany({
          where: { schoolId: scope.schoolId, employeeId: primaryEmployeeId },
          orderBy: { attendanceDate: "desc" },
          take: 30,
          select: { id: true, attendanceDate: true, status: true, lateMinutes: true, workedMinutes: true },
        })
      : [],
    primaryEmployeeId
      ? tx.leaveBalance.findMany({
          where: { schoolId: scope.schoolId, employeeId: primaryEmployeeId },
          select: {
            id: true,
            availableHundredths: true,
            leaveType: { select: { code: true, name: true } },
          },
        })
      : [],
    primaryEmployeeId
      ? tx.leaveApplication.findMany({
          where: { schoolId: scope.schoolId, employeeId: primaryEmployeeId },
          orderBy: { createdAt: "desc" },
          take: 10,
          select: { id: true, startDate: true, endDate: true, status: true, generalReason: true },
        })
      : [],
    tripIds.length
      ? tx.transportPreTripChecklist.findMany({
          where: { schoolId: scope.schoolId, tripId: { in: tripIds } },
          select: { id: true, tripId: true, status: true, mandatoryPassed: true, clearedAt: true, clearanceRemarks: true },
        })
      : [],
    tripIds.length
      ? tx.transportTripStopProgress.findMany({
          where: { schoolId: scope.schoolId, tripId: { in: tripIds } },
          select: { id: true, tripId: true, routeStopId: true, status: true, actualArriveAt: true, actualDepartAt: true },
        })
      : [],
    vehicleIds.length
      ? tx.transportMaintenanceRecord.findMany({
          where: { schoolId: scope.schoolId, vehicleId: { in: vehicleIds }, status: { not: "CANCELLED" } },
          orderBy: { maintenanceDate: "desc" },
          take: 15,
          select: {
            id: true,
            vehicleId: true,
            category: true,
            reportedIssue: true,
            maintenanceDate: true,
            nextServiceDate: true,
            status: true,
            clearanceStatus: true,
          },
        })
      : [],
    vehicleIds.length
      ? tx.transportFuelLog.findMany({
          where: {
            schoolId: scope.schoolId,
            vehicleId: { in: vehicleIds },
            OR: [
              ...(employeeIds.length ? [{ driverEmployeeId: { in: employeeIds } }] : []),
              { submittedByUserId: scope.actor.userId },
            ],
          },
          orderBy: { fuelDate: "desc" },
          take: 25,
          select: {
            id: true,
            vehicleId: true,
            fuelDate: true,
            fuelStation: true,
            quantityLitres: true,
            totalAmountMinor: true,
            previousOdometerKm: true,
            currentOdometerKm: true,
            isFullTank: true,
            approvalStatus: true,
            receiptFileAssetId: true,
            anomalyFlag: true,
          },
        })
      : [],
    tx.transportExpenseEntry.findMany({
      where: { schoolId: scope.schoolId, submittedByUserId: scope.actor.userId },
      orderBy: { expenseDate: "desc" },
      take: 20,
      select: {
        id: true,
        expenseNumber: true,
        category: true,
        vehicleId: true,
        expenseDate: true,
        vendorName: true,
        amountMinor: true,
        approvalStatus: true,
        description: true,
      },
    }),
    tx.transportIncidentReport.findMany({
      where: { schoolId: scope.schoolId, reportedByUserId: scope.actor.userId },
      orderBy: { occurredAt: "desc" },
      take: 20,
      select: {
        id: true,
        incidentNumber: true,
        category: true,
        occurredAt: true,
        vehicleId: true,
        tripId: true,
        locationText: true,
        status: true,
        resolutionNotes: true,
      },
    }),
    vehicleIds.length || tripIds.length
      ? tx.transportEmergencyAlert.findMany({
          where: {
            schoolId: scope.schoolId,
            OR: [
              ...(tripIds.length ? [{ tripId: { in: tripIds } }] : []),
              ...(vehicleIds.length ? [{ vehicleId: { in: vehicleIds } }] : []),
              { reportedByUserId: scope.actor.userId },
            ],
          },
          orderBy: { createdAt: "desc" },
          take: 15,
          select: {
            id: true,
            tripId: true,
            vehicleId: true,
            category: true,
            status: true,
            title: true,
            lastConfirmedLatitude: true,
            lastConfirmedLongitude: true,
            createdAt: true,
          },
        })
      : [],
    studentIds.length
      ? tx.studentPickupRelease.findMany({
          where: {
            schoolId: scope.schoolId,
            studentId: { in: studentIds },
            status: "RELEASED",
            releasedAt: { gte: todayUtc },
          },
          select: { studentId: true, releasedAt: true },
        })
      : [],
    tx.schoolNotification.findMany({
      where: { schoolId: scope.schoolId, recipientUserId: scope.actor.userId },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        category: true,
        severity: true,
        title: true,
        body: true,
        readAt: true,
        createdAt: true,
        actionHref: true,
      },
    }),
    studentIds.length
      ? tx.student.findMany({
          where: { schoolId: scope.schoolId, id: { in: studentIds } },
          select: { id: true, photoAssetId: true },
        })
      : [],
    studentIds.length
      ? tx.studentEnrollment.findMany({
          where: { schoolId: scope.schoolId, studentId: { in: studentIds }, status: "ACTIVE" },
          select: { studentId: true, className: true, sectionName: true },
        })
      : [],
    tx.school.findFirst({
      where: { id: scope.schoolId },
      select: {
        name: true,
        schoolCode: true,
        profile: { select: { logoAssetId: true, phone: true, email: true } },
        schoolApplications: {
          select: {
            branding: { select: { primaryColor: true, secondaryColor: true, supportPhone: true, supportEmail: true, logoAssetKey: true } },
          },
          take: 1,
        },
      },
    }),
    scope.branchId
      ? tx.branch.findFirst({
          where: { schoolId: scope.schoolId, id: scope.branchId },
          select: { id: true, name: true, phone: true },
        })
      : null,
    tx.academicSession.findFirst({
      where: { schoolId: scope.schoolId, isCurrent: true },
      select: { id: true, name: true },
    }),
    tx.schoolRoleAssignment.findMany({
      where: {
        schoolId: scope.schoolId,
        status: "ACTIVE",
        role: { key: { in: ["TRANSPORT_MANAGER", "RECEPTIONIST"] } },
      },
      take: 5,
      select: {
        role: { select: { key: true } },
        membership: { select: { userId: true } },
      },
    }),
    vehicleIds.length
      ? tx.vehicleLocationEvent.findFirst({
          where: { schoolId: scope.schoolId, vehicleId: { in: vehicleIds } },
          orderBy: { recordedAt: "desc" },
          select: { vehicleId: true, latitude: true, longitude: true, recordedAt: true, expiresAt: true },
        })
      : null,
    employeeIds.length
      ? tx.transportTrip.findMany({
          where: {
            schoolId: scope.schoolId,
            driverEmployeeId: { in: employeeIds },
            status: { in: ["COMPLETED", "CANCELLED", "DELAYED"] },
          },
          orderBy: [{ tripDate: "desc" }, { scheduledDepartAt: "desc" }],
          take: 30,
          select: {
            id: true,
            tripNumber: true,
            tripDate: true,
            direction: true,
            status: true,
            delayMinutes: true,
            actualDepartAt: true,
            actualArriveAt: true,
          },
        })
      : [],
    tripIds.length
      ? tx.driverTripRecord.findMany({
          where: { schoolId: scope.schoolId, tripId: { in: tripIds }, kind: { in: ["PRECHECK", "FINAL_CHECK", "ODOMETER_LOG"] } },
          orderBy: { recordedAt: "desc" },
          take: 40,
          select: { tripId: true, kind: true, recordedAt: true, payload: true },
        })
      : [],
  ]);

  const photoMap = new Map(studentRecords.map((s) => [s.id, s.photoAssetId]));
  const enrollMap = new Map(enrollments.map((e) => [e.studentId, e]));
  const studentExtras = studentIds.map((studentId) => {
    const enroll = enrollMap.get(studentId);
    return {
      studentId,
      className: enroll?.className ?? null,
      sectionName: enroll?.sectionName ?? null,
      photoAssetId: photoMap.get(studentId) ?? null,
    };
  });

  const expiringDocsCount = base.documents.filter((doc) => {
    if (!doc.expiresAt) return false;
    const days = Math.ceil((doc.expiresAt.getTime() - Date.now()) / 86_400_000);
    return days <= 30;
  }).length;

  const importantAlerts: Array<{
    code: string;
    severity: "INFO" | "WARNING" | "CRITICAL";
    title: string;
    message: string;
    tripId?: string;
  }> = [];

  for (const trip of trips) {
    const check = preTripChecklists.find((c) => c.tripId === trip.id);
    if (trip.status === "SCHEDULED" && (!check || !check.clearedAt)) {
      importantAlerts.push({
        code: "PRECHECK_PENDING",
        severity: "WARNING",
        title: "Pre-trip checklist pending",
        message: `${trip.tripNumber ?? trip.direction} trip requires pre-trip safety inspection and dispatch clearance.`,
        tripId: trip.id,
      });
    }
    if (trip.status === "DELAYED") {
      importantAlerts.push({
        code: "TRIP_DELAYED",
        severity: "WARNING",
        title: "Delay active",
        message: `${trip.delayMinutes}m delay reported${trip.delayReason ? `: ${trip.delayReason}` : ""}`,
        tripId: trip.id,
      });
    }
  }
  if (earlyReleases.length > 0) {
    importantAlerts.push({
      code: "EARLY_DEPARTURE",
      severity: "INFO",
      title: "Early campus releases today",
      message: `${earlyReleases.length} assigned student(s) marked released early by school desk.`,
    });
  }
  if (expiringDocsCount > 0 || (verification?.licenceExpiresAt && Math.ceil((verification.licenceExpiresAt.getTime() - Date.now()) / 86_400_000) <= 30)) {
    importantAlerts.push({
      code: "DOCUMENT_EXPIRY",
      severity: "WARNING",
      title: "Document renewal reminder",
      message: "Vehicle or driving licence document expires within 30 days.",
    });
  }

  return {
    driverProfile: driverEmp
      ? {
          employeeId: driverEmp.id,
          employeeCode: driverEmp.employeeCode,
          displayName: driverEmp.displayName,
          photoAssetId: driverEmp.photoAssetId,
          phone: driverEmp.personalPhone ?? null,
          officialEmail: driverEmp.officialEmail ?? null,
          joiningDate: driverEmp.joiningDate ? driverEmp.joiningDate.toISOString().slice(0, 10) : null,
          employmentType: driverEmp.employmentType,
          schoolName: school?.name ?? "School",
          schoolCode: school?.schoolCode ?? null,
          schoolLogoAssetId: school?.profile?.logoAssetId ?? null,
          schoolPrimaryColor: school?.schoolApplications?.[0]?.branding?.primaryColor ?? null,
          schoolSecondaryColor: school?.schoolApplications?.[0]?.branding?.secondaryColor ?? null,
          schoolPhone: school?.schoolApplications?.[0]?.branding?.supportPhone ?? school?.profile?.phone ?? branch?.phone ?? null,
          branchName: branch?.name ?? null,
          academicSessionName: session?.name ?? null,
          verification,
        }
      : null,
    conductors,
    todayAttendance: todayAttendanceRow,
    attendanceSummary: {
      presentDays: recentAttendanceRows.filter((r) => r.status === "PRESENT" || r.status === "LATE").length,
      lateDays: recentAttendanceRows.filter((r) => r.status === "LATE").length,
      absentDays: recentAttendanceRows.filter((r) => r.status === "ABSENT").length,
      totalRecorded: recentAttendanceRows.length,
    },
    leaveOverview: {
      pendingCount: leaveApplications.filter((l) => l.status === "SUBMITTED").length,
      balances: leaveBalances.map((b) => ({
        id: b.id,
        code: b.leaveType.code,
        name: b.leaveType.name,
        availableDays: Number((b.availableHundredths / 100).toFixed(2)),
      })),
      requests: leaveApplications.map((l) => ({
        id: l.id,
        startDate: l.startDate.toISOString().slice(0, 10),
        endDate: l.endDate.toISOString().slice(0, 10),
        status: l.status,
        reason: l.generalReason,
      })),
    },
    tripMetadata: trips.map((t) => ({
      id: t.id,
      tripNumber: t.tripNumber,
      tripCategory: t.tripCategory,
      delayMinutes: t.delayMinutes,
      delayReason: t.delayReason,
      instructions: t.instructions,
      attendantEmployeeId: t.attendantEmployeeId,
      actualDepartAt: t.actualDepartAt?.toISOString() ?? null,
      expectedCompleteAt: t.expectedCompleteAt?.toISOString() ?? null,
    })),
    preTripChecklists,
    stopProgress,
    maintenanceRecords,
    fuelLogs: fuelLogs.map((f) => ({
      ...f,
      quantityLitres: f.quantityLitres.toNumber(),
      totalAmountMinor: Number(f.totalAmountMinor),
    })),
    expenseEntries: expenseEntries.map((e) => ({
      ...e,
      amountMinor: Number(e.amountMinor),
    })),
    incidents,
    emergencies: emergencies.map((em) => ({
      ...em,
      lastConfirmedLatitude: em.lastConfirmedLatitude?.toNumber() ?? null,
      lastConfirmedLongitude: em.lastConfirmedLongitude?.toNumber() ?? null,
    })),
    earlyDepartures: earlyReleases,
    notifications,
    studentExtras,
    schoolContacts: managerAssignments.map((m) => ({
      roleLabel: m.role.key.replaceAll("_", " "),
      displayName: m.role.key === "TRANSPORT_MANAGER" ? "Transport Manager" : "Reception Desk",
      phone: school?.schoolApplications?.[0]?.branding?.supportPhone ?? branch?.phone ?? school?.profile?.phone ?? null,
    })),
    lastTripTelemetry: latestLocation
      ? {
          vehicleId: latestLocation.vehicleId,
          latitude: latestLocation.latitude.toNumber(),
          longitude: latestLocation.longitude.toNumber(),
          recordedAt: latestLocation.recordedAt.toISOString(),
          expiresAt: latestLocation.expiresAt.toISOString(),
        }
      : null,
    historyDetailed: historyDetailedTrips,
    odometerHistory: historyRecords,
    importantAlerts,
  };
}

export async function getDriverAttendanceAndLeaveBundle(yearMonth?: string) {
  const [attendance, leave] = await Promise.all([
    getOwnEmployeeAttendance(yearMonth),
    getOwnEmployeeLeaveOverview(),
  ]);
  return { attendance, leave };
}

export async function performDriverAttendanceAction(rawInput: unknown) {
  const input = z
    .discriminatedUnion("action", [
      z
        .object({
          action: z.enum(["CHECK_IN", "CHECK_OUT"]),
          sourceEventId: z.string().trim().min(4).max(120),
          notes: z.string().trim().max(300).optional(),
        })
        .strict(),
      z
        .object({
          action: z.literal("CORRECTION_REQUEST"),
          attendanceRecordId: z.string().uuid(),
          attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          requestedStatus: z.string().trim().min(2).max(32),
          reason: z.string().trim().min(4).max(500),
        })
        .strict(),
    ])
    .parse(rawInput);

  if (input.action === "CHECK_IN" || input.action === "CHECK_OUT") {
    const context = await runDriverOperationsTransaction("transport.view", async (tx, scope) => {
      const link = await tx.employeeAccountLink.findFirst({
        where: { schoolId: scope.schoolId, userId: scope.actor.userId, status: "ACTIVE", employee: { status: "ACTIVE", archivedAt: null } },
        select: { employeeId: true, employee: { select: { currentBranchId: true } } },
      });
      if (!link) throw new OperationsServiceError("No linked employee profile found.", 403, "EMPLOYEE_LINK_REQUIRED");
      const branchId = link.employee.currentBranchId ?? scope.branchId;
      if (!branchId) throw new OperationsServiceError("Assigned branch is required for attendance.", 409, "BRANCH_REQUIRED");
      return { employeeId: link.employeeId, branchId };
    });

    return recordEmployeePunch({
      branchId: context.branchId,
      employeeId: context.employeeId,
      attendanceDate: new Date().toISOString().slice(0, 10),
      eventType: input.action,
      source: "SELF_PORTAL",
      sourceEventId: input.sourceEventId,
      notes: input.notes,
    });
  }

  if (input.action !== "CORRECTION_REQUEST") {
    throw new OperationsServiceError("Unsupported attendance action.", 400, "INVALID_ATTENDANCE_ACTION");
  }
  const corrInput = input;
  return runDriverOperationsTransaction("transport.view", async (tx, scope) => {
    const link = await tx.employeeAccountLink.findFirst({
      where: { schoolId: scope.schoolId, userId: scope.actor.userId, status: "ACTIVE", employee: { status: "ACTIVE", archivedAt: null } },
      select: { employeeId: true },
    });
    if (!link) throw new OperationsServiceError("No linked employee profile found.", 403, "EMPLOYEE_LINK_REQUIRED");
    const row = await tx.employeeDailyAttendance.findFirst({
      where: { schoolId: scope.schoolId, id: corrInput.attendanceRecordId, employeeId: link.employeeId },
    });
    if (!row) throw new OperationsServiceError("Own attendance record not found.", 404, "ATTENDANCE_NOT_FOUND");
    return tx.attendanceCorrectionRequest.create({
      data: {
        schoolId: scope.schoolId,
        branchId: row.branchId,
        targetDomain: "EMPLOYEE_DAILY",
        targetRecordId: row.id,
        attendanceDate: new Date(`${corrInput.attendanceDate}T00:00:00.000Z`),
        previousStatus: row.status,
        requestedStatus: corrInput.requestedStatus,
        reason: corrInput.reason,
        requestedByUserId: scope.actor.userId,
      },
    });
  });
}

export async function reportDriverTripDelay(tripId: string, rawInput: unknown) {
  const input = driverDelayReportSchema.parse(rawInput);
  return runDriverOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const trip = await lockDriverTrip(tx, scope, tripId);
    await assertDriverTripBranchAccess(tx, scope, "transport.record_attendance", trip.branchId);
    await assertTripDriverOrConductor(tx, scope, trip);

    const recentDelayNotification = await tx.schoolNotification.findFirst({
      where: { schoolId: scope.schoolId, entityType: "TransportTrip", entityId: trip.id, category: "transport" },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    const suppressParents = shouldSuppressDuplicateDelayAlert(recentDelayNotification?.createdAt, 10);

    const nextStatus = input.resolved ? "IN_PROGRESS" : "DELAYED";
    const updated = await tx.transportTrip.update({
      where: { id: trip.id },
      data: {
        status: nextStatus,
        delayMinutes: input.resolved ? 0 : input.delayMinutes,
        delayReason: input.resolved ? null : input.note ? `${input.reason}: ${input.note}` : input.reason,
      },
    });

    await tx.driverTripRecord.create({
      data: {
        schoolId: scope.schoolId,
        tripId: trip.id,
        recordKey: `DELAY:${input.idempotencyKey}`,
        kind: "DELAY_REPORT",
        actorUserId: scope.actor.userId,
        payload: {
          delayMinutes: input.delayMinutes,
          reason: input.reason,
          note: input.note ?? null,
          resolved: input.resolved,
        },
      },
    });

    let notifiedCount = 0;
    if (input.notifyTransportManager) {
      const managers = await tx.schoolRoleAssignment.findMany({
        where: {
          schoolId: scope.schoolId,
          status: "ACTIVE",
          role: { key: "TRANSPORT_MANAGER" },
        },
        select: { membership: { select: { userId: true } } },
      });
      const managerUserIds = Array.from(new Set(managers.map((m) => m.membership.userId)));
      if (managerUserIds.length > 0) {
        const safe = sanitizeLockScreenNotification({
          category: "VEHICLE_DELAY",
          title: input.resolved ? "Trip Delay Resolved" : `Trip Delayed (+${input.delayMinutes}m)`,
          body: input.resolved
            ? `Trip ${trip.tripNumber ?? trip.direction} delay has been cleared.`
            : `Driver reported ${input.delayMinutes}m delay (${input.reason}).`,
        });
        await tx.schoolNotification.createMany({
          data: managerUserIds.map((recipientUserId) => ({
            schoolId: scope.schoolId,
            branchId: trip.branchId,
            recipientUserId,
            category: "transport",
            severity: input.resolved ? "INFO" : "WARNING",
            title: safe.title,
            body: safe.body,
            actionHref: "/portal/transport",
            entityType: "TransportTrip",
            entityId: trip.id,
            dedupeKey: `drv-delay-mgr:${input.idempotencyKey}:${recipientUserId}`,
          })),
          skipDuplicates: true,
        });
        notifiedCount += managerUserIds.length;
      }
    }

    let skippedParentDuplicate = false;
    if (input.notifyParents && !input.resolved) {
      if (suppressParents) {
        skippedParentDuplicate = true;
      } else {
        const allocs = await tx.studentTransportAllocation.findMany({
          where: { schoolId: scope.schoolId, routeId: trip.routeId, status: "ACTIVE" },
          select: { studentId: true },
        });
        const studentIds = allocs.map((a) => a.studentId);
        if (studentIds.length > 0) {
          const rels = await tx.studentGuardianRelationship.findMany({
            where: {
              schoolId: scope.schoolId,
              studentId: { in: studentIds },
              status: "ACTIVE",
              revokedAt: null,
            },
            select: { guardianId: true },
          });
          const gIds = Array.from(new Set(rels.map((r) => r.guardianId)));
          const links = gIds.length
            ? await tx.guardianAccountLink.findMany({
                where: { schoolId: scope.schoolId, guardianId: { in: gIds }, status: "ACTIVE" },
                select: { userId: true },
              })
            : [];
          const parentUserIds = Array.from(new Set(links.map((l) => l.userId)));
          if (parentUserIds.length > 0) {
            const safe = sanitizeLockScreenNotification({
              category: "VEHICLE_DELAY",
              title: "School Bus Delay Update",
              body: `Your child's bus is delayed by approximately ${input.delayMinutes} minutes (${input.reason}).`,
            });
            await tx.schoolNotification.createMany({
              data: parentUserIds.map((recipientUserId) => ({
                schoolId: scope.schoolId,
                branchId: trip.branchId,
                recipientUserId,
                category: "transport",
                severity: "WARNING",
                title: safe.title,
                body: safe.body,
                actionHref: "/portal/parent/transport",
                entityType: "TransportTrip",
                entityId: trip.id,
                dedupeKey: `drv-delay-parent:${trip.id}:${Math.floor(Date.now() / (10 * 60_000))}:${recipientUserId}`,
              })),
              skipDuplicates: true,
            });
            notifiedCount += parentUserIds.length;
          }
        }
      }
    }

    await writeAuditEvent(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
      {
        action: "DRIVER_TRIP_DELAY_REPORTED",
        entityType: "TransportTrip",
        entityId: trip.id,
        metadata: { delayMinutes: input.delayMinutes, resolved: input.resolved, notifiedCount, skippedParentDuplicate },
      },
    );

    return { trip: updated, notifiedCount, skippedParentDuplicate };
  });
}

export async function sendDriverTemplatedCommunication(rawInput: unknown) {
  const input = driverCommunicationSchema.parse(rawInput);
  return runDriverOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const links = await getActiveEmployeeLinks(tx, scope);
    const employeeIds = links.map((l) => l.employeeId);
    if (employeeIds.length === 0) {
      throw new OperationsServiceError("Active driver profile required.", 403, "EMPLOYEE_LINK_REQUIRED");
    }

    let trip: { id: string; routeId: string; branchId: string | null; attendantEmployeeId: string | null } | null = null;
    if (input.tripId) {
      trip = await tx.transportTrip.findFirst({
        where: {
          schoolId: scope.schoolId,
          id: input.tripId,
          OR: [{ driverEmployeeId: { in: employeeIds } }, { attendantEmployeeId: { in: employeeIds } }],
        },
        select: { id: true, routeId: true, branchId: true, attendantEmployeeId: true },
      });
      if (!trip) {
        throw new OperationsServiceError("You are not assigned to this trip.", 403, "TRIP_ASSIGNMENT_FORBIDDEN");
      }
    }

    let recipientUserIds: string[] = [];
    if (input.recipientGroup === "ASSIGNED_PARENTS") {
      if (!trip) {
        throw new OperationsServiceError(
          "An assigned active trip is required when notifying assigned parents.",
          400,
          "TRIP_REQUIRED_FOR_PARENTS",
        );
      }
      const allocs = await tx.studentTransportAllocation.findMany({
        where: { schoolId: scope.schoolId, routeId: trip.routeId, status: "ACTIVE" },
        select: { studentId: true },
      });
      const rels = allocs.length
        ? await tx.studentGuardianRelationship.findMany({
            where: {
              schoolId: scope.schoolId,
              studentId: { in: allocs.map((a) => a.studentId) },
              status: "ACTIVE",
              revokedAt: null,
            },
            select: { guardianId: true },
          })
        : [];
      const gIds = Array.from(new Set(rels.map((r) => r.guardianId)));
      const guardianLinks = gIds.length
        ? await tx.guardianAccountLink.findMany({
            where: { schoolId: scope.schoolId, guardianId: { in: gIds }, status: "ACTIVE" },
            select: { userId: true },
          })
        : [];
      recipientUserIds = Array.from(new Set(guardianLinks.map((g) => g.userId)));
    } else if (input.recipientGroup === "CONDUCTOR") {
      if (trip?.attendantEmployeeId) {
        const condLinks = await tx.employeeAccountLink.findMany({
          where: { schoolId: scope.schoolId, employeeId: trip.attendantEmployeeId, status: "ACTIVE" },
          select: { userId: true },
        });
        recipientUserIds = condLinks.map((c) => c.userId);
      }
    } else {
      const targetRoles =
        input.recipientGroup === "TRANSPORT_MANAGER"
          ? ["TRANSPORT_MANAGER"]
          : input.recipientGroup === "RECEPTIONIST"
            ? ["RECEPTIONIST"]
            : ["PRINCIPAL", "VICE_PRINCIPAL", "ADMIN"];
      const admins = await tx.schoolRoleAssignment.findMany({
        where: { schoolId: scope.schoolId, status: "ACTIVE", role: { key: { in: targetRoles } } },
        select: { membership: { select: { userId: true } } },
      });
      recipientUserIds = Array.from(new Set(admins.map((a) => a.membership.userId)));
    }

    const safe = sanitizeLockScreenNotification({
      category: input.templateCode,
      title: `Transport Update: ${input.templateCode.replaceAll("_", " ")}`,
      body: input.customNote ? `${input.templateCode.replaceAll("_", " ")} — ${input.customNote}` : `Status update: ${input.templateCode.replaceAll("_", " ")}.`,
    });

    if (recipientUserIds.length > 0) {
      await tx.schoolNotification.createMany({
        data: recipientUserIds.map((recipientUserId) => ({
          schoolId: scope.schoolId,
          branchId: trip?.branchId ?? scope.branchId,
          recipientUserId,
          category: "transport",
          severity: input.templateCode === "BREAKDOWN_REPORTED" || input.templateCode === "ASSISTANCE_REQUIRED" ? "WARNING" : "INFO",
          title: safe.title,
          body: safe.body,
          actionHref: input.recipientGroup === "ASSIGNED_PARENTS" ? "/portal/parent/transport" : "/portal/transport",
          entityType: "DriverCommunication",
          entityId: trip?.id ?? null,
          dedupeKey: `drv-comm:${input.idempotencyKey}:${recipientUserId}`,
        })),
        skipDuplicates: true,
      });
    }

    const testMode = Boolean(process.env.VITEST || process.env.NODE_ENV === "test");
    await writeAuditEvent(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
      {
        action: "DRIVER_COMMUNICATION_SENT",
        entityType: "TransportTrip",
        entityId: trip?.id ?? scope.schoolId,
        metadata: {
          templateCode: input.templateCode,
          recipientGroup: input.recipientGroup,
          channel: input.channel,
          recipientCount: recipientUserIds.length,
          externalSuppressedInTest: testMode,
        },
      },
    );

    return {
      sent: true,
      recipientCount: recipientUserIds.length,
      channel: input.channel,
      externalGatewaySuppressed: testMode,
    };
  });
}

export async function recordDriverOdometerLog(rawInput: unknown) {
  const input = driverOdometerLogSchema.parse(rawInput);
  return runDriverOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const links = await getActiveEmployeeLinks(tx, scope);
    const employeeIds = links.map((l) => l.employeeId);
    const assignedRouteOrTrip = await tx.transportTrip.findFirst({
      where: {
        schoolId: scope.schoolId,
        vehicleId: input.vehicleId,
        OR: [{ driverEmployeeId: { in: employeeIds } }, { attendantEmployeeId: { in: employeeIds } }],
      },
      select: { id: true, branchId: true },
    });
    if (!assignedRouteOrTrip) {
      throw new OperationsServiceError("You can only record odometer readings for your assigned vehicle.", 403, "VEHICLE_ASSIGNMENT_FORBIDDEN");
    }

    const vehicle = await tx.transportVehicle.findFirstOrThrow({
      where: { schoolId: scope.schoolId, id: input.vehicleId },
      select: { id: true, odometerKm: true },
    });
    const validation = validateOdometerSequence({
      previousKm: vehicle.odometerKm,
      nextKm: input.readingKm,
      isCorrection: input.isCorrection,
      correctionReason: input.correctionReason,
    });
    if (!validation.valid) {
      throw new OperationsServiceError(validation.error ?? "Invalid odometer reading.", 409, "INVALID_ODOMETER");
    }

    const targetTripId = input.tripId ?? assignedRouteOrTrip.id;
    const record = await tx.driverTripRecord.create({
      data: {
        schoolId: scope.schoolId,
        tripId: targetTripId,
        recordKey: `ODO:${input.idempotencyKey}`,
        kind: "ODOMETER_LOG",
        actorUserId: scope.actor.userId,
        payload: {
          vehicleId: input.vehicleId,
          readingKm: input.readingKm,
          previousKm: vehicle.odometerKm,
          readingKind: input.readingKind,
          isCorrection: input.isCorrection,
          correctionReason: input.correctionReason ?? null,
          anomalyFlag: validation.anomalyFlag,
          receiptFileAssetId: input.receiptFileAssetId ?? null,
        },
      },
    });

    if (input.readingKm >= vehicle.odometerKm) {
      await tx.transportVehicle.update({
        where: { id: vehicle.id },
        data: { odometerKm: input.readingKm },
      });
    }

    await writeAuditEvent(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
      {
        action: "DRIVER_ODOMETER_LOGGED",
        entityType: "TransportVehicle",
        entityId: vehicle.id,
        metadata: { readingKm: input.readingKm, anomalyFlag: validation.anomalyFlag },
      },
    );

    return { record, anomalyFlag: validation.anomalyFlag, previousKm: vehicle.odometerKm };
  });
}

export async function requestDriverDutyOrLeaveChange(tripId: string, rawInput: unknown) {
  const input = driverDutyChangeRequestSchema.parse(rawInput);
  if (input.requestKind === "LEAVE" && input.leaveTypeCode && input.startDate && input.endDate) {
    return submitOwnEmployeeLeaveApplication({
      leaveTypeCode: input.leaveTypeCode,
      startDate: input.startDate,
      endDate: input.endDate,
      generalReason: input.reason,
      handoverNotes: input.preferredReplacementNote ?? undefined,
    });
  }

  return runDriverOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const trip = await lockDriverTrip(tx, scope, tripId);
    await assertDriverTripBranchAccess(tx, scope, "transport.record_attendance", trip.branchId);
    await assertTripDriverOrConductor(tx, scope, trip);

    const requestNumber = await nextTenantNumber(
      tx,
      {
        schoolId: scope.schoolId,
        branchId: scope.branchId ?? undefined,
        actorId: scope.actor.userId,
        actorMembershipId: scope.actor.membershipId ?? undefined,
      },
      { seriesKey: "TRANSPORT_REQUEST", prefix: "TRD", padding: 5 },
    );

    const record = await tx.driverTripRecord.create({
      data: {
        schoolId: scope.schoolId,
        tripId: trip.id,
        recordKey: `DUTY_REQ:${input.idempotencyKey}`,
        kind: "DUTY_CHANGE_REQUEST",
        actorUserId: scope.actor.userId,
        payload: {
          requestNumber,
          requestKind: input.requestKind,
          reason: input.reason,
          preferredReplacementNote: input.preferredReplacementNote ?? null,
        },
      },
    });

    const managers = await tx.schoolRoleAssignment.findMany({
      where: { schoolId: scope.schoolId, status: "ACTIVE", role: { key: "TRANSPORT_MANAGER" } },
      select: { membership: { select: { userId: true } } },
    });
    const managerIds = Array.from(new Set(managers.map((m) => m.membership.userId)));
    if (managerIds.length > 0) {
      await tx.schoolNotification.createMany({
        data: managerIds.map((recipientUserId) => ({
          schoolId: scope.schoolId,
          branchId: trip.branchId,
          recipientUserId,
          category: "transport",
          severity: "WARNING",
          title: `Driver ${input.requestKind.replaceAll("_", " ")} (${requestNumber})`,
          body: `Driver requested ${input.requestKind.toLowerCase()} for trip ${trip.tripNumber ?? trip.direction}: ${input.reason}`,
          actionHref: "/portal/transport",
          entityType: "TransportTrip",
          entityId: trip.id,
          dedupeKey: `drv-duty-req:${input.idempotencyKey}:${recipientUserId}`,
        })),
        skipDuplicates: true,
      });
    }

    return { requestNumber, record };
  });
}

export async function getDriverPersonalDocuments() {
  return runDriverOperationsTransaction("transport.view", async (tx, scope) => {
    const links = await getActiveEmployeeLinks(tx, scope);
    const employeeIds = links.map((l) => l.employeeId);
    const trips = employeeIds.length
      ? await tx.transportTrip.findMany({
          where: {
            schoolId: scope.schoolId,
            OR: [{ driverEmployeeId: { in: employeeIds } }, { attendantEmployeeId: { in: employeeIds } }],
          },
          select: { vehicleId: true },
          take: 25,
        })
      : [];
    const vehicleIds = Array.from(new Set(trips.map((t) => t.vehicleId)));
    const [verification, vehicleDocs] = await Promise.all([
      employeeIds.length
        ? tx.transportEmployeeVerification.findFirst({
            where: { schoolId: scope.schoolId, employeeId: { in: employeeIds } },
          })
        : null,
      vehicleIds.length
        ? tx.transportVehicleDocument.findMany({
            where: { schoolId: scope.schoolId, vehicleId: { in: vehicleIds } },
            orderBy: { expiresAt: "asc" },
            select: { id: true, vehicleId: true, documentType: true, documentNumber: true, expiresAt: true, verificationStatus: true },
          })
        : [],
    ]);
    return { verification, vehicleDocuments: vehicleDocs };
  });
}

export async function submitDriverRenewalDocument(rawInput: unknown) {
  const input = z
    .object({
      documentFileAssetId: z.string().uuid(),
      licenceNumber: z.string().trim().min(3).max(64).optional(),
      licenceExpiresAt: z.string().date().optional(),
      notes: z.string().trim().max(300).optional(),
      idempotencyKey: z.string().trim().min(8).max(128),
    })
    .strict()
    .parse(rawInput);

  return runDriverOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const links = await getActiveEmployeeLinks(tx, scope);
    const employeeId = links[0]?.employeeId;
    if (!employeeId) {
      throw new OperationsServiceError("Employee link required.", 403, "EMPLOYEE_LINK_REQUIRED");
    }

    // Security guarantee: drivers submit renewal documents as PENDING review; never auto-verified.
    const record = await tx.transportEmployeeVerification.upsert({
      where: {
        schoolId_employeeId_staffRole: {
          schoolId: scope.schoolId,
          employeeId,
          staffRole: "DRIVER",
        },
      },
      create: {
        schoolId: scope.schoolId,
        branchId: scope.branchId,
        employeeId,
        staffRole: "DRIVER",
        licenceNumber: input.licenceNumber ?? null,
        licenceExpiresAt: input.licenceExpiresAt ? new Date(`${input.licenceExpiresAt}T00:00:00.000Z`) : null,
        documentFileAssetId: input.documentFileAssetId,
        schoolVerificationStatus: "PENDING",
        operationalNotes: input.notes ?? "Renewal submitted by driver",
      },
      update: {
        ...(input.licenceNumber ? { licenceNumber: input.licenceNumber } : {}),
        ...(input.licenceExpiresAt ? { licenceExpiresAt: new Date(`${input.licenceExpiresAt}T00:00:00.000Z`) } : {}),
        documentFileAssetId: input.documentFileAssetId,
        schoolVerificationStatus: "PENDING",
        verifiedByUserId: null,
        verifiedAt: null,
        operationalNotes: input.notes ?? "Renewal submitted by driver",
      },
    });

    await writeAuditEvent(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
      {
        action: "DRIVER_DOCUMENT_RENEWAL_SUBMITTED",
        entityType: "TransportEmployeeVerification",
        entityId: record.id,
        metadata: { status: "PENDING" },
      },
    );
    return { record, selfVerificationPermitted: false };
  });
}

export async function uploadDriverPrivateFile(rawInput: {
  bucket: (typeof DRIVER_UPLOAD_BUCKETS)[number];
  fileName: string;
  mimeType: string;
  base64Data: string;
  branchId?: string | null;
}) {
  const input = z
    .object({
      bucket: z.enum(DRIVER_UPLOAD_BUCKETS),
      fileName: z.string().trim().min(1).max(200),
      mimeType: z.string().trim().min(3).max(127),
      base64Data: z.string().min(4),
      branchId: z.string().uuid().optional().nullable(),
    })
    .strict()
    .parse(rawInput);

  const bytes = Buffer.from(input.base64Data, "base64");
  assertUploadSize(bytes.byteLength);
  const sig = inspectUploadedFileSignature(input.mimeType, bytes);
  if (!sig.valid) {
    throw new OperationsServiceError(sig.reason ?? "Invalid uploaded file signature.", 400, "INVALID_FILE_SIGNATURE");
  }

  return runDriverOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    const links = await getActiveEmployeeLinks(tx, scope);
    if (links.length === 0) {
      throw new OperationsServiceError("Assigned driver or conductor link required.", 403, "EMPLOYEE_LINK_REQUIRED");
    }
    const { fileId, storageKey } = createTransportPrivateStorageKey(scope.schoolId, input.bucket);
    const diskPath = resolveTransportPrivateStoragePath(getStorageRoot(), scope.schoolId, input.bucket, fileId);
    await ensureStorageDirectory(diskPath.replace(/[/\\][^/\\]+$/, ""), getStorageRoot());
    await writeSchoolFiles(tx, scope.schoolId, [{ path: diskPath, bytes }], OperationsServiceError);
    const safeName = sanitizeFilename(input.fileName);
    const sha256 = createHash("sha256").update(bytes).digest("hex");

    await tx.$executeRaw`
      INSERT INTO "file_assets" (
        "id", "school_id", "branch_id", "category", "visibility", "original_filename",
        "mime_type", "size_bytes", "checksum_sha256", "storage_key", "lifecycle_status", "updated_at"
      ) VALUES (
        ${fileId}::uuid, ${scope.schoolId}::uuid, ${input.branchId ?? null}::uuid,
        'TRANSPORT'::"FileCategory", 'PRIVATE'::"FileVisibility",
        ${safeName}, ${input.mimeType}, ${bytes.byteLength}, ${sha256},
        ${storageKey}, 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
      )
    `;

    await writeAuditEvent(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
      {
        action: "DRIVER_PRIVATE_FILE_UPLOADED",
        entityType: "FileAsset",
        entityId: fileId,
        metadata: { bucket: input.bucket, mimeType: input.mimeType },
      },
    );

    return { fileAssetId: fileId, originalFilename: safeName, mimeType: input.mimeType, bucket: input.bucket };
  });
}

export async function processDriverOfflineOperation(rawPayload: unknown) {
  const parsed = z
    .object({
      tripId: z.string().uuid(),
      action: z.record(z.string(), z.unknown()),
    })
    .strict()
    .parse(rawPayload);
  return { tripId: parsed.tripId, action: parsed.action };
}
