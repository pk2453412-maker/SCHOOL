import "server-only";
import { writeAuditEvent } from "@arclivo/database/audit";
import {
  driverLostFoundSchema,
  driverNotificationReadSchema,
  driverProfileUpdateSchema,
  driverSafetyAckSchema,
  sanitizeLockScreenNotification,
} from "@arclivo/operations/transport";
import {
  lockOperationsIdempotencyKey,
  OperationsServiceError,
} from "./operations-auth";
import {
  assertDriverTripBranchAccess,
  getActiveDriverEmployeeLinks,
  runDriverOperationsTransaction,
} from "./driver-auth.helper";
import { lockDriverTrip } from "./driver-workflow.service";

export const DRIVER_SAFETY_GUIDELINES = [
  {
    id: "PRE_TRIP_WALKAROUND",
    version: "2026.1",
    titleEn: "Daily 360-degree vehicle walkaround before boarding students",
    titleHi: "छात्रों के चढ़ने से पहले प्रतिदिन वाहन का 360-डिग्री निरीक्षण करें",
  },
  {
    id: "PARK_BEFORE_APP_USE",
    version: "2026.1",
    titleEn: "Never operate attendance, QR scan, or phone forms while the bus is moving",
    titleHi: "वाहन चलते समय कभी भी उपस्थिति, QR स्कैन या फॉर्म का उपयोग न करें",
  },
  {
    id: "FINAL_EMPTY_SWEEP",
    version: "2026.1",
    titleEn: "Walk down the aisle to the back seat at trip end to confirm zero sleeping students or left items",
    titleHi: "यात्रा समाप्त होने पर अंतिम सीट तक जाकर जांचें कि कोई छात्र या सामान न छूटे",
  },
  {
    id: "GUARDIAN_HANDOVER_VERIFY",
    version: "2026.1",
    titleEn: "Verify authorized guardian before drop handover; hold at bus and escalate if unavailable",
    titleHi: "ड्रॉप के समय अधिकृत अभिभावक की पुष्टि करें; उपलब्ध न होने पर डिस्पैच को सूचित करें",
  },
] as const;

export async function markDriverNotificationsRead(rawInput: unknown) {
  const input = driverNotificationReadSchema.parse(rawInput);
  return runDriverOperationsTransaction("transport.view", async (tx, scope) => {
    const now = new Date();
    if (input.markAll) {
      const result = await tx.schoolNotification.updateMany({
        where: {
          schoolId: scope.schoolId,
          recipientUserId: scope.actor.userId,
          readAt: null,
        },
        data: { readAt: now },
      });
      return { updatedCount: result.count, readAt: now.toISOString() };
    }
    if (!input.notificationId) {
      throw new OperationsServiceError("Notification ID or markAll is required.", 400, "NOTIFICATION_TARGET_REQUIRED");
    }
    const result = await tx.schoolNotification.updateMany({
      where: {
        id: input.notificationId,
        schoolId: scope.schoolId,
        recipientUserId: scope.actor.userId,
        readAt: null,
      },
      data: { readAt: now },
    });
    return { updatedCount: result.count, readAt: now.toISOString() };
  });
}

export async function getDriverProfileDetails() {
  return runDriverOperationsTransaction("transport.view", async (tx, scope) => {
    const { activeEmployeeIds } = await getActiveDriverEmployeeLinks(tx, scope);
    const employeeId = activeEmployeeIds[0];
    if (!employeeId) {
      throw new OperationsServiceError("Active driver employee profile required.", 403, "EMPLOYEE_LINK_REQUIRED");
    }
    const [employee, verification, branch, school] = await Promise.all([
      tx.employee.findFirstOrThrow({
        where: { schoolId: scope.schoolId, id: employeeId },
        select: {
          id: true,
          employeeCode: true,
          displayName: true,
          officialEmail: true,
          personalEmail: true,
          personalPhone: true,
          joiningDate: true,
          employmentType: true,
          photoAssetId: true,
          currentBranchId: true,
        },
      }),
      tx.transportEmployeeVerification.findFirst({
        where: { schoolId: scope.schoolId, employeeId },
        select: {
          staffRole: true,
          licenceNumber: true,
          licenceCategory: true,
          licenceExpiresAt: true,
          schoolVerificationStatus: true,
          medicalFitnessStatus: true,
          medicalExpiresAt: true,
          trainingCompleted: true,
          trainingCompletedAt: true,
          operationalNotes: true,
        },
      }),
      scope.branchId
        ? tx.branch.findFirst({ where: { schoolId: scope.schoolId, id: scope.branchId }, select: { name: true, phone: true } })
        : null,
      tx.school.findFirst({
        where: { id: scope.schoolId },
        select: {
          name: true,
          schoolCode: true,
          profile: { select: { logoAssetId: true, phone: true } },
        },
      }),
    ]);

    return {
      profile: {
        employeeId: employee.id,
        employeeCode: employee.employeeCode,
        displayName: employee.displayName,
        officialEmail: employee.officialEmail,
        personalEmail: employee.personalEmail,
        personalPhone: employee.personalPhone,
        joiningDate: employee.joiningDate.toISOString().slice(0, 10),
        employmentType: employee.employmentType,
        photoAssetId: employee.photoAssetId,
        schoolName: school?.name ?? "School",
        schoolCode: school?.schoolCode ?? null,
        branchName: branch?.name ?? null,
        schoolEmergencyPhone: branch?.phone ?? school?.profile?.phone ?? null,
      },
      verification,
    };
  });
}

export async function updateDriverProfileDetails(rawInput: unknown) {
  const input = driverProfileUpdateSchema.parse(rawInput);
  return runDriverOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    const { activeEmployeeIds } = await getActiveDriverEmployeeLinks(tx, scope);
    const employeeId = activeEmployeeIds[0];
    if (!employeeId) {
      throw new OperationsServiceError("Active driver employee profile required.", 403, "EMPLOYEE_LINK_REQUIRED");
    }

    const updatedEmployee = await tx.employee.update({
      where: { id: employeeId },
      data: {
        ...(input.personalPhone !== undefined
          ? {
              personalPhone: input.personalPhone,
              normalizedPhone: input.personalPhone.replace(/[^0-9+]/g, ""),
            }
          : {}),
        ...(input.personalEmail !== undefined ? { personalEmail: input.personalEmail } : {}),
      },
      select: {
        id: true,
        personalPhone: true,
        personalEmail: true,
      },
    });

    if (input.emergencyContactNote !== undefined) {
      await tx.transportEmployeeVerification.updateMany({
        where: { schoolId: scope.schoolId, employeeId },
        data: { operationalNotes: input.emergencyContactNote },
      });
    }

    await writeAuditEvent(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
      {
        action: "DRIVER_SELF_PROFILE_UPDATED",
        entityType: "Employee",
        entityId: employeeId,
        metadata: { updatedFields: Object.keys(input).join(",") },
      },
    );

    return { updated: true, employee: updatedEmployee };
  });
}

export async function listDriverLostFoundItems(tripId?: string) {
  return runDriverOperationsTransaction("transport.view", async (tx, scope) => {
    const { activeEmployeeIds } = await getActiveDriverEmployeeLinks(tx, scope);
    if (activeEmployeeIds.length === 0) {
      return { items: [] };
    }
    const assignedTrips = await tx.transportTrip.findMany({
      where: {
        schoolId: scope.schoolId,
        ...(tripId ? { id: tripId } : {}),
        OR: [
          { driverEmployeeId: { in: activeEmployeeIds } },
          { attendantEmployeeId: { in: activeEmployeeIds } },
        ],
      },
      select: { id: true, tripNumber: true, direction: true },
      orderBy: { scheduledDepartAt: "desc" },
      take: 30,
    });
    const tripIds = assignedTrips.map((t) => t.id);
    if (tripIds.length === 0) return { items: [] };

    const records = await tx.driverTripRecord.findMany({
      where: {
        schoolId: scope.schoolId,
        tripId: { in: tripIds },
        kind: "LOST_FOUND",
      },
      orderBy: { recordedAt: "desc" },
      take: 50,
    });

    return {
      items: records.map((r) => ({
        id: r.id,
        tripId: r.tripId,
        recordedAt: r.recordedAt.toISOString(),
        payload: r.payload as Record<string, unknown>,
      })),
    };
  }, { tripId });
}

export async function reportDriverLostFoundItem(rawInput: unknown) {
  const input = driverLostFoundSchema.parse(rawInput);
  return runDriverOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const trip = await lockDriverTrip(tx, scope, input.tripId);
    await assertDriverTripBranchAccess(tx, scope, "transport.record_attendance", trip.branchId);
    const { activeEmployeeIds } = await getActiveDriverEmployeeLinks(tx, scope);
    const assigned =
      (trip.driverEmployeeId && activeEmployeeIds.includes(trip.driverEmployeeId)) ||
      (trip.attendantEmployeeId && activeEmployeeIds.includes(trip.attendantEmployeeId));
    if (!assigned) {
      throw new OperationsServiceError("Only the assigned driver or conductor may log found items on this trip.", 403, "TRIP_ASSIGNMENT_FORBIDDEN");
    }

    const record = await tx.driverTripRecord.create({
      data: {
        schoolId: scope.schoolId,
        tripId: trip.id,
        recordKey: `LOST_FOUND:${input.idempotencyKey}`,
        kind: "LOST_FOUND",
        actorUserId: scope.actor.userId,
        payload: {
          itemName: input.itemName,
          category: input.category,
          seatOrArea: input.seatOrArea ?? null,
          description: input.description,
          photoFileAssetId: input.photoFileAssetId ?? null,
          status: input.handedToDesk ? "HANDED_TO_DESK" : "FOUND_ON_BUS",
        },
      },
    });

    const admins = await tx.schoolRoleAssignment.findMany({
      where: {
        schoolId: scope.schoolId,
        status: "ACTIVE",
        role: { key: { in: ["TRANSPORT_MANAGER", "RECEPTIONIST"] } },
      },
      select: { membership: { select: { userId: true } } },
    });
    const recipientIds = Array.from(new Set(admins.map((a) => a.membership.userId)));
    if (recipientIds.length > 0) {
      const safe = sanitizeLockScreenNotification({
        category: "LOST_FOUND",
        title: `Lost & Found: ${input.itemName}`,
        body: `${input.category.replaceAll("_", " ")} reported on trip ${trip.tripNumber ?? trip.direction}${input.seatOrArea ? ` (${input.seatOrArea})` : ""}.`,
      });
      await tx.schoolNotification.createMany({
        data: recipientIds.map((recipientUserId) => ({
          schoolId: scope.schoolId,
          branchId: trip.branchId,
          recipientUserId,
          category: "transport",
          severity: "INFO",
          title: safe.title,
          body: safe.body,
          actionHref: "/portal/transport",
          entityType: "DriverTripRecord",
          entityId: record.id,
          dedupeKey: `drv-lf:${input.idempotencyKey}:${recipientUserId}`,
        })),
        skipDuplicates: true,
      });
    }

    await writeAuditEvent(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
      {
        action: "DRIVER_LOST_FOUND_REPORTED",
        entityType: "DriverTripRecord",
        entityId: record.id,
        metadata: { category: input.category, handedToDesk: input.handedToDesk },
      },
    );

    return { id: record.id, recordedAt: record.recordedAt.toISOString(), payload: record.payload };
  }, { tripId: input.tripId });
}

export async function getDriverSafetyAndTraining() {
  return runDriverOperationsTransaction("transport.view", async (tx, scope) => {
    const { activeEmployeeIds } = await getActiveDriverEmployeeLinks(tx, scope);
    const employeeId = activeEmployeeIds[0];
    const verification = employeeId
      ? await tx.transportEmployeeVerification.findFirst({
          where: { schoolId: scope.schoolId, employeeId },
          select: {
            trainingCompleted: true,
            trainingCompletedAt: true,
            medicalFitnessStatus: true,
            medicalExpiresAt: true,
            schoolVerificationStatus: true,
            operationalNotes: true,
          },
        })
      : null;
    const acknowledgements =
      verification?.trainingCompleted && verification.trainingCompletedAt
        ? [
            {
              id: `ver-${employeeId}`,
              acknowledgedAt: verification.trainingCompletedAt.toISOString(),
              metadata: {
                allRulesAcknowledged: true,
                guidelineVersion: DRIVER_SAFETY_GUIDELINES[0]?.version ?? "2026.1",
              },
            },
          ]
        : [];
    return {
      guidelines: DRIVER_SAFETY_GUIDELINES,
      verification,
      acknowledgements,
    };
  });
}

export async function acknowledgeDriverSafetyTraining(rawInput: unknown) {
  const input = driverSafetyAckSchema.parse(rawInput);
  return runDriverOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const { activeEmployeeIds } = await getActiveDriverEmployeeLinks(tx, scope);
    const employeeId = activeEmployeeIds[0];
    if (!employeeId) {
      throw new OperationsServiceError("Active driver employee profile required.", 403, "EMPLOYEE_LINK_REQUIRED");
    }
    const now = new Date();
    const allIdsPresent = DRIVER_SAFETY_GUIDELINES.every((g) => input.acknowledgedRuleIds.includes(g.id));
    if (allIdsPresent) {
      await tx.transportEmployeeVerification.upsert({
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
          schoolVerificationStatus: "PENDING",
          trainingCompleted: true,
          trainingCompletedAt: now,
        },
        update: {
          trainingCompleted: true,
          trainingCompletedAt: now,
        },
      });
    }
    await writeAuditEvent(
      tx,
      { schoolId: scope.schoolId, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
      {
        action: "DRIVER_SAFETY_GUIDELINE_ACK",
        entityType: "Employee",
        entityId: employeeId,
        metadata: {
          guidelineVersion: input.guidelineVersion,
          count: input.acknowledgedRuleIds.length,
          allRulesAcknowledged: allIdsPresent,
        },
      },
    );
    return { acknowledged: true, allRulesAcknowledged: allIdsPresent, acknowledgedAt: now.toISOString() };
  });
}
