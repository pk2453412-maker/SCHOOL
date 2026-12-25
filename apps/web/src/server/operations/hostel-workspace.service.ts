import "server-only";
import { z } from "zod";
import { isDeepStrictEqual } from "node:util";
import type { HostelBedStatus, HostelOperationalStatus } from "@arclivo/database/client";
import type { Prisma } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import { authorizeSchoolPermissionInTransaction } from "@arclivo/permissions/server";
import {
  hostelRecordSchema,
  hostelRecordDecisionSchema,
  hostelRecordPermissions,
  sensitiveHostelKinds,
  nextHostelRecordStatus,
  hostelSessionSchema,
  hostelOccupancy,
  computeMessMealForecast,
  computeStudentPresenceState,
  createHostelBuildingSchema,
  createHostelFloorSchema,
  updateHostelBedStatusSchema,
  hostelCheckInSchema,
  hostelCheckoutClearanceSchema,
  hostelTransferSchema,
  type HostelAlertItem,
  type HostelRecordKind,
} from "@arclivo/operations/hostel";
import { queueHostelInAppNotice } from "./hostel-notifications";
import { assertHostelAccess, hostelAccess, hostelPermissionApplies } from "./hostel-access";
import {
  runOperationsTransaction,
  lockOperationsIdempotencyKey,
  OperationsServiceError,
  type OperationsTransactionScope,
} from "./operations-auth";

type Tx = Prisma.TransactionClient;
const fail = (message: string, code = "HOSTEL_CONFLICT", status = 409): never => {
  throw new OperationsServiceError(message, status, code);
};
const HOSTEL_OPERATIONAL_STATUS: Record<
  "ACTIVE" | "MAINTENANCE" | "INACTIVE",
  HostelOperationalStatus
> = {
  ACTIVE: "ACTIVE",
  MAINTENANCE: "UNDER_MAINTENANCE",
  INACTIVE: "CLOSED",
};
const HOSTEL_BED_STATUS: Record<
  "AVAILABLE" | "RESERVED" | "MAINTENANCE" | "INACTIVE",
  HostelBedStatus
> = {
  AVAILABLE: "AVAILABLE",
  RESERVED: "RESERVED",
  MAINTENANCE: "UNDER_MAINTENANCE",
  INACTIVE: "OUT_OF_SERVICE",
};
const toHostelOperationalStatus = (
  status: keyof typeof HOSTEL_OPERATIONAL_STATUS,
): HostelOperationalStatus => HOSTEL_OPERATIONAL_STATUS[status];
const toHostelBedStatus = (
  status: keyof typeof HOSTEL_BED_STATUS,
): HostelBedStatus => HOSTEL_BED_STATUS[status];
const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
const day = (value: string) => new Date(value + "T00:00:00.000Z");
async function audit(tx: Tx, s: OperationsTransactionScope, action: string, id: string) {
  await writeAuditEvent(
    tx,
    { schoolId: s.schoolId, actorId: s.actor.userId, actorMembershipId: s.actor.membershipId! },
    { action, entityType: "HostelWorkspace", entityId: id, metadata: {} },
  );
}
async function permission(tx: Tx, s: OperationsTransactionScope, key: string) {
  const result = await authorizeSchoolPermissionInTransaction(tx, {
    actor: s.actor,
    permission: key,
    branchId: s.branchId ?? undefined,
  });
  if (!result.allowed) fail("Permission required for this hostel operation.", "FORBIDDEN", 403);
}
async function resident(tx: Tx, s: OperationsTransactionScope, id: string, key: string) {
  const a = await tx.hostelAllocation.findFirst({
    where: { id, schoolId: s.schoolId, status: "ACTIVE" },
  });
  if (!a) return fail("Active resident allocation not found.", "ALLOCATION_NOT_FOUND", 404);
  await assertHostelAccess(tx, s, key, a.hostelId, a.roomId);
  return a;
}
async function receipt(tx: Tx, s: OperationsTransactionScope, key: string, body: unknown) {
  await lockOperationsIdempotencyKey(tx, s, key);
  const existing = await tx.hostelWorkspaceRecord.findUnique({
    where: { schoolId_idempotencyKey: { schoolId: s.schoolId, idempotencyKey: key } },
  });
  if (
    existing &&
    (existing.actorUserId !== s.actor.userId ||
      !isDeepStrictEqual((existing.payload as Record<string, unknown>).request, json(body)))
  )
    fail("This request key was used for different data.", "IDEMPOTENCY_CONFLICT");
  if (existing) await assertHostelAccess(tx, s, "hostel.view", existing.hostelId, existing.roomId);
  return existing;
}
async function saveReceipt(
  tx: Tx,
  s: OperationsTransactionScope,
  input: {
    hostelId: string;
    roomId?: string;
    allocationId?: string;
    studentId?: string;
    kind: string;
    title: string;
    idempotencyKey: string;
  },
  request: unknown,
  result: unknown,
) {
  const record = await tx.hostelWorkspaceRecord.create({
    data: {
      ...input,
      schoolId: s.schoolId,
      actorUserId: s.actor.userId,
      status: "COMPLETED",
      payload: json({ request, result }),
    },
  });
  await audit(tx, s, "HOSTEL_" + input.kind, record.id);
  return record;
}

export async function getHostelWorkspace(raw: unknown) {
  const input = z
    .object({
      hostelId: z.string().uuid().optional(),
      date: z.string().date().optional(),
      session: z.string().max(24).optional(),
      cursor: z.string().uuid().optional(),
      limit: z.coerce.number().int().min(1).max(100).default(50),
      search: z.string().max(100).optional(),
      kind: z
        .enum([...Object.keys(hostelRecordPermissions)] as [
          HostelRecordKind,
          ...HostelRecordKind[],
        ])
        .optional(),
      status: z.string().max(32).optional(),
    })
    .parse(raw);
  return runOperationsTransaction("hostel.view", async (tx, s) => {
    const access = await hostelAccess(tx, s);
    const selectedHostel = access.hostels.find(
      (hostel) => hostel.id === (input.hostelId ?? access.hostels[0]?.id),
    );
    const hostelIds = selectedHostel ? [selectedHostel.id] : [];
    const rooms = access.rooms.filter((r) => hostelIds.includes(r.hostelId));
    const roomIds = rooms.map((r) => r.id);
    const date = day(input.date ?? new Date().toISOString().slice(0, 10));
    const permissions = selectedHostel
      ? [...new Set(access.summary.grants.map((grant) => grant.permissionKey))].filter((key) =>
          hostelPermissionApplies(access.summary, s.schoolId, selectedHostel.branchId, key),
        )
      : [];
    const allocations = await tx.hostelAllocation.findMany({
      where: {
        schoolId: s.schoolId,
        roomId: { in: roomIds },
        status: "ACTIVE",
        effectiveFrom: { lte: date },
        OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: date } }],
      },
    });
    const students = await tx.student.findMany({
      where: { schoolId: s.schoolId, id: { in: allocations.map((a) => a.studentId) } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        preferredDisplayName: true,
        admissionNumber: true,
        gender: true,
        photoAssetId: true,
      },
    });
    const currentEnrollments = allocations.length
      ? await tx.studentEnrollment.findMany({
          where: {
            schoolId: s.schoolId,
            studentId: { in: allocations.map((a) => a.studentId) },
            academicSessionId: { in: allocations.map((a) => a.academicSessionId) },
            status: "ACTIVE",
          },
          select: { studentId: true, academicSessionId: true, className: true, sectionName: true },
        })
      : [];
    const beds = await tx.hostelBed.findMany({
      where: { schoolId: s.schoolId, roomId: { in: roomIds } },
      orderBy: { code: "asc" },
    });
    const buildings = await tx.hostelBuilding.findMany({
      where: {
        schoolId: s.schoolId,
        hostelId: { in: hostelIds },
        ...(access.restricted
          ? {
              OR: access.assignments.map((a) => ({
                hostelId: a.hostelId,
                ...(a.buildingId ? { id: a.buildingId } : {}),
              })),
            }
          : {}),
      },
    });
    const floors = await tx.hostelFloor.findMany({
      where: {
        schoolId: s.schoolId,
        hostelId: { in: hostelIds },
        ...(access.restricted
          ? {
              OR: access.assignments.map((a) => ({
                hostelId: a.hostelId,
                ...(a.buildingId ? { buildingId: a.buildingId } : {}),
                ...(a.floorId ? { id: a.floorId } : {}),
              })),
            }
          : {}),
      },
      orderBy: { sortOrder: "asc" },
    });
    const leaves = permissions.includes("hostel.manage_residents")
      ? await tx.hostelLeaveRequest.findMany({
          where: { schoolId: s.schoolId, allocationId: { in: allocations.map((a) => a.id) } },
          orderBy: { departureAt: "desc" },
          take: 200,
        })
      : [];
    const passes = leaves.length
      ? await tx.hostelGatePass.findMany({
          where: { schoolId: s.schoolId, leaveRequestId: { in: leaves.map((l) => l.id) } },
          orderBy: { createdAt: "desc" },
          take: 200,
        })
      : [];
    const observations = permissions.includes("hostel.mark_attendance")
      ? await tx.hostelSessionObservation.findMany({
          where: {
            schoolId: s.schoolId,
            allocationId: { in: allocations.map((a) => a.id) },
            attendanceDate: date,
            ...(input.session ? { session: input.session } : {}),
          },
        })
      : [];
    const staffAssignments = await tx.hostelStaffAssignment.findMany({
      where: { schoolId: s.schoolId, hostelId: { in: hostelIds }, active: true },
    });
    const guardianRelationships = permissions.includes("hostel.manage_residents")
      ? await tx.studentGuardianRelationship.findMany({
          where: {
            schoolId: s.schoolId,
            studentId: { in: allocations.map((a) => a.studentId) },
            status: "ACTIVE",
            verifiedAt: { not: null },
          },
          select: {
            id: true,
            studentId: true,
            relationshipType: true,
            isPrimaryContact: true,
            isAuthorizedPickup: true,
            guardian: { select: { fullName: true, phone: true } },
          },
        })
      : [];
    const wholeHostels = access.restricted
      ? access.assignments.filter((a) => !a.buildingId && !a.floorId).map((a) => a.hostelId)
      : hostelIds;
    const allowedKinds = Object.entries(hostelRecordPermissions)
      .filter(([, p]) => permissions.includes(p))
      .map(([k]) => k);
    const recordWhere: Prisma.HostelWorkspaceRecordWhereInput = {
      schoolId: s.schoolId,
      hostelId: { in: hostelIds },
      kind: { in: input.kind ? allowedKinds.filter((k) => k === input.kind) : allowedKinds },
      AND: [
        { OR: [{ roomId: { in: roomIds } }, { roomId: null, hostelId: { in: wholeHostels } }] },
        ...(access.restricted ? [{ independentReview: false }] : []),
        ...(permissions.includes("hostel.manage_sensitive")
          ? []
          : [{ OR: [{ confidential: false }, { kind: "COMPLAINT" }] }]),
      ],
      ...(input.status ? { status: input.status } : {}),
      ...(input.search ? { title: { contains: input.search, mode: "insensitive" } } : {}),
    };
    const records = await tx.hostelWorkspaceRecord.findMany({
      where: recordWhere,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: input.limit + 1,
      ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
    });
    const totalRecords = await tx.hostelWorkspaceRecord.count({ where: recordWhere });
    const page = records.slice(0, input.limit);
    const events = page.length
      ? await tx.hostelWorkspaceEvent.findMany({
          where: { schoolId: s.schoolId, recordId: { in: page.map((r) => r.id) } },
          orderBy: { createdAt: "asc" },
          take: 1000,
        })
      : [];
    const checkedIn = await tx.hostelWorkspaceRecord.findMany({
      where: {
        schoolId: s.schoolId,
        allocationId: { in: allocations.map((a) => a.id) },
        kind: "CHECK_IN",
        status: "COMPLETED",
      },
      select: { allocationId: true },
    });

    // Staff directory with HR attendance & leave context
    const staffUserIds = [...new Set(staffAssignments.map((a) => a.userId))];
    const staffLinks = staffUserIds.length
      ? await tx.employeeAccountLink.findMany({
          where: { schoolId: s.schoolId, userId: { in: staffUserIds }, status: "ACTIVE" },
          include: {
            employee: {
              select: {
                id: true,
                employeeCode: true,
                displayName: true,
                personalPhone: true,
                currentDesignation: { select: { name: true } },
              },
            },
          },
        })
      : [];
    const staffEmployeeIds = staffLinks.map((l) => l.employee.id);
    const todayDateOnly = day(new Date().toISOString().slice(0, 10));
    const [staffAttendanceToday, staffApprovedLeaves] = staffEmployeeIds.length
      ? await Promise.all([
          tx.employeeDailyAttendance.findMany({
            where: {
              schoolId: s.schoolId,
              employeeId: { in: staffEmployeeIds },
              attendanceDate: todayDateOnly,
            },
            select: { employeeId: true, status: true },
          }),
          tx.leaveApplication.findMany({
            where: {
              schoolId: s.schoolId,
              employeeId: { in: staffEmployeeIds },
              status: "APPROVED",
              startDate: { lte: todayDateOnly },
              endDate: { gte: todayDateOnly },
            },
            select: { employeeId: true },
          }),
        ])
      : [[], []];

    const staffDirectory = staffAssignments.map((assignment) => {
      const link = staffLinks.find((l) => l.userId === assignment.userId);
      const emp = link?.employee;
      const att = emp ? staffAttendanceToday.find((a) => a.employeeId === emp.id) : null;
      const onLeave = emp ? staffApprovedLeaves.some((l) => l.employeeId === emp.id) : false;
      return {
        userId: assignment.userId,
        employeeId: emp?.id ?? null,
        employeeCode: emp?.employeeCode ?? null,
        displayName: emp?.displayName ?? `Staff ${assignment.userId.slice(0, 8)}`,
        designation: emp?.currentDesignation?.name ?? null,
        phone: emp?.personalPhone ?? null,
        hostelId: assignment.hostelId,
        buildingId: assignment.buildingId,
        floorId: assignment.floorId,
        attendanceToday: att?.status ?? (onLeave ? "ON_LEAVE" : null),
        onApprovedLeave: onLeave,
      };
    });

    // Warden & school branding profile + personal HR summary
    const [schoolRow, branchRow, currentSessionRow, selfEmpLink] = await Promise.all([
      tx.school.findFirst({
        where: { id: s.schoolId },
        select: {
          name: true,
          schoolCode: true,
          profile: { select: { legalName: true, logoAssetId: true } },
        },
      }),
      selectedHostel?.branchId || s.branchId
        ? tx.branch.findFirst({
            where: { id: (selectedHostel?.branchId ?? s.branchId)!, schoolId: s.schoolId },
            select: { name: true },
          })
        : Promise.resolve(null),
      tx.academicSession.findFirst({
        where: { schoolId: s.schoolId, isCurrent: true },
        select: { name: true },
      }),
      tx.employeeAccountLink.findFirst({
        where: { schoolId: s.schoolId, userId: s.actor.userId, status: "ACTIVE" },
        include: {
          employee: {
            select: {
              id: true,
              employeeCode: true,
              displayName: true,
              photoAssetId: true,
            },
          },
        },
      }),
    ]);

    const selfEmployee = selfEmpLink?.employee ?? null;
    const [selfAttendance, selfLeaveBalances] = selfEmployee
      ? await Promise.all([
          tx.employeeDailyAttendance.findFirst({
            where: {
              schoolId: s.schoolId,
              employeeId: selfEmployee.id,
              attendanceDate: todayDateOnly,
            },
            select: { status: true, firstCheckInAt: true, lastCheckOutAt: true },
          }),
          tx.leaveBalance.findMany({
            where: { schoolId: s.schoolId, employeeId: selfEmployee.id },
            include: { leaveType: { select: { code: true, name: true } } },
            take: 10,
          }),
        ])
      : [null, []];

    const wardenProfile = {
      employeeId: selfEmployee?.id ?? null,
      employeeCode: selfEmployee?.employeeCode ?? null,
      displayName: selfEmployee?.displayName ?? "Hostel Warden",
      photoAssetId: selfEmployee?.photoAssetId ?? null,
      schoolName: schoolRow?.name ?? "School",
      schoolShortName: schoolRow?.profile?.legalName ?? null,
      schoolCode: schoolRow?.schoolCode ?? "",
      schoolLogoUrl: schoolRow?.profile?.logoAssetId
        ? `/api/v1/school/files/${schoolRow.profile.logoAssetId}`
        : null,
      branchName: branchRow?.name ?? null,
      academicSessionName: currentSessionRow?.name ?? null,
    };

    // Attendance history summary (last 14 days for selected hostel)
    const twoWeeksAgo = new Date(date.getTime() - 13 * 86_400_000);
    const historyObs = permissions.includes("hostel.mark_attendance") && hostelIds.length
      ? await tx.hostelSessionObservation.findMany({
          where: {
            schoolId: s.schoolId,
            hostelId: { in: hostelIds },
            attendanceDate: { gte: twoWeeksAgo, lte: date },
          },
          select: { attendanceDate: true, session: true, status: true, locked: true },
          take: 2000,
        })
      : [];
    const historyBuckets = new Map<
      string,
      {
        date: string;
        session: string;
        total: number;
        present: number;
        absent: number;
        onLeave: number;
        outpass: number;
        pending: number;
        locked: boolean;
      }
    >();
    for (const row of historyObs) {
      const d = row.attendanceDate.toISOString().slice(0, 10);
      const key = `${d}:${row.session}`;
      const bucket = historyBuckets.get(key) ?? {
        date: d,
        session: row.session,
        total: 0,
        present: 0,
        absent: 0,
        onLeave: 0,
        outpass: 0,
        pending: 0,
        locked: false,
      };
      bucket.total += 1;
      if (row.status === "PRESENT") bucket.present += 1;
      else if (row.status === "ABSENT") bucket.absent += 1;
      else if (row.status === "ON_LEAVE") bucket.onLeave += 1;
      else if (row.status === "OUTPASS_ACTIVE") bucket.outpass += 1;
      else bucket.pending += 1;
      if (row.locked) bucket.locked = true;
      historyBuckets.set(key, bucket);
    }
    const attendanceHistory = [...historyBuckets.values()].sort((a, b) =>
      `${b.date}:${b.session}`.localeCompare(`${a.date}:${a.session}`),
    );

    // Hostel in-app notifications for signed-in staff
    const hostelNotifications = await tx.schoolNotification.findMany({
      where: { schoolId: s.schoolId, recipientUserId: s.actor.userId, category: "hostel" },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: {
        id: true,
        category: true,
        severity: true,
        title: true,
        body: true,
        createdAt: true,
        readAt: true,
        actionHref: true,
        entityId: true,
      },
    });

    // Compute accurate Today Summary, Important Alerts & Mess Summary
    const now = new Date();
    const activeSession = input.session || "NIGHT";
    const activeLeaveIds = new Set(
      leaves
        .filter(
          (l) =>
            l.status === "APPROVED" &&
            l.guardianAuthorizedAt &&
            l.departureAt <= now &&
            l.returnBy > now,
        )
        .map((l) => l.allocationId),
    );
    const releasedPasses = passes.filter((p) => p.status === "RELEASED");
    const activeOutpassLeaveIds = new Set(releasedPasses.map((p) => p.leaveRequestId));
    const activeOutpassAllocIds = new Set(
      leaves.filter((l) => activeOutpassLeaveIds.has(l.id)).map((l) => l.allocationId),
    );
    const overduePasses = releasedPasses.filter((p) => p.validUntil < now);
    const overdueAllocIds = new Set(
      leaves
        .filter((l) => overduePasses.some((p) => p.leaveRequestId === l.id))
        .map((l) => l.allocationId),
    );
    const returnedTodayCount = passes.filter(
      (p) => p.status === "RETURNED" && p.returnedAt && p.returnedAt.toISOString().slice(0, 10) === date.toISOString().slice(0, 10),
    ).length;

    let confirmedPresent = 0;
    let onApprovedLeave = 0;
    let activeOutpass = 0;
    let unresolvedAbsences = 0;
    let pendingAttendance = 0;
    for (const a of allocations) {
      const obs = observations.find((o) => o.allocationId === a.id && o.session === activeSession);
      const state = computeStudentPresenceState({
        observationStatus: obs?.status,
        hasActiveLeave: activeLeaveIds.has(a.id),
        hasActiveOutpass: activeOutpassAllocIds.has(a.id),
        hasOverdueReturn: overdueAllocIds.has(a.id),
      });
      if (state === "PRESENT") confirmedPresent += 1;
      else if (state === "ON_LEAVE") onApprovedLeave += 1;
      else if (state === "OUTPASS_ACTIVE") activeOutpass += 1;
      else if (state === "EXCEPTION") unresolvedAbsences += 1;
      else pendingAttendance += 1;
    }

    const canManageSensitive = permissions.includes("hostel.manage_sensitive");
    const openRecords = await tx.hostelWorkspaceRecord.findMany({
      where: {
        schoolId: s.schoolId,
        hostelId: { in: hostelIds },
        status: { notIn: ["CLOSED", "COMPLETED", "RESOLVED", "REJECTED", "CLEARED", "CHECKED_OUT", "RETURNED"] },
        ...(canManageSensitive
          ? {}
          : {
              kind: { notIn: ["WELFARE", "MEDICAL"] },
              OR: [{ confidential: false }, { kind: "COMPLAINT" }],
            }),
      },
      select: { id: true, kind: true, status: true, priority: true, assignedUserId: true },
      take: 300,
    });

    const pendingLeaves = leaves.filter((l) => l.status === "PENDING").length;
    const pendingParentConsent = leaves.filter((l) => l.status === "PENDING" && !l.guardianAuthorizedAt).length;
    const pendingOutpassesToIssue = leaves.filter(
      (l) => l.status === "APPROVED" && !passes.some((p) => p.leaveRequestId === l.id),
    ).length;
    const unverifiedVisitors = openRecords.filter((r) => r.kind === "VISITOR" && r.status === "SUBMITTED").length;
    const urgentMaintenance = openRecords.filter((r) => r.kind === "MAINTENANCE" && ["HIGH", "URGENT"].includes(r.priority)).length;
    const openComplaints = openRecords.filter((r) => r.kind === "COMPLAINT").length;
    const criticalComplaints = openRecords.filter((r) => r.kind === "COMPLAINT" && ["HIGH", "URGENT"].includes(r.priority)).length;
    const activeEmergencies = openRecords.filter((r) => r.kind === "EMERGENCY").length;
    const pendingWelfare = canManageSensitive
      ? openRecords.filter((r) => ["WELFARE", "MEDICAL"].includes(r.kind)).length
      : 0;
    const pendingInspections = openRecords.filter((r) => r.kind === "INSPECTION").length;
    const pendingExceptions = openRecords.filter((r) => r.kind === "EXCEPTION").length;
    const pendingMaintenance = openRecords.filter((r) => r.kind === "MAINTENANCE").length;
    const pendingVisitors = openRecords.filter((r) => r.kind === "VISITOR").length;
    const pendingTransfers = openRecords.filter((r) => r.kind === "TRANSFER").length;
    const roomsUnderMaintenance = rooms.filter((r) => r.status !== "ACTIVE").length;

    const capacityConflicts = rooms.filter(
      (r) => allocations.filter((a) => a.roomId === r.id).length > r.approvedOccupancy,
    ).length;

    const importantAlerts: HostelAlertItem[] = [];
    if (activeEmergencies > 0) {
      importantAlerts.push({
        id: "alert-emergency",
        code: "EMERGENCY_ACTIVE",
        severity: "CRITICAL",
        titleEn: "Active Emergency Report",
        titleHi: "सक्रिय आपातकाल रिपोर्ट",
        detailEn: `${activeEmergencies} active emergency alert(s) require immediate verification.`,
        detailHi: `${activeEmergencies} सक्रिय आपातकाल सूचनाओं की तुरंत जाँच आवश्यक है।`,
        targetTab: "more",
        targetScreen: "/(roles)/hostel-emergency",
        count: activeEmergencies,
      });
    }
    if (overduePasses.length > 0) {
      importantAlerts.push({
        id: "alert-overdue",
        code: "OVERDUE_RETURN",
        severity: "CRITICAL",
        titleEn: "Student Return Overdue",
        titleHi: "विद्यार्थी वापसी में देरी",
        detailEn: `${overduePasses.length} resident(s) have not returned within outpass validity.`,
        detailHi: `${overduePasses.length} विद्यार्थी निर्धारित समय पर वापस नहीं लौटे हैं।`,
        targetTab: "attendance",
        targetScreen: "/(roles)/hostel-exceptions",
        filterKey: "OVERDUE",
        count: overduePasses.length,
      });
    }
    if (unresolvedAbsences > 0 || pendingExceptions > 0) {
      importantAlerts.push({
        id: "alert-absence",
        code: "ATTENDANCE_EXCEPTION",
        severity: "HIGH",
        titleEn: "Unresolved Attendance Exceptions",
        titleHi: "अनसुलझे उपस्थिति अपवाद",
        detailEn: `${unresolvedAbsences + pendingExceptions} resident exception(s) require follow-up.`,
        detailHi: `${unresolvedAbsences + pendingExceptions} उपस्थिति अपवादों पर अनुवर्ती आवश्यक है।`,
        targetTab: "attendance",
        targetScreen: "/(roles)/hostel-exceptions",
        count: unresolvedAbsences + pendingExceptions,
      });
    }
    if (pendingAttendance > 0) {
      importantAlerts.push({
        id: "alert-missing-rollcall",
        code: "MISSING_ATTENDANCE",
        severity: "MEDIUM",
        titleEn: `${activeSession} Attendance Pending`,
        titleHi: "उपस्थिति दर्ज करना बाकी",
        detailEn: `${pendingAttendance} resident(s) pending verification for ${activeSession.toLowerCase()} roll call.`,
        detailHi: `${pendingAttendance} निवासियों की उपस्थिति अभी दर्ज नहीं हुई है।`,
        targetTab: "attendance",
        targetScreen: "/(roles)/hostel-night-rollcall",
        count: pendingAttendance,
      });
    }
    if (unverifiedVisitors > 0) {
      importantAlerts.push({
        id: "alert-visitor",
        code: "UNVERIFIED_VISITOR",
        severity: "MEDIUM",
        titleEn: "Unverified Visitors Awaiting Check-in",
        titleHi: "असत्यापित आगंतुक प्रतीक्षित",
        detailEn: `${unverifiedVisitors} visitor request(s) require identity check.`,
        detailHi: `${unverifiedVisitors} आगंतुक अनुरोध पहचान सत्यापन की प्रतीक्षा में हैं।`,
        targetTab: "requests",
        targetScreen: "/(roles)/hostel-visitors",
        count: unverifiedVisitors,
      });
    }
    if (pendingParentConsent > 0) {
      importantAlerts.push({
        id: "alert-parent-consent",
        code: "PENDING_GUARDIAN_CONSENT",
        severity: "INFO",
        titleEn: "Pending Guardian Confirmations",
        titleHi: "अभिभावक सहमति लंबित",
        detailEn: `${pendingParentConsent} leave request(s) awaiting parent consent.`,
        detailHi: `${pendingParentConsent} छुट्टी अनुरोध अभिभावक सहमति की प्रतीक्षा में हैं।`,
        targetTab: "requests",
        targetScreen: "/(roles)/hostel-requests",
        count: pendingParentConsent,
      });
    }
    if (capacityConflicts > 0) {
      importantAlerts.push({
        id: "alert-capacity",
        code: "CAPACITY_CONFLICT",
        severity: "HIGH",
        titleEn: "Room Capacity Conflict",
        titleHi: "कमरा क्षमता विवाद",
        detailEn: `${capacityConflicts} room(s) exceed approved occupancy.`,
        detailHi: `${capacityConflicts} कमरों में स्वीकृत क्षमता से अधिक आवंटन है।`,
        targetTab: "hostel",
        targetScreen: "/(roles)/hostel-rooms",
        count: capacityConflicts,
      });
    }
    if (urgentMaintenance > 0) {
      importantAlerts.push({
        id: "alert-maintenance",
        code: "URGENT_MAINTENANCE",
        severity: "HIGH",
        titleEn: "Urgent Maintenance Issues",
        titleHi: "अत्यावश्यक रखरखाव समस्याएँ",
        detailEn: `${urgentMaintenance} urgent repair ticket(s) open.`,
        detailHi: `${urgentMaintenance} अत्यावश्यक मरम्मत टिकट खुले हैं।`,
        targetTab: "requests",
        targetScreen: "/(roles)/hostel-maintenance",
        count: urgentMaintenance,
      });
    }
    if (pendingWelfare > 0) {
      importantAlerts.push({
        id: "alert-welfare",
        code: "PENDING_WELFARE",
        severity: "MEDIUM",
        titleEn: "Pending Welfare Follow-ups",
        titleHi: "कल्याण अनुवर्ती लंबित",
        detailEn: `${pendingWelfare} authorized welfare follow-up(s) active.`,
        detailHi: `${pendingWelfare} विद्यार्थी कल्याण अनुवर्ती सक्रिय हैं।`,
        targetTab: "more",
        targetScreen: "/(roles)/hostel-welfare",
        count: pendingWelfare,
      });
    }
    if (criticalComplaints > 0) {
      importantAlerts.push({
        id: "alert-complaints",
        code: "CRITICAL_COMPLAINT",
        severity: "HIGH",
        titleEn: "Unresolved Critical Complaints",
        titleHi: "गंभीर शिकायतें लंबित",
        detailEn: `${criticalComplaints} high/urgent complaint(s) require action.`,
        detailHi: `${criticalComplaints} गंभीर शिकायतों पर कार्रवाई बाकी है।`,
        targetTab: "requests",
        targetScreen: "/(roles)/hostel-complaints",
        count: criticalComplaints,
      });
    }

    const messExclusions = openRecords.filter((r) => r.kind === "MESS_ENROLLMENT" && r.status === "SUBMITTED").length;
    const messForecast = computeMessMealForecast({
      totalEnrolledStudents: allocations.length,
      studentsOnApprovedLeave: onApprovedLeave,
      studentsOnActiveOutpass: activeOutpass,
      temporaryExclusions: messExclusions,
    });
    const pendingMessComplaints = openRecords.filter(
      (r) => r.kind === "COMPLAINT",
    ).length;

    const studentDetails = allocations.map((a) => {
      const st = students.find((row) => row.id === a.studentId);
      const enr = currentEnrollments.find(
        (e) => e.studentId === a.studentId && e.academicSessionId === a.academicSessionId,
      );
      const guardians = guardianRelationships
        .filter((g) => g.studentId === a.studentId)
        .map((g) => ({
          relationshipId: g.id,
          fullName: g.guardian.fullName,
          relationshipType: g.relationshipType,
          phone: g.guardian.phone ?? null,
          isPrimary: g.isPrimaryContact,
          isAuthorizedPickup: g.isAuthorizedPickup,
        }));
      return {
        studentId: a.studentId,
        firstName: st?.firstName ?? "",
        lastName: st?.lastName ?? "",
        displayName: st?.preferredDisplayName ?? `${st?.firstName ?? ""} ${st?.lastName ?? ""}`.trim(),
        admissionNumber: st?.admissionNumber ?? "",
        className: enr?.className ?? null,
        sectionName: enr?.sectionName ?? null,
        gender: st?.gender ?? null,
        photoAssetId: st?.photoAssetId ?? null,
        guardians,
      };
    });

    return {
      hostels: access.hostels,
      rooms,
      buildings,
      floors,
      beds,
      allocations: allocations.map((a) => ({
        ...a,
        student: students.find((st) => st.id === a.studentId),
        checkedIn: checkedIn.some((c) => c.allocationId === a.id),
      })),
      leaves,
      passes,
      observations,
      records: page,
      events,
      permissions,
      occupancy: hostelOccupancy(beds),
      totalRecords,
      nextCursor: records.length > input.limit ? page.at(-1)!.id : null,
      asOf: new Date().toISOString(),
      assignments: staffAssignments,
      guardians: guardianRelationships
        .filter((g) => g.isAuthorizedPickup)
        .map((g) => ({
          id: g.id,
          studentId: g.studentId,
          name: g.guardian.fullName,
        })),
      wardenProfile,
      staffDirectory,
      studentDetails,
      todaySummary: {
        totalResidents: allocations.length,
        totalBuildings: buildings.length,
        totalFloors: floors.length,
        totalRooms: rooms.length,
        roomsUnderMaintenance,
        confirmedPresent,
        onApprovedLeave,
        activeOutpass,
        temporarilyOutside: releasedPasses.length,
        returnedToday: returnedTodayCount,
        expectedArrivals: allocations.filter((a) => !checkedIn.some((c) => c.allocationId === a.id)).length,
        pendingAttendance,
        unresolvedAbsences,
        requiringFollowUp: overduePasses.length + unresolvedAbsences + pendingExceptions,
        pendingLeaves,
        pendingParentConsent,
        pendingOutpassesToIssue,
        pendingTransfers,
        pendingVisitors,
        pendingMaintenance,
        openComplaints,
        pendingInspections,
      },
      importantAlerts,
      messSummary: {
        enrolledCount: allocations.length,
        approvedLeaveCount: onApprovedLeave,
        activeOutpassCount: activeOutpass,
        temporaryExclusions: messExclusions,
        expectedMealCount: messForecast.expectedMealCount,
        pendingMessComplaints,
      },
      attendanceHistory,
      hostelNotifications: hostelNotifications.map((n) => ({
        ...n,
        createdAt: n.createdAt.toISOString(),
        readAt: n.readAt ? n.readAt.toISOString() : null,
      })),
      employeeSelfSummary: selfEmployee
        ? {
            attendanceToday: selfAttendance?.status ?? null,
            firstCheckInAt: selfAttendance?.firstCheckInAt?.toISOString() ?? null,
            lastCheckOutAt: selfAttendance?.lastCheckOutAt?.toISOString() ?? null,
            leaveBalances: selfLeaveBalances.map((lb) => ({
              id: lb.id,
              code: lb.leaveType.code,
              name: lb.leaveType.name,
              availableDays: Math.round(lb.availableHundredths / 10) / 10,
            })),
            pendingTasksCount: openRecords.filter((r) => r.assignedUserId === s.actor.userId).length,
          }
        : null,
    };
  });
}

export async function createHostelWorkspaceRecord(raw: unknown) {
  const input = hostelRecordSchema.parse(raw);
  const key = hostelRecordPermissions[input.kind];
  if (["CHECK_IN", "CHECKOUT", "TRANSFER"].includes(input.kind))
    fail("Use the dedicated resident workflow.", "WORKFLOW_REQUIRED", 400);
  return runOperationsTransaction(key, async (tx, s) => {
    const access = await assertHostelAccess(
      tx,
      s,
      key,
      input.hostelId,
      input.roomId,
      !input.roomId,
    );
    if (input.concernsAssignedWarden && input.kind !== "COMPLAINT")
      fail("Independent review applies to complaints.", "VALIDATION_ERROR", 400);
    if (input.confidential && !sensitiveHostelKinds.includes(input.kind))
      fail("Use a restricted record type for sensitive information.", "VALIDATION_ERROR", 400);
    const prior = await receipt(tx, s, input.idempotencyKey, input);
    if (prior) return prior;
    if (
      input.studentId &&
      !(await tx.hostelAllocation.findFirst({
        where: {
          schoolId: s.schoolId,
          hostelId: input.hostelId,
          studentId: input.studentId,
          roomId: input.roomId ?? { in: access.roomIds },
          status: "ACTIVE",
        },
      }))
    )
      fail("Student is not an assigned resident.", "STUDENT_OUTSIDE_HOSTEL", 403);
    if (input.allocationId) {
      const a = await resident(tx, s, input.allocationId, key);
      if (
        a.hostelId !== input.hostelId ||
        (input.studentId && a.studentId !== input.studentId) ||
        (input.roomId && a.roomId !== input.roomId)
      )
        fail("Resident does not match this record.");
    }
    if (input.assignedUserId) await assertAssignee(tx, s, input.hostelId, input.assignedUserId);
    if (input.attachments.length) await validateAttachments(tx, s, input.attachments);
    if (["MEAL", "MENU"].includes(input.kind) && (!input.data.date || !input.data.meal))
      fail("Meal date and meal type are required.", "VALIDATION_ERROR", 400);
    if (input.kind === "MEAL" && input.data.count === undefined)
      fail("Recorded served count is required.", "VALIDATION_ERROR", 400);
    if (
      ["DISCIPLINE", "WELFARE", "MEDICAL", "MESS_ENROLLMENT"].includes(input.kind) &&
      !input.studentId
    )
      fail("Select a resident.", "VALIDATION_ERROR", 400);
    if (input.kind === "HANDOVER" && !input.assignedUserId)
      fail("Select the receiving staff member.", "VALIDATION_ERROR", 400);
    if (input.kind === "VISITOR" && (!input.dueAt || new Date(input.dueAt) <= new Date()))
      fail("A future expected checkout time is required.", "VALIDATION_ERROR", 400);
    if (input.kind === "INVENTORY")
      fail(
        "Use central inventory requests to preserve the stock ledger.",
        "INVENTORY_WORKFLOW_REQUIRED",
        400,
      );
    const snapshot =
      input.kind === "HANDOVER"
        ? await tx.hostelWorkspaceRecord.findMany({
            where: {
              schoolId: s.schoolId,
              hostelId: input.hostelId,
              status: { notIn: ["CLOSED", "COMPLETED", "RESOLVED", "REJECTED"] },
              confidential: false,
            },
            select: { id: true, kind: true, status: true },
          })
        : undefined;
    const record = await tx.hostelWorkspaceRecord.create({
      data: {
        schoolId: s.schoolId,
        hostelId: input.hostelId,
        roomId: input.roomId,
        studentId: input.studentId,
        allocationId: input.allocationId,
        kind: input.kind,
        title: input.title,
        priority: input.priority,
        confidential: input.confidential || sensitiveHostelKinds.includes(input.kind),
        independentReview: input.concernsAssignedWarden,
        assignedUserId: input.assignedUserId,
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
        payload: json({ request: input, snapshot, notificationStatus: "NOT_SENT" }),
        idempotencyKey: input.idempotencyKey,
        actorUserId: s.actor.userId,
      },
    });
    await audit(tx, s, "HOSTEL_" + input.kind + "_CREATED", record.id);
    const immediateEscalation =
      input.kind === "EMERGENCY" || (input.kind === "COMPLAINT" && input.concernsAssignedWarden);
    const assignedDuty =
      (input.kind === "DUTY" || input.kind === "HANDOVER") && input.assignedUserId;
    const isStaffNotice = input.kind === "NOTICE" || input.kind === "WELFARE";
    if (immediateEscalation || assignedDuty || isStaffNotice) {
      const noticeStaffIds = isStaffNotice
        ? (
            await tx.hostelStaffAssignment.findMany({
              where: { schoolId: s.schoolId, hostelId: input.hostelId, active: true },
              select: { userId: true },
            })
          ).map((a) => a.userId)
        : [];
      const queued = await queueHostelInAppNotice(tx, {
        schoolId: s.schoolId,
        branchId: access.hostels.find((hostel) => hostel.id === input.hostelId)!.branchId,
        entityId: record.id,
        event: input.kind.toLowerCase(),
        audience: immediateEscalation ? "administrators" : "staff",
        userIds: assignedDuty ? [assignedDuty] : noticeStaffIds,
        urgent: input.kind === "EMERGENCY",
      });
      if (queued > 0)
        return tx.hostelWorkspaceRecord.update({
          where: { id: record.id },
          data: {
            payload: json({ request: input, snapshot, notificationStatus: "IN_APP_QUEUED" }),
          },
        });
    }
    return record;
  });
}

async function assertAssignee(
  tx: Tx,
  s: OperationsTransactionScope,
  hostelId: string,
  userId: string,
) {
  const staff = await tx.hostelStaffAssignment.findFirst({
    where: { schoolId: s.schoolId, hostelId, userId, active: true },
  });
  if (!staff) fail("Select a currently assigned hostel employee.", "ASSIGNEE_INVALID", 400);
}
async function validateAttachments(tx: Tx, s: OperationsTransactionScope, ids: string[]) {
  // Document access is checked through the authenticated document service; raw object URLs are never accepted.
  const docs = await tx.studentDocument.findMany({
    where: { schoolId: s.schoolId, id: { in: ids }, uploadedByUserId: s.actor.userId },
    select: { id: true },
  });
  if (docs.length !== new Set(ids).size)
    fail("An attachment is not an authorized uploaded document.", "DOCUMENT_FORBIDDEN", 403);
}

export async function updateHostelWorkspaceRecord(raw: unknown) {
  const input = hostelRecordDecisionSchema.parse(raw);
  return runOperationsTransaction("hostel.view", async (tx, s) => {
    await lockOperationsIdempotencyKey(tx, s, input.idempotencyKey);
    await tx.$queryRaw`SELECT id FROM hostel_workspace_records WHERE id = ${input.id}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const record = await tx.hostelWorkspaceRecord.findFirst({
      where: { id: input.id, schoolId: s.schoolId },
    });
    if (!record) return fail("Hostel record not found.", "NOT_FOUND", 404);
    const key = hostelRecordPermissions[record.kind as HostelRecordKind];
    if (!key || ["CHECK_IN", "CHECKOUT", "TRANSFER"].includes(record.kind))
      fail("Use the dedicated workflow.", "WORKFLOW_REQUIRED", 400);
    await permission(tx, s, key);
    const access = await assertHostelAccess(
      tx,
      s,
      key,
      record.hostelId,
      record.roomId,
      !record.roomId,
    );
    if (record.confidential && record.kind !== "COMPLAINT")
      await permission(tx, s, "hostel.manage_sensitive");
    if (record.independentReview && access.restricted)
      fail("Independent management review is required.", "INDEPENDENT_REVIEW_REQUIRED", 403);
    const prior = await tx.hostelWorkspaceEvent.findUnique({
      where: {
        schoolId_idempotencyKey: { schoolId: s.schoolId, idempotencyKey: input.idempotencyKey },
      },
    });
    if (prior) {
      if (prior.actorUserId !== s.actor.userId || !isDeepStrictEqual(prior.payload, json(input)))
        fail("Request key conflict.", "IDEMPOTENCY_CONFLICT");
      return record;
    }
    if (record.version !== input.expectedVersion)
      fail("Record changed. Refresh before saving.", "VERSION_CONFLICT");
    if (
      record.kind === "HANDOVER" &&
      input.action === "ACKNOWLEDGE" &&
      record.assignedUserId !== s.actor.userId
    )
      fail("Only the receiving employee can acknowledge handover.", "RECEIVER_REQUIRED", 403);
    if (record.kind === "VISITOR" && input.action === "CHECK_IN") {
      if (input.identityVerified !== true)
        fail("Visitor identity verification is required.", "IDENTITY_REQUIRED");
      if (record.dueAt && record.dueAt <= new Date())
        fail("The visitor authorization has expired.", "VISITOR_EXPIRED");
    }
    if (input.action === "ASSIGN" && !input.assignedUserId)
      fail("Select the assigned employee.", "VALIDATION_ERROR", 400);
    if (input.assignedUserId) await assertAssignee(tx, s, record.hostelId, input.assignedUserId);
    let status: string;
    try {
      status = nextHostelRecordStatus(record.kind as HostelRecordKind, record.status, input.action);
    } catch (e) {
      return fail((e as Error).message);
    }
    if (input.action === "CLEAR_ROOM") {
      await permission(tx, s, "hostel.manage_rooms");
      if (!record.roomId) fail("Select a room before clearance.");
      await tx.hostelRoom.update({ where: { id: record.roomId! }, data: { status: "ACTIVE" } });
    }
    await tx.hostelWorkspaceEvent.create({
      data: {
        schoolId: s.schoolId,
        recordId: record.id,
        actorUserId: s.actor.userId,
        action: input.action,
        idempotencyKey: input.idempotencyKey,
        payload: json(input),
      },
    });
    const updated = await tx.hostelWorkspaceRecord.update({
      where: { id: record.id },
      data: {
        status,
        version: { increment: 1 },
        ...(input.assignedUserId ? { assignedUserId: input.assignedUserId } : {}),
      },
    });
    await audit(tx, s, "HOSTEL_" + input.action, record.id);
    return updated;
  });
}

export async function saveHostelSession(raw: unknown) {
  const input = hostelSessionSchema.parse(raw);
  return runOperationsTransaction("hostel.mark_attendance", async (tx, s) => {
    await assertHostelAccess(tx, s, "hostel.mark_attendance", input.hostelId);
    const prior = await receipt(tx, s, input.idempotencyKey, input);
    if (prior) return prior;
    const date = day(input.date);
    if (date > new Date()) fail("Attendance cannot be recorded for a future date.");
    for (const observation of [...input.observations].sort((a, b) =>
      a.allocationId.localeCompare(b.allocationId),
    )) {
      const a = await resident(tx, s, observation.allocationId, "hostel.mark_attendance");
      if (
        a.hostelId !== input.hostelId ||
        a.effectiveFrom > date ||
        (a.effectiveUntil && a.effectiveUntil < date)
      )
        fail("Attendance falls outside this allocation.");
      await lockOperationsIdempotencyKey(
        tx,
        s,
        `attendance:${a.id}:${input.date}:${input.session}`,
      );
      const where = {
        schoolId_allocationId_attendanceDate_session: {
          schoolId: s.schoolId,
          allocationId: a.id,
          attendanceDate: date,
          session: input.session,
        },
      };
      const old = await tx.hostelSessionObservation.findUnique({ where });
      if (old?.locked)
        fail("Attendance is locked. Request an authorized correction.", "ATTENDANCE_LOCKED");
      if ((old?.version ?? 0) !== observation.expectedVersion)
        fail(
          "Attendance changed. Review the latest record before synchronizing.",
          "VERSION_CONFLICT",
        );
      if (["ON_LEAVE", "OUTPASS_ACTIVE"].includes(observation.status)) {
        const leave = await tx.hostelLeaveRequest.findFirst({
          where: {
            schoolId: s.schoolId,
            allocationId: a.id,
            status: "APPROVED",
            guardianAuthorizedAt: { not: null },
            departureAt: { lt: new Date(date.getTime() + 86400000) },
            returnBy: { gte: date },
          },
        });
        if (!leave) return fail("No approved leave exists for this attendance date.");
        if (
          observation.status === "OUTPASS_ACTIVE" &&
          !(await tx.hostelGatePass.findFirst({
            where: { schoolId: s.schoolId, leaveRequestId: leave.id, status: "RELEASED" },
          }))
        )
          fail("No physically released outpass exists.");
      }
      await tx.hostelSessionObservation.upsert({
        where,
        create: {
          schoolId: s.schoolId,
          hostelId: a.hostelId,
          allocationId: a.id,
          attendanceDate: date,
          session: input.session,
          status: observation.status,
          remarks: observation.remarks,
          actorUserId: s.actor.userId,
        },
        update: {
          status: observation.status,
          remarks: observation.remarks,
          actorUserId: s.actor.userId,
          version: { increment: 1 },
        },
      });
    }
    return saveReceipt(
      tx,
      s,
      {
        hostelId: input.hostelId,
        kind: "ATTENDANCE_BATCH",
        title: input.session + " attendance",
        idempotencyKey: input.idempotencyKey,
      },
      input,
      { count: input.observations.length },
    );
  });
}

export async function hostelResidentAction(action: string, raw: unknown) {
  const schema =
    action === "check-in"
      ? hostelCheckInSchema
      : action === "checkout"
        ? hostelCheckoutClearanceSchema
        : hostelTransferSchema;
  const input = schema.parse(raw);
  const key = action === "transfer" ? "hostel.assign_beds" : "hostel.manage_residents";
  return runOperationsTransaction(key, async (tx, s) => {
    const prior = await receipt(tx, s, input.idempotencyKey, input);
    if (prior) return prior;
    await tx.$queryRaw`SELECT id FROM hostel_allocations WHERE id = ${input.allocationId}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const a = await resident(tx, s, input.allocationId, key);
    const today = day(new Date().toISOString().slice(0, 10));
    if (a.effectiveFrom > today || (a.effectiveUntil && a.effectiveUntil < today))
      fail("Resident action must fall inside the active allocation dates.");
    const base = {
      hostelId: a.hostelId,
      roomId: a.roomId,
      allocationId: a.id,
      studentId: a.studentId,
      idempotencyKey: input.idempotencyKey,
    };
    if (action === "check-in") {
      const check = hostelCheckInSchema.parse(input);
      if (!check.documentsVerified || !check.roomConditionOk)
        fail("Complete document verification and room inspection before physical check-in.");
      if (
        await tx.hostelWorkspaceRecord.findFirst({
          where: {
            schoolId: s.schoolId,
            allocationId: a.id,
            kind: "CHECK_IN",
            status: "COMPLETED",
          },
        })
      )
        fail("Physical check-in is already recorded.");
      return saveReceipt(
        tx,
        s,
        { ...base, kind: "CHECK_IN", title: "Physical arrival confirmed" },
        input,
        { arrivedAt: new Date().toISOString() },
      );
    }
    if (action === "checkout") {
      const check = hostelCheckoutClearanceSchema.parse(input);
      if (
        !check.bedConditionOk ||
        !check.keysReturned ||
        !check.itemsReturned ||
        !check.messCleared
      )
        fail("Resolve room, key, inventory and mess clearances before closing occupancy.");
      const leaves = await tx.hostelLeaveRequest.findMany({
        where: { schoolId: s.schoolId, allocationId: a.id },
        select: { id: true },
      });
      if (
        await tx.hostelGatePass.findFirst({
          where: {
            schoolId: s.schoolId,
            leaveRequestId: { in: leaves.map((l) => l.id) },
            status: "RELEASED",
          },
        })
      )
        fail("Confirm the student's physical return and safeguarding handover first.");
      if (
        await tx.hostelWorkspaceRecord.findFirst({
          where: {
            schoolId: s.schoolId,
            allocationId: a.id,
            kind: "TRANSFER",
            status: "COMPLETED",
            payload: { path: ["request", "isTemporary"], equals: true },
          },
        })
      )
        fail("Return the temporary accommodation before permanent clearance.");
      await tx.hostelAllocation.update({
        where: { id: a.id },
        data: { status: "COMPLETED", effectiveUntil: today },
      });
      const future = await tx.hostelAllocation.findFirst({
        where: { schoolId: s.schoolId, bedId: a.bedId, status: "ACTIVE", effectiveFrom: { gt: today } },
        select: { id: true },
      });
      await tx.hostelBed.update({ where: { id: a.bedId }, data: { status: future ? "RESERVED" : "AVAILABLE" } });
      return saveReceipt(
        tx,
        s,
        { ...base, kind: "CHECKOUT", title: "Final hostel clearance" },
        input,
        {
          checkedOutAt: new Date().toISOString(),
          accountsCleared: check.accountsCleared,
          financialClearance: "REQUIRES_ACCOUNTS_REVIEW",
        },
      );
    }
    const transfer = hostelTransferSchema.parse(input);
    if (transfer.effectiveDate !== today.toISOString().slice(0, 10))
      fail(
        "Transfers are executed on their effective date. Submit future requests through the request register.",
      );
    if (
      transfer.isTemporary &&
      (!transfer.expectedReturnDate || transfer.expectedReturnDate <= transfer.effectiveDate)
    )
      fail("Temporary transfer requires a later return date.");
    if (a.bedId === transfer.targetBedId) fail("Select a different bed.");
    for (const id of [a.bedId, transfer.targetBedId].sort())
      await tx.$queryRaw`SELECT id FROM hostel_beds WHERE id = ${id}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const bed = await tx.hostelBed.findFirst({
      where: { id: transfer.targetBedId, schoolId: s.schoolId },
    });
    const room = bed
      ? await tx.hostelRoom.findFirst({ where: { id: bed.roomId, schoolId: s.schoolId } })
      : null;
    if (!bed || !room || bed.status !== "AVAILABLE" || room.status !== "ACTIVE")
      return fail("Target bed or room is unavailable.");
    await assertHostelAccess(tx, s, key, room.hostelId, room.id);
    if (room.hostelId !== a.hostelId)
      fail("A cross-hostel transfer requires a new authorized admission.");
    if (
      await tx.hostelAllocation.findFirst({
        where: {
          schoolId: s.schoolId,
          bedId: bed.id,
          status: "ACTIVE",
          OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: today } }],
        },
      })
    )
      fail("Target bed has an overlapping allocation.");
    if (
      (await tx.hostelAllocation.count({
        where: { schoolId: s.schoolId, roomId: room.id, status: "ACTIVE", id: { not: a.id } },
      })) >= room.approvedOccupancy
    )
      fail("Target room capacity would be exceeded.");
    if (
      await tx.hostelWorkspaceRecord.findFirst({
        where: {
          schoolId: s.schoolId,
          allocationId: a.id,
          kind: "TRANSFER",
          status: "COMPLETED",
          payload: { path: ["request", "isTemporary"], equals: true },
        },
      })
    )
      fail("Return the current temporary transfer first.");
    await tx.hostelAllocation.update({
      where: { id: a.id },
      data: { roomId: room.id, bedId: bed.id },
    });
    await tx.hostelBed.update({
      where: { id: a.bedId },
      data: { status: transfer.isTemporary ? "RESERVED" : "AVAILABLE" },
    });
    await tx.hostelBed.update({ where: { id: bed.id }, data: { status: "OCCUPIED" } });
    return saveReceipt(
      tx,
      s,
      { ...base, roomId: room.id, kind: "TRANSFER", title: "Room / bed transfer" },
      input,
      {
        sourceRoomId: a.roomId,
        sourceBedId: a.bedId,
        targetRoomId: room.id,
        targetBedId: bed.id,
        transferredAt: new Date().toISOString(),
      },
    );
  });
}

export async function returnTemporaryHostelTransfer(raw: unknown) {
  const input = z
    .object({ recordId: z.string().uuid(), idempotencyKey: z.string().min(8).max(128) })
    .strict()
    .parse(raw);
  return runOperationsTransaction("hostel.assign_beds", async (tx, s) => {
    const prior = await receipt(tx, s, input.idempotencyKey, input);
    if (prior) return prior;
    await tx.$queryRaw`SELECT id FROM hostel_workspace_records WHERE id = ${input.recordId}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const r = await tx.hostelWorkspaceRecord.findFirst({
      where: { id: input.recordId, schoolId: s.schoolId, kind: "TRANSFER", status: "COMPLETED" },
    });
    if (!r?.allocationId) return fail("Active temporary transfer not found.");
    const payload = r.payload as {
      request: { isTemporary: boolean };
      result: { sourceBedId: string; sourceRoomId: string; targetBedId: string };
    };
    if (!payload.request.isTemporary) fail("This transfer is permanent.");
    await tx.$queryRaw`SELECT id FROM hostel_allocations WHERE id = ${r.allocationId}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const a = await resident(tx, s, r.allocationId, "hostel.assign_beds");
    for (const id of [a.bedId, payload.result.sourceBedId].sort())
      await tx.$queryRaw`SELECT id FROM hostel_beds WHERE id = ${id}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
    const bed = await tx.hostelBed.findFirst({
      where: { id: payload.result.sourceBedId, schoolId: s.schoolId, status: "RESERVED" },
    });
    const room = await tx.hostelRoom.findFirst({
      where: { id: payload.result.sourceRoomId, schoolId: s.schoolId, status: "ACTIVE" },
    });
    if (!bed || !room || a.bedId !== payload.result.targetBedId)
      fail("Permanent bed is unavailable or allocation changed.");
    await assertHostelAccess(tx, s, "hostel.assign_beds", room!.hostelId, room!.id);
    await tx.hostelAllocation.update({
      where: { id: a.id },
      data: { roomId: room!.id, bedId: bed!.id },
    });
    await tx.hostelBed.update({ where: { id: a.bedId }, data: { status: "AVAILABLE" } });
    await tx.hostelBed.update({ where: { id: bed!.id }, data: { status: "OCCUPIED" } });
    await tx.hostelWorkspaceRecord.update({
      where: { id: r.id },
      data: { status: "RETURNED", version: { increment: 1 } },
    });
    return saveReceipt(
      tx,
      s,
      {
        hostelId: a.hostelId,
        roomId: room!.id,
        allocationId: a.id,
        studentId: a.studentId,
        kind: "TRANSFER_RETURN",
        title: "Permanent accommodation restored",
        idempotencyKey: input.idempotencyKey,
      },
      input,
      { returnedAt: new Date().toISOString() },
    );
  });
}

export async function manageHostelFacility(action: string, raw: unknown) {
  return runOperationsTransaction("hostel.manage_rooms", async (tx, s) => {
    if (action === "building") {
      const input = createHostelBuildingSchema.parse(raw);
      const access = await assertHostelAccess(
        tx,
        s,
        "hostel.manage_rooms",
        input.hostelId,
        undefined,
        true,
      );
      const result = await tx.hostelBuilding.create({
        data: {
          ...input,
          status: toHostelOperationalStatus(input.status),
          schoolId: s.schoolId,
          branchId: access.hostels.find((h) => h.id === input.hostelId)!.branchId,
        },
      });
      await audit(tx, s, "HOSTEL_BUILDING_CREATED", result.id);
      return result;
    }
    if (action === "floor") {
      const input = createHostelFloorSchema.parse(raw);
      const access = await assertHostelAccess(
        tx,
        s,
        "hostel.manage_rooms",
        input.hostelId,
        undefined,
        true,
      );
      if (
        !(await tx.hostelBuilding.findFirst({
          where: {
            id: input.buildingId,
            schoolId: s.schoolId,
            hostelId: input.hostelId,
            status: "ACTIVE",
          },
        }))
      )
        fail("Select an active building in this hostel.");
      const result = await tx.hostelFloor.create({
        data: {
          ...input,
          status: toHostelOperationalStatus(input.status),
          schoolId: s.schoolId,
          branchId: access.hostels.find((h) => h.id === input.hostelId)!.branchId,
        },
      });
      await audit(tx, s, "HOSTEL_FLOOR_CREATED", result.id);
      return result;
    }
    if (action === "add-bed") {
      const input = z.object({ roomId: z.string().uuid(), code: z.string().trim().min(1).max(32) }).strict().parse(raw);
      const room = await tx.hostelRoom.findFirst({ where: { id: input.roomId, schoolId: s.schoolId } });
      if (!room) return fail("Room not found.", "ROOM_NOT_FOUND", 404);
      await lockOperationsIdempotencyKey(tx, s, "hostel-facility:" + room.hostelId);
      const access = await assertHostelAccess(tx, s, "hostel.manage_rooms", room.hostelId, room.id);
      const hostel = access.hostels.find(candidate => candidate.id === room.hostelId)!;
      const current = await tx.hostelRoom.findFirst({ where: { id: room.id, schoolId: s.schoolId, status: "ACTIVE" } });
      if (!current || hostel.status !== "ACTIVE") fail("Choose an active room.", "ROOM_NOT_AVAILABLE");
      const beds = await tx.hostelBed.findMany({ where: { schoolId: s.schoolId, roomId: room.id } });
      if (beds.some(bed => bed.code.toLowerCase() === input.code.toLowerCase())) fail("This bed code is already in use.", "BED_CODE_EXISTS");
      if (beds.length >= current!.approvedOccupancy) {
        const totals = await tx.hostelRoom.aggregate({ where: { schoolId: s.schoolId, hostelId: room.hostelId }, _sum: { approvedOccupancy: true } });
        if ((totals._sum.approvedOccupancy ?? 0) >= hostel.approvedCapacity || current!.approvedOccupancy >= 100) fail("The approved capacity has been reached.", "HOSTEL_CAPACITY_EXCEEDED");
        await tx.hostelRoom.update({ where: { id: room.id }, data: { approvedOccupancy: { increment: 1 } } });
      }
      const bed = await tx.hostelBed.create({ data: { schoolId: s.schoolId, branchId: room.branchId, roomId: room.id, code: input.code } });
      await audit(tx, s, "HOSTEL_BED_CREATED", bed.id);
      return bed;
    }
    if (action === "bed-status") {
      const input = updateHostelBedStatusSchema.parse(raw);
      await tx.$queryRaw`SELECT id FROM hostel_beds WHERE id = ${input.bedId}::uuid AND school_id = ${s.schoolId}::uuid FOR UPDATE`;
      const bed = await tx.hostelBed.findFirst({
        where: { id: input.bedId, schoolId: s.schoolId },
      });
      const room = bed
        ? await tx.hostelRoom.findFirst({ where: { id: bed.roomId, schoolId: s.schoolId } })
        : null;
      if (!bed || !room) return fail("Bed not found.", "NOT_FOUND", 404);
      await assertHostelAccess(tx, s, "hostel.manage_rooms", room.hostelId, room.id);
      if (
        bed.status === "OCCUPIED" ||
        (await tx.hostelAllocation.findFirst({
          where: { schoolId: s.schoolId, bedId: bed.id, status: "ACTIVE" },
        }))
      )
        fail("Resolve the active allocation before changing this bed.");
      const temporary = await tx.hostelWorkspaceRecord.findFirst({
        where: {
          schoolId: s.schoolId,
          hostelId: room.hostelId,
          kind: "TRANSFER",
          status: "COMPLETED",
          payload: { path: ["result", "sourceBedId"], equals: bed.id },
        },
      });
      if (
        temporary &&
        (temporary.payload as { request: { isTemporary: boolean } }).request.isTemporary
      )
        fail("This bed is reserved for a temporary transfer return.");
      const result = await tx.hostelBed.update({
        where: { id: bed.id },
        data: { status: toHostelBedStatus(input.status) },
      });
      await audit(tx, s, "HOSTEL_BED_STATUS_CHANGED", result.id);
      return result;
    }
    const input = z
      .object({
        id: z.string().uuid(),
        status: z.enum(["ACTIVE", "MAINTENANCE", "INACTIVE"]),
        name: z.string().min(1).max(100).optional(),
        sortOrder: z.number().int().min(-5).max(50).optional(),
        roomType: z.string().trim().min(2).max(32).optional(),
        facilities: z.array(z.string().trim().min(1).max(60)).max(25).optional(),
        approvedOccupancy: z.number().int().min(1).max(100).optional(),
        reason: z.string().min(3).max(400),
      })
      .strict()
      .parse(raw);
    if (!["building-update", "floor-update", "room-update"].includes(action))
      fail("Unknown facility action.", "VALIDATION_ERROR", 400);
    const entity =
      action === "building-update"
        ? await tx.hostelBuilding.findFirst({ where: { id: input.id, schoolId: s.schoolId } })
        : action === "floor-update"
          ? await tx.hostelFloor.findFirst({ where: { id: input.id, schoolId: s.schoolId } })
          : await tx.hostelRoom.findFirst({ where: { id: input.id, schoolId: s.schoolId } });
    if (!entity) return fail("Facility not found.", "NOT_FOUND", 404);
    await lockOperationsIdempotencyKey(tx, s, "hostel-facility:" + entity.hostelId);
    const access = await assertHostelAccess(
      tx,
      s,
      "hostel.manage_rooms",
      entity.hostelId,
      action === "room-update" ? entity.id : undefined,
      action !== "room-update",
    );
    const rooms = access.rooms.filter((r) =>
      action === "building-update"
        ? r.buildingId === entity.id
        : action === "floor-update"
          ? r.floorId === entity.id
          : r.id === entity.id,
    );
    if (
      input.status !== "ACTIVE" &&
      (await tx.hostelAllocation.count({
        where: { schoolId: s.schoolId, roomId: { in: rooms.map((r) => r.id) }, status: "ACTIVE" },
      }))
    )
      fail("Transfer active residents before closing this facility.");
    if (action === "room-update" && input.approvedOccupancy !== undefined) {
      const currentActive = await tx.hostelAllocation.count({
        where: { schoolId: s.schoolId, roomId: entity.id, status: "ACTIVE" },
      });
      if (input.approvedOccupancy < currentActive) {
        fail("Approved occupancy cannot be lower than currently active residents.");
      }
      const hostel = access.hostels.find((h) => h.id === entity.hostelId);
      const totals = await tx.hostelRoom.aggregate({
        where: { schoolId: s.schoolId, hostelId: entity.hostelId, id: { not: entity.id } },
        _sum: { approvedOccupancy: true },
      });
      if (hostel && (totals._sum.approvedOccupancy ?? 0) + input.approvedOccupancy > hostel.approvedCapacity) {
        fail("Room occupancy would exceed this hostel's approved capacity.", "HOSTEL_CAPACITY_EXCEEDED");
      }
    }
    const result =
      action === "building-update"
        ? await tx.hostelBuilding.update({
            where: { id: entity.id },
            data: { status: toHostelOperationalStatus(input.status), ...(input.name ? { name: input.name } : {}) },
          })
        : action === "floor-update"
          ? await tx.hostelFloor.update({
              where: { id: entity.id },
              data: {
                status: toHostelOperationalStatus(input.status),
                ...(input.name ? { name: input.name } : {}),
                ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
              },
            })
          : await tx.hostelRoom.update({
              where: { id: entity.id },
              data: {
                status: toHostelOperationalStatus(input.status),
                ...(input.roomType ? { roomType: input.roomType } : {}),
                ...(input.facilities ? { facilities: input.facilities } : {}),
                ...(input.approvedOccupancy !== undefined
                  ? { approvedOccupancy: input.approvedOccupancy }
                  : {}),
              },
            });
    await audit(tx, s, "HOSTEL_FACILITY_UPDATED", entity.id);
    return result;
  });
}

export async function resolveHostelStudentCard(raw: unknown) {
  const input = z
    .object({
      hostelId: z.string().uuid(),
      code: z.string().regex(/^STUDENT:[A-Za-z0-9_-]{6,64}$/),
    })
    .strict()
    .parse(raw);
  return runOperationsTransaction("hostel.mark_attendance", async (tx, s) => {
    const access = await assertHostelAccess(tx, s, "hostel.mark_attendance", input.hostelId);
    const card = await tx.studentIdentityCard.findFirst({
      where: {
        schoolId: s.schoolId,
        qrReferenceCode: input.code.slice(8),
        status: "ACTIVE",
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }],
      },
      select: { studentId: true },
    });
    const a = card
      ? await tx.hostelAllocation.findFirst({
          where: {
            schoolId: s.schoolId,
            studentId: card.studentId,
            hostelId: input.hostelId,
            roomId: { in: access.roomIds },
            status: "ACTIVE",
          },
        })
      : null;
    if (!a)
      fail(
        "Card is inactive or student is outside your hostel assignment.",
        "CARD_NOT_AUTHORIZED",
        403,
      );
    const [student, room, bed] = await Promise.all([
      tx.student.findFirst({
        where: { id: a!.studentId, schoolId: s.schoolId },
        select: { preferredDisplayName: true, admissionNumber: true },
      }),
      tx.hostelRoom.findFirst({
        where: { id: a!.roomId, schoolId: s.schoolId },
        select: { roomNumber: true, buildingName: true },
      }),
      tx.hostelBed.findFirst({
        where: { id: a!.bedId, schoolId: s.schoolId },
        select: { code: true },
      }),
    ]);
    return {
      allocationId: a!.id,
      studentId: a!.studentId,
      displayName: student?.preferredDisplayName ?? null,
      admissionNumber: student?.admissionNumber ?? null,
      roomNumber: room?.roomNumber ?? null,
      buildingName: room?.buildingName ?? null,
      bedCode: bed?.code ?? null,
    };
  });
}

export async function manageHostelAssignment(raw: unknown) {
  const input = z
    .object({
      hostelId: z.string().uuid(),
      userId: z.string().uuid(),
      buildingId: z.string().uuid().nullable().optional(),
      floorId: z.string().uuid().nullable().optional(),
      active: z.boolean().default(true),
    })
    .strict()
    .parse(raw);
  return runOperationsTransaction("hostel.manage_assignments", async (tx, s) => {
    await assertHostelAccess(tx, s, "hostel.manage_assignments", input.hostelId, undefined, true);
    if (
      !(await tx.employeeAccountLink.findFirst({
        where: { schoolId: s.schoolId, userId: input.userId, status: "ACTIVE" },
      }))
    )
      fail("Active employee account required.");
    if (
      input.buildingId &&
      !(await tx.hostelBuilding.findFirst({
        where: { schoolId: s.schoolId, hostelId: input.hostelId, id: input.buildingId },
      }))
    )
      fail("Building does not belong to this hostel.");
    if (
      input.floorId &&
      (!input.buildingId ||
        !(await tx.hostelFloor.findFirst({
          where: {
            schoolId: s.schoolId,
            hostelId: input.hostelId,
            buildingId: input.buildingId,
            id: input.floorId,
          },
        })))
    )
      fail("Floor does not belong to this building.");
    await lockOperationsIdempotencyKey(tx, s, "assignment:" + input.hostelId + ":" + input.userId);
    const prior = await tx.hostelStaffAssignment.findFirst({
      where: {
        schoolId: s.schoolId,
        hostelId: input.hostelId,
        userId: input.userId,
        buildingId: input.buildingId ?? null,
        floorId: input.floorId ?? null,
      },
    });
    const result = prior
      ? await tx.hostelStaffAssignment.update({
          where: { id: prior.id },
          data: { active: input.active },
        })
      : await tx.hostelStaffAssignment.create({ data: { ...input, schoolId: s.schoolId } });
    await audit(tx, s, "HOSTEL_ASSIGNMENT_UPDATED", result.id);
    return result;
  });
}
