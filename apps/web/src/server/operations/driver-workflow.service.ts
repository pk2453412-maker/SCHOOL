import "server-only";
import type { Prisma } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import {
  assertVehicleCanBeScheduled,
  driverActionSchema,
  driverLocationSchema,
  driverLocationWindow,
  driverLocationPrefix,
  driverManifestSchema,
  evaluateDriverTrip,
  isInspectionPassed,
  type DriverManifest,
  type DriverAction,
} from "@arclivo/operations/transport";
import { z } from "zod";
import { OperationsServiceError, type OperationsTransactionScope } from "./operations-auth";
import { assertDriverTripBranchAccess, runDriverOperationsTransaction } from "./driver-auth.helper";

const managerActions = new Set(["PRECHECK_APPROVED", "FINAL_APPROVED", "HANDOVER_APPROVED"]);
const preDepartureActions = new Set(["DUTY_ACK", "PRECHECK", "PRECHECK_APPROVED"]);
const reportActions = new Set(["ISSUE", "BREAKDOWN", "SOS", "FUEL", "EXPENSE"]);

function requireState(condition: unknown, message: string): asserts condition {
  if (!condition) throw new OperationsServiceError(message, 409, "DRIVER_WORKFLOW_CONFLICT");
}

export async function lockDriverTrip(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  tripId: string,
) {
  z.string().uuid().parse(tripId);
  await tx.$queryRaw`SELECT "id" FROM "transport_trips" WHERE "id" = ${tripId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
  const trip = await tx.transportTrip.findFirst({
    where: { schoolId: scope.schoolId, id: tripId },
  });
  if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
  return trip;
}

type Trip = Awaited<ReturnType<typeof lockDriverTrip>>;

function hasStartedTrip(trip: Pick<Trip, "actualDepartAt" | "status">): boolean {
  return Boolean(trip.actualDepartAt && ["IN_PROGRESS", "DELAYED"].includes(trip.status));
}

async function requireAssignedDriver(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  trip: Trip,
) {
  const linked =
    trip.driverEmployeeId &&
    (await tx.employeeAccountLink.findFirst({
      where: {
        schoolId: scope.schoolId,
        userId: scope.actor.userId,
        employeeId: trip.driverEmployeeId,
        status: "ACTIVE",
        employee: { status: "ACTIVE", archivedAt: null },
      },
      select: { id: true },
    }));
  if (!linked)
    throw new OperationsServiceError(
      "Only the assigned driver may perform this action.",
      403,
      "TRIP_ASSIGNMENT_FORBIDDEN",
    );
}

function tripRecords(tx: Prisma.TransactionClient, trip: Trip) {
  return tx.driverTripRecord.findMany({
    where: { schoolId: trip.schoolId, tripId: trip.id },
    orderBy: [{ recordedAt: "asc" }, { id: "asc" }],
  });
}

function passengerEvents(tx: Prisma.TransactionClient, trip: Trip) {
  return tx.transportTripEvent.findMany({
    where: { schoolId: trip.schoolId, tripId: trip.id },
    select: { studentId: true, eventType: true },
  });
}

async function makeManifest(tx: Prisma.TransactionClient, trip: Trip): Promise<DriverManifest> {
  const routeStops = await tx.transportRouteStop.findMany({
    where: { schoolId: trip.schoolId, routeId: trip.routeId },
    orderBy: { stopOrder: "asc" },
    select: { id: true },
  });
  const stopIds = routeStops.map(({ id }) => id);
  const allocations = await tx.studentTransportAllocation.findMany({
    where: {
      schoolId: trip.schoolId,
      branchId: trip.branchId,
      routeId: trip.routeId,
      status: "ACTIVE",
      serviceMode: { in: ["BOTH", trip.direction === "DROP" ? "DROP" : "PICKUP"] },
      effectiveFrom: { lte: trip.tripDate },
      OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: trip.tripDate } }],
    },
    select: { studentId: true, pickupRouteStopId: true, dropRouteStopId: true },
  });
  const passengers = allocations.map((allocation) => {
    const stopId =
      trip.direction === "PICKUP" ? allocation.pickupRouteStopId : allocation.dropRouteStopId;
    requireState(
      stopId && stopIds.includes(stopId),
      "An assigned passenger has no stop on this route. Contact dispatch.",
    );
    return { studentId: allocation.studentId, stopId };
  });
  requireState(
    new Set(passengers.map(({ studentId }) => studentId)).size === passengers.length,
    "Resolve duplicate passenger allocations before departure.",
  );
  return { vehicleId: trip.vehicleId, stopIds, passengers };
}

async function appendRecord(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  trip: Trip,
  recordKey: string,
  kind: string,
  payload: Prisma.InputJsonObject,
) {
  const record = await tx.driverTripRecord.create({
    data: {
      schoolId: scope.schoolId,
      tripId: trip.id,
      actorUserId: scope.actor.userId,
      kind,
      recordKey,
      payload,
      recordedAt: new Date(),
    },
  });
  await writeAuditEvent(
    tx,
    {
      schoolId: scope.schoolId,
      actorId: scope.actor.userId,
      actorMembershipId: scope.actor.membershipId!,
    },
    {
      action: "DRIVER_TRIP_" + kind,
      entityType: "TransportTrip",
      entityId: trip.id,
      metadata: { recordId: record.id },
    },
  );
  return record;
}

function verifiedGuardian(
  tx: Prisma.TransactionClient,
  trip: Trip,
  studentId: string,
  relationshipId: string,
) {
  return tx.studentGuardianRelationship.findFirst({
    where: {
      id: relationshipId,
      schoolId: trip.schoolId,
      studentId,
      status: "ACTIVE",
      isAuthorizedPickup: true,
      verifiedAt: { not: null },
      revokedAt: null,
    },
    select: { id: true, guardian: { select: { fullName: true } } },
  });
}

function publicRecord(record: Awaited<ReturnType<typeof appendRecord>>) {
  return {
    id: record.id,
    recordKey: record.recordKey,
    kind: record.kind,
    recordedAt: record.recordedAt,
    payload: record.kind === "HANDOVER_APPROVED" ? { verified: true } : record.payload,
  };
}

export async function getDriverTripOperations(rawTripId: string, manager: boolean) {
  const tripId = z.string().uuid().parse(rawTripId);
  const permission = manager ? "transport.manage_trips" : "transport.record_attendance";
  return runDriverOperationsTransaction(permission, async (tx, scope) => {
    const trip = await tx.transportTrip.findFirst({
      where: { schoolId: scope.schoolId, id: tripId },
    });
    if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
    await assertDriverTripBranchAccess(tx, scope, permission, trip.branchId);
    if (!manager) await requireAssignedDriver(tx, scope, trip);
    const [records, events] = await Promise.all([tripRecords(tx, trip), passengerEvents(tx, trip)]);
    const manifestRecord = records.find((record) => record.kind === "MANIFEST");
    const manifest = manifestRecord ? driverManifestSchema.parse(manifestRecord.payload) : null;
    const reconciled = manifest
      ? evaluateDriverTrip(trip.direction, manifest, records, events)
      : null;
    const passengers =
      manifest &&
      (await tx.student.findMany({
        where: {
          schoolId: scope.schoolId,
          id: { in: manifest.passengers.map((row) => row.studentId) },
        },
        select: { id: true, preferredDisplayName: true, admissionNumber: true },
      }));
    const atDropStop = new Set(
      manifest?.stopIds.filter(
        (stopId) =>
          records.some((record) => record.recordKey === "STOP_ARRIVED:" + stopId) &&
          !records.some((record) => record.recordKey === "STOP_COMPLETED:" + stopId),
      ),
    );
    const handoverPassengers =
      reconciled?.passengers.filter((row) => row.onboard && atDropStop.has(row.stopId)) ?? [];
    const guardians =
      manager && manifest && trip.direction === "DROP" && hasStartedTrip(trip)
        ? await tx.studentGuardianRelationship.findMany({
            where: {
              schoolId: scope.schoolId,
              studentId: { in: handoverPassengers.map((row) => row.studentId) },
              status: "ACTIVE",
              isAuthorizedPickup: true,
              verifiedAt: { not: null },
              revokedAt: null,
            },
            select: { id: true, studentId: true, guardian: { select: { fullName: true } } },
          })
        : [];
    const verifiedRecipients: { studentId: string; name: string }[] = [];
    if (!manager && trip.direction === "DROP" && hasStartedTrip(trip)) {
      for (const student of handoverPassengers) {
        const approval = latestApproval(records, student.studentId);
        if (!approval) continue;
        const relation = await verifiedGuardian(
          tx,
          trip,
          student.studentId,
          approval.guardianRelationshipId,
        );
        if (relation)
          verifiedRecipients.push({
            studentId: student.studentId,
            name: relation.guardian.fullName,
          });
      }
    }
    const precheck = [...records].reverse().find((record) => record.kind === "PRECHECK");
    const parsedCheck = driverActionSchema.safeParse(precheck?.payload);
    const departureCleared = Boolean(
      precheck &&
      parsedCheck.success &&
      parsedCheck.data.kind === "PRECHECK" &&
      parsedCheck.data.vehicleId === trip.vehicleId &&
      records.some((record) => record.recordKey === "PRECHECK_APPROVED:" + precheck.id),
    );
    return {
      departureCleared,
      records: records.map(publicRecord),
      manifest,
      reconciled,
      passengers: passengers || [],
      guardians,
      verifiedRecipients,
    };
  });
}

function latestApproval(records: Awaited<ReturnType<typeof tripRecords>>, studentId: string) {
  for (const record of [...records].reverse()) {
    if (record.kind !== "HANDOVER_APPROVED" && record.kind !== "HANDOVER_HOLD") continue;
    const action = driverActionSchema.safeParse(record.payload);
    if (!action.success || !("studentId" in action.data) || action.data.studentId !== studentId)
      continue;
    return action.data.kind === "HANDOVER_APPROVED" ? action.data : null;
  }
  return null;
}

export async function prepareDriverDeparture(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  trip: Trip,
) {
  const records = await tripRecords(tx, trip);
  const check = [...records].reverse().find((record) => record.kind === "PRECHECK");
  const inspected = driverActionSchema.safeParse(check?.payload);
  requireState(
    check &&
      inspected.success &&
      inspected.data.kind === "PRECHECK" &&
      inspected.data.vehicleId === trip.vehicleId &&
      isInspectionPassed(check.payload),
    "Submit a passing vehicle inspection before departure.",
  );
  requireState(
    records.some((record) => record.recordKey === "PRECHECK_APPROVED:" + check.id),
    "Dispatch has not cleared the current inspection.",
  );
  await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${trip.vehicleId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
  const vehicle = await tx.transportVehicle.findFirstOrThrow({
    where: { schoolId: scope.schoolId, id: trip.vehicleId },
  });
  try {
    assertVehicleCanBeScheduled(vehicle.status);
  } catch {
    requireState(false, "The vehicle is unavailable. Contact dispatch.");
  }
  requireState(
    !(await tx.transportTrip.findFirst({
      where: {
        schoolId: scope.schoolId,
        vehicleId: trip.vehicleId,
        id: { not: trip.id },
        OR: [{ status: "IN_PROGRESS" }, { status: "DELAYED", actualDepartAt: { not: null } }],
      },
      select: { id: true },
    })),
    "Another trip is using this vehicle.",
  );
  requireState(
    !(await tx.transportTrip.findFirst({
      where: {
        schoolId: scope.schoolId,
        driverEmployeeId: trip.driverEmployeeId,
        id: { not: trip.id },
        OR: [{ status: "IN_PROGRESS" }, { status: "DELAYED", actualDepartAt: { not: null } }],
      },
      select: { id: true },
    })),
    "This driver already has an active trip.",
  );
  const manifest = await makeManifest(tx, trip);
  return appendRecord(tx, scope, trip, "MANIFEST", "MANIFEST", manifest);
}

export async function requireDriverCompletion(tx: Prisma.TransactionClient, trip: Trip) {
  const records = await tripRecords(tx, trip);
  const manifest = records.find((record) => record.kind === "MANIFEST");
  requireState(manifest, "This trip has no verified passenger manifest.");
  const reconciliation = evaluateDriverTrip(
    trip.direction,
    driverManifestSchema.parse(manifest.payload),
    records,
    await passengerEvents(tx, trip),
  );
  requireState(
    reconciliation.reconciled,
    "Complete all stops and resolve all passengers before closing the trip.",
  );
  requireState(
    records.some((record) => record.kind === "FINAL_APPROVED"),
    "Dispatch must approve the final vehicle inspection.",
  );
}

export async function recordDriverTripOperation(tripId: string, rawInput: unknown) {
  const input = driverActionSchema.parse(rawInput);
  const manager = managerActions.has(input.kind);
  const permission = manager ? "transport.manage_trips" : "transport.record_attendance";
  return runDriverOperationsTransaction(permission, async (tx, scope) => {
    const trip = await lockDriverTrip(tx, scope, tripId);
    await assertDriverTripBranchAccess(tx, scope, permission, trip.branchId);
    if (!manager) await requireAssignedDriver(tx, scope, trip);
    const records = await tripRecords(tx, trip);
    const manifestRecord = records.find((record) => record.kind === "MANIFEST");
    const manifest = manifestRecord ? driverManifestSchema.parse(manifestRecord.payload) : null;
    const latestPrecheck = [...records].reverse().find((record) => record.kind === "PRECHECK");
    const target =
      "operationId" in input
        ? input.operationId
        : "studentId" in input
          ? input.studentId
          : "stopId" in input
            ? input.stopId
            : input.kind === "PRECHECK_APPROVED"
              ? latestPrecheck?.id
              : undefined;
    const key = target ? input.kind + ":" + target : input.kind;
    const prior = records.find((record) => record.recordKey === key);
    if (prior) {
      requireState(
        JSON.stringify(driverActionSchema.parse(prior.payload)) === JSON.stringify(input),
        "A prior request already recorded different information.",
      );
      return publicRecord(prior);
    }
    if (preDepartureActions.has(input.kind)) {
      requireState(
        !trip.actualDepartAt && ["SCHEDULED", "READY", "DELAYED"].includes(trip.status),
        "This duty already departed or is closed.",
      );
    } else if (reportActions.has(input.kind)) {
      requireState(
        ["READY", "IN_PROGRESS", "DELAYED"].includes(trip.status),
        "Reports require a current duty.",
      );
    } else {
      requireState(
        manifest && hasStartedTrip(trip),
        "This action requires an active trip and saved manifest.",
      );
    }

    const recorded = (kind: string, targetId?: string) =>
      records.some((record) => record.recordKey === (targetId ? kind + ":" + targetId : kind));
    const student =
      "studentId" in input
        ? manifest?.passengers.find((row) => row.studentId === input.studentId)
        : undefined;
    if ("studentId" in input) requireState(student, "Student is not on the trip manifest.");
    const stopOpen = (stopId: string) =>
      recorded("STOP_ARRIVED", stopId) && !recorded("STOP_COMPLETED", stopId);
    switch (input.kind) {
      case "PRECHECK": {
        requireState(
          input.vehicleId === trip.vehicleId,
          "The assigned vehicle changed. Refresh the trip.",
        );
        const vehicle = await tx.transportVehicle.findFirstOrThrow({
          where: { schoolId: scope.schoolId, id: trip.vehicleId },
          select: { odometerKm: true },
        });
        requireState(
          input.odometer >= vehicle.odometerKm,
          "Starting odometer cannot be lower than the vehicle record.",
        );
        break;
      }
      case "PRECHECK_APPROVED": {
        requireState(
          latestPrecheck && isInspectionPassed(latestPrecheck.payload),
          "Resolve failed or pending inspection items first.",
        );
        const inspectedVehicle = driverActionSchema.parse(latestPrecheck.payload);
        requireState(
          inspectedVehicle.kind === "PRECHECK" && inspectedVehicle.vehicleId === trip.vehicleId,
          "Inspect the replacement vehicle first.",
        );
        break;
      }
      case "STOP_ARRIVED":
      case "STOP_COMPLETED": {
        requireState(manifest, "Trip manifest is missing.");
        const nextStop = manifest.stopIds.find((stopId) => !recorded("STOP_COMPLETED", stopId));
        requireState(nextStop === input.stopId, "Process route stops in the assigned order.");
        if (input.kind === "STOP_COMPLETED") {
          requireState(stopOpen(input.stopId), "Confirm arrival at this stop first.");
          const events = await passengerEvents(tx, trip);
          for (const row of manifest.passengers.filter(
            (passenger) => passenger.stopId === input.stopId,
          )) {
            const done =
              trip.direction === "PICKUP"
                ? events.some(
                    (event) =>
                      event.studentId === row.studentId &&
                      ["BOARDED", "PICKUP_ABSENT"].includes(event.eventType),
                  )
                : recorded("CAMPUS_ABSENT", row.studentId) || recorded("HANDOVER", row.studentId);
            requireState(done, "Resolve all passengers at this stop first.");
          }
        } else if (trip.direction === "DROP") {
          requireState(
            manifest.passengers.every(
              (row) =>
                recorded("CAMPUS_BOARDED", row.studentId) ||
                recorded("CAMPUS_ABSENT", row.studentId),
            ),
            "Finish school boarding attendance before opening the first drop stop.",
          );
        }
        break;
      }
      case "SCHOOL_ARRIVAL":
        requireState(
          trip.direction === "PICKUP" &&
            manifest?.stopIds.every((stopId) => recorded("STOP_COMPLETED", stopId)),
          "Complete all pickup stops before confirming school arrival.",
        );
        break;
      case "SCHOOL_RECEIVED": {
        requireState(
          trip.direction === "PICKUP" && recorded("SCHOOL_ARRIVAL"),
          "Confirm school arrival first.",
        );
        requireState(
          (await passengerEvents(tx, trip)).some(
            (event) => event.studentId === input.studentId && event.eventType === "BOARDED",
          ),
          "Only a boarded passenger may be received at school.",
        );
        break;
      }
      case "CAMPUS_BOARDED":
      case "CAMPUS_ABSENT":
        requireState(
          trip.direction === "DROP" && !records.some((record) => record.kind === "STOP_ARRIVED"),
          "School boarding must be recorded before starting drop stops.",
        );
        requireState(
          !recorded("CAMPUS_BOARDED", input.studentId) &&
            !recorded("CAMPUS_ABSENT", input.studentId),
          "School attendance was already recorded.",
        );
        break;
      case "HANDOVER_APPROVED":
      case "HANDOVER_HOLD":
      case "HANDOVER": {
        requireState(
          trip.direction === "DROP" &&
            student &&
            stopOpen(student.stopId) &&
            recorded("CAMPUS_BOARDED", student.studentId) &&
            !recorded("HANDOVER", student.studentId),
          "Handover actions require an onboard student at the assigned open drop stop.",
        );
        if (input.kind === "HANDOVER_APPROVED") {
          requireState(
            await verifiedGuardian(tx, trip, student.studentId, input.guardianRelationshipId),
            "This guardian has no current verified pickup authorization.",
          );
        }
        if (input.kind === "HANDOVER") {
          const approval = latestApproval(records, student.studentId);
          requireState(
            approval &&
              (await verifiedGuardian(
                tx,
                trip,
                student.studentId,
                approval.guardianRelationshipId,
              )),
            "Dispatch must confirm the authorized recipient before handover.",
          );
          await tx.transportTripEvent.create({
            data: {
              schoolId: scope.schoolId,
              branchId: trip.branchId,
              tripId: trip.id,
              studentId: student.studentId,
              routeStopId: student.stopId,
              eventType: "DROPPED",
              idempotencyKey: "driver-handover:" + trip.id + ":" + student.studentId,
              actorUserId: scope.actor.userId,
            },
          });
        }
        break;
      }
      case "FINAL_CHECK": {
        requireState(
          manifest &&
            evaluateDriverTrip(trip.direction, manifest, records, await passengerEvents(tx, trip))
              .reconciled,
          "Resolve every passenger and stop before the final inspection.",
        );
        const precheck = driverActionSchema.safeParse(latestPrecheck?.payload);
        requireState(
          precheck.success &&
            precheck.data.kind === "PRECHECK" &&
            input.odometer >= precheck.data.odometer,
          "Ending odometer cannot be lower than the starting odometer.",
        );
        break;
      }
      case "FINAL_APPROVED":
        requireState(recorded("FINAL_CHECK"), "The driver must submit a final inspection first.");
        break;
    }
    const record = await appendRecord(tx, scope, trip, key, input.kind, input);
    await updateDispatchRecords(tx, scope, trip, input, record, student?.stopId);
    return publicRecord(record);
  });
}

async function updateDispatchRecords(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  trip: Trip,
  action: DriverAction,
  record: Awaited<ReturnType<typeof appendRecord>>,
  passengerStopId?: string,
) {
  const tenant = { schoolId: trip.schoolId, branchId: trip.branchId };
  const idempotencyKey = "driver-trip-record:" + record.id;
  const actor = scope.actor.userId;
  const now = record.recordedAt;
  const tripKey = { schoolId_tripId: { schoolId: trip.schoolId, tripId: trip.id } };
  switch (action.kind) {
    case "PRECHECK": {
      const passed = isInspectionPassed(action);
      const data = {
        vehicleId: trip.vehicleId,
        inspectorEmployeeId: trip.driverEmployeeId,
        inspectorUserId: actor,
        status: "SUBMITTED",
        itemsJson: (["vehicle", "documents", "equipment", "fuel"] as const).map((code) => ({
          code,
          label: code,
          mandatory: true,
          status: action[code] === "ISSUE" ? "FAIL" : action[code],
          remarks: action.note ?? null,
        })),
        mandatoryPassed: passed,
        clearanceRemarks: action.note ?? null,
      };
      await tx.transportPreTripChecklist.upsert({
        where: tripKey,
        create: { ...tenant, ...data, tripId: trip.id, idempotencyKey },
        update: { ...data, clearedByUserId: null, clearedAt: null },
      });
      break;
    }
    case "PRECHECK_APPROVED":
      await tx.transportPreTripChecklist.update({
        where: tripKey,
        data: { status: "CLEARED", clearedByUserId: actor, clearedAt: now },
      });
      break;
    case "STOP_ARRIVED":
    case "STOP_COMPLETED": {
      const arrived = action.kind === "STOP_ARRIVED";
      const update = arrived
        ? { actualArriveAt: now, status: "ARRIVED" }
        : { actualDepartAt: now, status: "COMPLETED" };
      await tx.transportTripStopProgress.upsert({
        where: {
          schoolId_tripId_routeStopId: {
            schoolId: trip.schoolId,
            tripId: trip.id,
            routeStopId: action.stopId,
          },
        },
        create: {
          ...tenant,
          ...update,
          tripId: trip.id,
          routeStopId: action.stopId,
          updatedByUserId: actor,
        },
        update: { ...update, updatedByUserId: actor },
      });
      break;
    }
    case "CAMPUS_BOARDED":
    case "SCHOOL_RECEIVED":
      if (passengerStopId)
        await tx.transportTripEvent.create({
          data: {
            ...tenant,
            tripId: trip.id,
            studentId: action.studentId,
            routeStopId: passengerStopId,
            eventType: action.kind === "CAMPUS_BOARDED" ? "SCHOOL_BOARDED" : "ARRIVED_AT_SCHOOL",
            idempotencyKey,
            actorUserId: actor,
          },
        });
      break;
    case "ISSUE":
      await tx.transportIncidentReport.create({
        data: {
          ...tenant,
          tripId: trip.id,
          vehicleId: trip.vehicleId,
          routeId: trip.routeId,
          driverEmployeeId: trip.driverEmployeeId,
          conductorEmployeeId: trip.attendantEmployeeId,
          incidentNumber: "DRV-" + record.id,
          category: "VEHICLE_CONDITION",
          occurredAt: now,
          locationText: "Assigned route",
          description: action.reason,
          idempotencyKey,
          reportedByUserId: actor,
        },
      });
      break;
    case "SOS":
    case "BREAKDOWN":
    case "HANDOVER_HOLD": {
      // Dispatch can see and acknowledge the alert. This write is not an external delivery receipt.
      const gps = await tx.vehicleLocationEvent.findFirst({
        where: {
          schoolId: trip.schoolId,
          vehicleId: trip.vehicleId,
          deviceId: driverLocationPrefix + trip.id,
          expiresAt: { gt: now },
        },
        orderBy: { recordedAt: "desc" },
        select: { latitude: true, longitude: true, recordedAt: true },
      });
      await tx.transportEmergencyAlert.create({
        data: {
          ...tenant,
          tripId: trip.id,
          vehicleId: trip.vehicleId,
          routeId: trip.routeId,
          category:
            action.kind === "SOS"
              ? "DRIVER_ASSISTANCE"
              : action.kind === "HANDOVER_HOLD"
                ? "HANDOVER_ISSUE"
                : "BREAKDOWN",
          title:
            action.kind === "SOS"
              ? "Driver SOS"
              : action.kind === "HANDOVER_HOLD"
                ? "Unresolved handover"
                : "Vehicle breakdown",
          description:
            action.kind === "SOS" ? "Assigned driver requested urgent assistance." : action.reason,
          lastConfirmedLatitude: gps?.latitude,
          lastConfirmedLongitude: gps?.longitude,
          lastLocationAt: gps?.recordedAt,
          idempotencyKey,
          reportedByUserId: actor,
        },
      });
      break;
    }
    case "FUEL": {
      await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${trip.vehicleId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      const vehicle = await tx.transportVehicle.findFirstOrThrow({
        where: { schoolId: trip.schoolId, id: trip.vehicleId },
        select: { fuelType: true, odometerKm: true },
      });
      requireState(
        action.odometer >= vehicle.odometerKm,
        "Fuel odometer cannot be lower than the recorded vehicle odometer.",
      );
      await tx.transportFuelLog.create({
        data: {
          ...tenant,
          vehicleId: trip.vehicleId,
          driverEmployeeId: trip.driverEmployeeId,
          fuelType: vehicle.fuelType,
          fuelDate: now,
          fuelStation: action.vendor,
          quantityLitres: action.litres,
          pricePerUnit: Number((action.amountMinor / 100 / action.litres).toFixed(2)),
          totalAmountMinor: BigInt(action.amountMinor),
          previousOdometerKm: vehicle.odometerKm,
          currentOdometerKm: action.odometer,
          isFullTank: action.fullTank,
          isPartialRefuel: !action.fullTank,
          submittedByUserId: actor,
          idempotencyKey,
        },
      });
      break;
    }
    case "EXPENSE": {
      await tx.transportExpenseEntry.create({
        data: {
          ...tenant,
          expenseNumber: "DRV-" + record.id,
          category: "OTHER",
          vehicleId: trip.vehicleId,
          routeId: trip.routeId,
          expenseDate: now,
          vendorName: action.vendor,
          amountMinor: BigInt(action.amountMinor),
          description: action.reason,
          submittedByUserId: actor,
          idempotencyKey,
        },
      });
      break;
    }
  }
}

export async function resolveDriverStudentCard(rawTripId: string, rawInput: unknown) {
  const tripId = z.string().uuid().parse(rawTripId);
  const { code, stopId } = z
    .object({
      code: z
        .string()
        .trim()
        .regex(/^STUDENT:[A-Za-z0-9_-]{6,64}$/),
      stopId: z.string().uuid(),
    })
    .strict()
    .parse(rawInput);
  return runDriverOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    const trip = await tx.transportTrip.findFirst({
      where: { schoolId: scope.schoolId, id: tripId },
    });
    if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
    await assertDriverTripBranchAccess(tx, scope, "transport.record_attendance", trip.branchId);
    await requireAssignedDriver(tx, scope, trip);
    requireState(
      hasStartedTrip(trip) && trip.direction === "PICKUP",
      "School identity scans require an active pickup trip.",
    );
    const records = await tripRecords(tx, trip);
    const manifestRecord = records.find((record) => record.kind === "MANIFEST");
    requireState(manifestRecord, "Trip manifest is missing.");
    requireState(
      records.some((record) => record.recordKey === "STOP_ARRIVED:" + stopId) &&
        !records.some((record) => record.recordKey === "STOP_COMPLETED:" + stopId),
      "Open the assigned stop first.",
    );
    const passengers = driverManifestSchema
      .parse(manifestRecord.payload)
      .passengers.filter((row) => row.stopId === stopId);
    const card = await tx.studentIdentityCard.findFirst({
      where: {
        schoolId: trip.schoolId,
        qrReferenceCode: code.slice(8),
        status: "ACTIVE",
        revokedAt: null,
        studentId: { in: passengers.map((row) => row.studentId) },
        OR: [{ expiresAt: null }, { expiresAt: { gte: trip.tripDate } }],
      },
      select: { student: { select: { id: true, preferredDisplayName: true } } },
    });
    requireState(card, "This card is inactive or the student is not assigned to this stop.");
    requireState(
      !(await passengerEvents(tx, trip)).some((event) => event.studentId === card.student.id),
      "Attendance is already recorded for this passenger.",
    );
    return { id: card.student.id, name: card.student.preferredDisplayName };
  });
}

export async function shareDriverTripLocation(tripId: string, rawInput: unknown) {
  const input = driverLocationSchema.parse(rawInput);
  if (process.env.TRANSPORT_DRIVER_GPS_ENABLED !== "true") {
    throw new OperationsServiceError(
      "Driver location sharing is disabled.",
      503,
      "DRIVER_LOCATION_DISABLED",
    );
  }
  return runDriverOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    const trip = await lockDriverTrip(tx, scope, tripId);
    await assertDriverTripBranchAccess(tx, scope, "transport.record_attendance", trip.branchId);
    await requireAssignedDriver(tx, scope, trip);
    requireState(
      trip.actualDepartAt && ["IN_PROGRESS", "DELAYED"].includes(trip.status),
      "This trip is outside the live tracking window.",
    );
    if (!driverLocationWindow(input.timestamp, trip.actualDepartAt.getTime(), Date.now())) {
      throw new OperationsServiceError("Wait for a fresh GPS fix.", 409, "DRIVER_LOCATION_STALE");
    }
    const source = driverLocationPrefix + trip.id;
    const previous = await tx.vehicleLocationEvent.findFirst({
      where: { schoolId: scope.schoolId, vehicleId: trip.vehicleId, deviceId: source },
      orderBy: { recordedAt: "desc" },
      select: { recordedAt: true, expiresAt: true },
    });
    if (previous && input.timestamp < previous.recordedAt.getTime() + 10_000) {
      return { recordedAt: previous.recordedAt, expiresAt: previous.expiresAt };
    }
    const event = await tx.vehicleLocationEvent.create({
      data: {
        schoolId: scope.schoolId,
        vehicleId: trip.vehicleId,
        deviceId: source,
        recordedAt: new Date(input.timestamp),
        expiresAt: new Date(input.timestamp + 90_000),
        latitude: input.latitude,
        longitude: input.longitude,
        nonceHash: String(input.timestamp),
      },
      select: { recordedAt: true, expiresAt: true },
    });
    return event;
  });
}
