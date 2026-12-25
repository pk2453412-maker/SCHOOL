import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@arclivo/database/client";
import { writeAuditEvent } from "@arclivo/database/audit";
import { nextTenantNumber } from "@arclivo/database/numbering";
import {
  allocationLifecycleActionSchema,
  canTransitionExtendedTripStatus,
  classifyDocumentExpiryBucket,
  createTransportDocumentExtendedSchema,
  createTransportRouteExtendedSchema,
  createTransportStopExtendedSchema,
  createTransportTripExtendedSchema,
  createTransportVehicleExtendedSchema,
  evaluatePreTripChecklistReadiness,
  reconcileFullTripPassengers,
  reconcileTripCompleteSchema,
  recordExtendedPassengerEventSchema,
  reorderRouteStopsSchema,
  reportTripDelaySchema,
  sanitizeLockScreenNotification,
  shouldDeduplicateNotification,
  submitPreTripChecklistSchema,
  updateTransportVehicleExtendedSchema,
  validateRouteStopTimetable,
  type ExtendedTransportTripStatus,
} from "@arclivo/operations/transport";
import { getEffectiveSchoolAuthorizationSummaryInTransaction } from "@arclivo/permissions/server";
import { z } from "zod";
import {
  assertOperationsBranchAccess,
  lockOperationsIdempotencyKey,
  OperationsServiceError,
  runOperationsTransaction,
  type OperationsTransactionScope,
} from "./operations-auth";
import { driverManifestSchema } from "@arclivo/operations/transport";

function dateAtUtcStart(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

async function recordAudit(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  input: {
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Record<string, string | number | boolean | null>;
  },
): Promise<void> {
  await writeAuditEvent(
    tx,
    {
      schoolId: scope.schoolId,
      actorId: scope.actor.userId,
      actorMembershipId: scope.actor.membershipId!,
    },
    {
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: input.metadata ?? {},
    },
  );
}

async function branchVisibility(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  permission: string,
) {
  const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, scope.actor);
  const hasSchoolScope = summary.grants.some(
    (grant) => grant.permissionKey === permission && grant.scopes.includes("SCHOOL"),
  );
  if (scope.branchId) return { branchIds: [scope.branchId], includeUnassigned: hasSchoolScope };
  if (hasSchoolScope) return { branchIds: null as string[] | null, includeUnassigned: true };
  const rows = await tx.branchMembership.findMany({
    where: { schoolId: scope.schoolId, membershipId: scope.actor.membershipId!, isActive: true },
    select: { branchId: true },
  });
  return { branchIds: rows.map((row) => row.branchId), includeUnassigned: false };
}

function branchWhere(branchIds: string[] | null, includeUnassigned: boolean) {
  if (branchIds === null && includeUnassigned) return {};
  return {
    OR: [
      ...(includeUnassigned ? [{ branchId: null }] : []),
      ...(branchIds ? [{ branchId: { in: branchIds } }] : []),
    ],
  };
}

function toPrismaVehicleType(vehicleType: "BUS" | "VAN" | "CAR" | "MINI_BUS" | "CAB" | "CONTRACT_VEHICLE" | "OTHER"): "BUS" | "VAN" | "CAR" | "OTHER" {
  if (vehicleType === "MINI_BUS" || vehicleType === "CONTRACT_VEHICLE") return "BUS";
  if (vehicleType === "CAB") return "CAR";
  return vehicleType;
}

async function assertUniqueGpsDeviceReference(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  gpsDeviceRef: string | null | undefined,
  exceptVehicleId?: string,
) {
  if (!gpsDeviceRef) return;
  await lockOperationsIdempotencyKey(tx, scope, `transport-gps-device:${gpsDeviceRef}`);
  const existing = await tx.transportVehicle.findFirst({
    where: {
      schoolId: scope.schoolId,
      gpsDeviceRef,
      ...(exceptVehicleId ? { id: { not: exceptVehicleId } } : {}),
    },
    select: { id: true },
  });
  if (existing) {
    throw new OperationsServiceError("This GPS device reference is already assigned to another vehicle.", 409, "GPS_DEVICE_IN_USE");
  }
}

export async function createTransportVehicleExtended(rawInput: unknown) {
  const input = createTransportVehicleExtendedSchema.parse(rawInput);
  try {
    return await runOperationsTransaction(
      "transport.manage_vehicles",
      async (tx, scope) => {
        if (input.photoFileAssetId) {
          const asset = await tx.fileAsset.findFirst({
            where: { id: input.photoFileAssetId, schoolId: scope.schoolId, lifecycleStatus: "ACTIVE" },
            select: { id: true },
          });
          if (!asset) throw new OperationsServiceError("Vehicle photograph asset was not found.", 404, "ASSET_NOT_FOUND");
        }
        await assertUniqueGpsDeviceReference(tx, scope, input.gpsDeviceRef);
        const vehicle = await tx.transportVehicle.create({
          data: {
            schoolId: scope.schoolId,
            branchId: scope.branchId,
            vehicleNo: input.vehicleNo,
            registrationNo: input.registrationNo,
            name: input.name,
            vehicleType: toPrismaVehicleType(input.vehicleType),
            manufacturer: input.manufacturer ?? null,
            model: input.model ?? null,
            manufacturingYear: input.manufacturingYear ?? null,
            ownershipType: input.ownershipType,
            passengerCapacity: input.passengerCapacity,
            approvedStudentCapacity: input.approvedStudentCapacity ?? input.passengerCapacity,
            fuelType: input.fuelType,
            odometerKm: input.odometerKm,
            gpsDeviceRef: input.gpsDeviceRef ?? null,
            purchaseDate: input.purchaseDate ? dateAtUtcStart(input.purchaseDate) : null,
            photoFileAssetId: input.photoFileAssetId ?? null,
            assignedDriverEmployeeId: input.assignedDriverEmployeeId ?? null,
            assignedConductorEmployeeId: input.assignedConductorEmployeeId ?? null,
            remarks: input.remarks ?? null,
            status: input.status,
          },
        });
        await assertOperationsBranchAccess(tx, scope, "transport.manage_vehicles", vehicle.branchId);
        await recordAudit(tx, scope, {
          action: "TRANSPORT_VEHICLE_CREATED_EXTENDED",
          entityType: "TransportVehicle",
          entityId: vehicle.id,
          metadata: { vehicleNo: vehicle.vehicleNo, ownershipType: input.ownershipType },
        });
        return vehicle;
      },
      { requestedBranchId: input.branchId },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new OperationsServiceError("Vehicle number or registration already exists.", 409, "DUPLICATE_VEHICLE");
    }
    throw error;
  }
}

export async function updateTransportVehicleExtended(vehicleId: string, rawInput: unknown) {
  const input = updateTransportVehicleExtendedSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_vehicles", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${vehicleId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const vehicle = await tx.transportVehicle.findFirst({ where: { id: vehicleId, schoolId: scope.schoolId } });
    if (!vehicle) throw new OperationsServiceError("Transport vehicle was not found.", 404, "VEHICLE_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.manage_vehicles", vehicle.branchId);
    await assertUniqueGpsDeviceReference(tx, scope, input.gpsDeviceRef, vehicle.id);

    if (input.status && ["UNDER_MAINTENANCE", "BREAKDOWN", "OUT_OF_SERVICE", "RETIRED"].includes(input.status)) {
      const runningTrip = await tx.transportTrip.findFirst({
        where: { schoolId: scope.schoolId, vehicleId: vehicle.id, status: "IN_PROGRESS" },
        select: { id: true },
      });
      if (runningTrip && input.status === "RETIRED") {
        throw new OperationsServiceError("Cannot retire a vehicle currently executing an in-progress trip.", 409, "VEHICLE_ON_ACTIVE_TRIP");
      }
    }

    const updated = await tx.transportVehicle.update({
      where: { id: vehicle.id },
      data: {
        ...(input.registrationNo !== undefined ? { registrationNo: input.registrationNo } : {}),
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.vehicleType !== undefined ? { vehicleType: toPrismaVehicleType(input.vehicleType) } : {}),
        ...(input.manufacturer !== undefined ? { manufacturer: input.manufacturer } : {}),
        ...(input.model !== undefined ? { model: input.model } : {}),
        ...(input.manufacturingYear !== undefined ? { manufacturingYear: input.manufacturingYear } : {}),
        ...(input.ownershipType !== undefined ? { ownershipType: input.ownershipType } : {}),
        ...(input.passengerCapacity !== undefined ? { passengerCapacity: input.passengerCapacity } : {}),
        ...(input.approvedStudentCapacity !== undefined ? { approvedStudentCapacity: input.approvedStudentCapacity } : {}),
        ...(input.fuelType !== undefined ? { fuelType: input.fuelType } : {}),
        ...(input.odometerKm !== undefined ? { odometerKm: input.odometerKm } : {}),
        ...(input.gpsDeviceRef !== undefined ? { gpsDeviceRef: input.gpsDeviceRef } : {}),
        ...(input.purchaseDate !== undefined ? { purchaseDate: input.purchaseDate ? dateAtUtcStart(input.purchaseDate) : null } : {}),
        ...(input.photoFileAssetId !== undefined ? { photoFileAssetId: input.photoFileAssetId } : {}),
        ...(input.assignedDriverEmployeeId !== undefined ? { assignedDriverEmployeeId: input.assignedDriverEmployeeId } : {}),
        ...(input.assignedConductorEmployeeId !== undefined ? { assignedConductorEmployeeId: input.assignedConductorEmployeeId } : {}),
        ...(input.remarks !== undefined ? { remarks: input.remarks } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
    });
    await recordAudit(tx, scope, {
      action: "TRANSPORT_VEHICLE_UPDATED_EXTENDED",
      entityType: "TransportVehicle",
      entityId: updated.id,
      metadata: { status: updated.status },
    });
    return updated;
  });
}

export async function createTransportDocumentExtended(rawInput: unknown) {
  const input = createTransportDocumentExtendedSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_documents", async (tx, scope) => {
    const vehicle = await tx.transportVehicle.findFirst({
      where: { id: input.vehicleId, schoolId: scope.schoolId },
      select: { id: true, branchId: true },
    });
    if (!vehicle) throw new OperationsServiceError("Transport vehicle was not found.", 404, "VEHICLE_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.manage_documents", vehicle.branchId);

    let nextVersion = 1;
    if (input.supersedesDocumentId) {
      const prev = await tx.transportVehicleDocument.findFirst({
        where: { id: input.supersedesDocumentId, schoolId: scope.schoolId, vehicleId: vehicle.id },
        select: { version: true },
      });
      if (prev) nextVersion = prev.version + 1;
    } else {
      const latest = await tx.transportVehicleDocument.findFirst({
        where: { schoolId: scope.schoolId, vehicleId: vehicle.id, documentType: input.documentType },
        orderBy: { version: "desc" },
        select: { version: true },
      });
      if (latest) nextVersion = latest.version + 1;
    }

    if (input.fileAssetId) {
      const asset = await tx.fileAsset.findFirst({
        where: { id: input.fileAssetId, schoolId: scope.schoolId, lifecycleStatus: "ACTIVE" },
        select: { id: true },
      });
      if (!asset) throw new OperationsServiceError("Uploaded document file asset was not found.", 404, "ASSET_NOT_FOUND");
    }

    const doc = await tx.transportVehicleDocument.create({
      data: {
        schoolId: scope.schoolId,
        vehicleId: vehicle.id,
        fileAssetId: input.fileAssetId ?? null,
        documentType: input.documentType,
        documentNumber: input.documentNumber ?? null,
        issuingAuthority: input.issuingAuthority ?? null,
        issuedAt: input.issuedAt ? dateAtUtcStart(input.issuedAt) : null,
        expiresAt: input.expiresAt ? dateAtUtcStart(input.expiresAt) : null,
        version: nextVersion,
        supersedesDocumentId: input.supersedesDocumentId ?? null,
        verificationStatus: "UNVERIFIED",
        remarks: input.remarks ?? null,
        reminderDays: input.reminderDays ?? [30, 15, 7, 1],
      },
    });
    await recordAudit(tx, scope, {
      action: "TRANSPORT_VEHICLE_DOC_UPLOADED_EXTENDED",
      entityType: "TransportVehicleDocument",
      entityId: doc.id,
      metadata: { vehicleId: vehicle.id, version: nextVersion },
    });
    return {
      ...doc,
      expiryStatus: classifyDocumentExpiryBucket(doc.expiresAt, new Date(), doc.reminderDays),
    };
  });
}

export async function listTransportDocumentsWithExpiry(vehicleId?: string) {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "transport.view");
    const vehicles = await tx.transportVehicle.findMany({
      where: { schoolId: scope.schoolId, ...branchWhere(visibility.branchIds, visibility.includeUnassigned) },
      select: { id: true, vehicleNo: true, name: true },
    });
    const allowedIds = vehicleId
      ? vehicles.filter((v) => v.id === vehicleId).map((v) => v.id)
      : vehicles.map((v) => v.id);
    if (allowedIds.length === 0) return [];
    const vehicleById = new Map(vehicles.map((v) => [v.id, v]));
    const docs = await tx.transportVehicleDocument.findMany({
      where: { schoolId: scope.schoolId, vehicleId: { in: allowedIds } },
      orderBy: [{ expiresAt: "asc" }, { createdAt: "desc" }],
    });
    const now = new Date();
    return docs.map((doc) => ({
      ...doc,
      vehicleNo: vehicleById.get(doc.vehicleId)?.vehicleNo ?? "",
      vehicleName: vehicleById.get(doc.vehicleId)?.name ?? "",
      expiryStatus: classifyDocumentExpiryBucket(doc.expiresAt, now, doc.reminderDays),
    }));
  });
}

export async function listTransportStopsExtended() {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "transport.view");
    return tx.transportStop.findMany({
      where: { schoolId: scope.schoolId, ...branchWhere(visibility.branchIds, visibility.includeUnassigned) },
      orderBy: [{ name: "asc" }],
    });
  });
}

export async function createTransportStopExtended(rawInput: unknown) {
  const input = createTransportStopExtendedSchema.parse(rawInput);
  try {
    return await runOperationsTransaction(
      "transport.manage_routes",
      async (tx, scope) => {
        const stop = await tx.transportStop.create({
          data: {
            schoolId: scope.schoolId,
            branchId: scope.branchId,
            code: input.code,
            name: input.name,
            landmark: input.landmark ?? null,
            locality: input.locality ?? null,
            address: input.address ?? null,
            latitude: input.latitude != null ? String(input.latitude) : null,
            longitude: input.longitude != null ? String(input.longitude) : null,
            locationNote: input.locationNote ?? null,
            feeCategoryCode: input.feeCategoryCode ?? null,
            isActive: input.isActive,
          },
        });
        await recordAudit(tx, scope, {
          action: "TRANSPORT_STOP_CREATED",
          entityType: "TransportStop",
          entityId: stop.id,
          metadata: { code: stop.code },
        });
        return stop;
      },
      { requestedBranchId: input.branchId },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new OperationsServiceError("Bus stop code already exists.", 409, "DUPLICATE_STOP_CODE");
    }
    throw error;
  }
}

export async function createTransportRouteExtended(rawInput: unknown) {
  const input = createTransportRouteExtendedSchema.parse(rawInput);
  return runOperationsTransaction(
    "transport.manage_routes",
    async (tx, scope) => {
      const vehicle = await tx.transportVehicle.findFirst({
        where: { id: input.vehicleId, schoolId: scope.schoolId },
        select: { id: true, branchId: true, status: true, passengerCapacity: true },
      });
      if (!vehicle) throw new OperationsServiceError("Vehicle not found.", 404, "VEHICLE_NOT_FOUND");
      await assertOperationsBranchAccess(tx, scope, "transport.manage_routes", vehicle.branchId);

      let stopsToAssign = input.stops ?? [];
      if (input.duplicateFromRouteId && stopsToAssign.length === 0) {
        const sourceStops = await tx.transportRouteStop.findMany({
          where: { schoolId: scope.schoolId, routeId: input.duplicateFromRouteId },
          orderBy: { stopOrder: "asc" },
        });
        stopsToAssign = sourceStops.map((s) => ({
          stopId: s.stopId,
          stopOrder: s.stopOrder,
          pickupTime: s.pickupTime,
          dropTime: s.dropTime,
          waitingMinutes: s.waitingMinutes,
        }));
      }

      if (stopsToAssign.length > 0) {
        const validation = validateRouteStopTimetable(stopsToAssign);
        if (!validation.valid) {
          throw new OperationsServiceError(validation.errors[0]!, 400, "INVALID_STOP_TIMETABLE", validation.errors);
        }
      }

      const priorMax = await tx.transportRoute.findFirst({
        where: { schoolId: scope.schoolId, code: input.code },
        orderBy: { version: "desc" },
        select: { id: true, version: true },
      });

      const route = await tx.transportRoute.create({
        data: {
          schoolId: scope.schoolId,
          branchId: vehicle.branchId,
          vehicleId: vehicle.id,
          code: input.code,
          name: input.name,
          routeType: input.routeType,
          academicSessionId: input.academicSessionId ?? null,
          startLocation: input.startLocation ?? null,
          destinationLocation: input.destinationLocation ?? null,
          estimatedDistanceKm: input.estimatedDistanceKm != null ? String(input.estimatedDistanceKm) : null,
          estimatedDurationMin: input.estimatedDurationMin ?? null,
          departureTime: input.departureTime ?? null,
          expectedArrivalTime: input.expectedArrivalTime ?? null,
          assignedDriverEmployeeId: input.assignedDriverEmployeeId ?? null,
          assignedConductorEmployeeId: input.assignedConductorEmployeeId ?? null,
          routeCapacity: input.routeCapacity ?? vehicle.passengerCapacity,
          feeCategoryCode: input.feeCategoryCode ?? null,
          publishStatus: input.publishStatus,
          version: (priorMax?.version ?? 0) + 1,
          supersedesRouteId: priorMax?.id ?? null,
          serviceDays: input.serviceDays,
          effectiveFrom: dateAtUtcStart(input.effectiveFrom),
          effectiveUntil: input.effectiveUntil ? dateAtUtcStart(input.effectiveUntil) : null,
          isActive: input.publishStatus === "PUBLISHED",
        },
      });

      if (stopsToAssign.length > 0) {
        await tx.transportRouteStop.createMany({
          data: stopsToAssign.map((st) => ({
            schoolId: scope.schoolId,
            routeId: route.id,
            stopId: st.stopId,
            stopOrder: st.stopOrder,
            pickupTime: st.pickupTime ?? null,
            dropTime: st.dropTime ?? null,
            waitingMinutes: st.waitingMinutes ?? 2,
          })),
        });
      }

      if (vehicle.status === "AVAILABLE" && route.isActive) {
        await tx.transportVehicle.update({ where: { id: vehicle.id }, data: { status: "ASSIGNED" } });
      }
      await recordAudit(tx, scope, {
        action: "TRANSPORT_ROUTE_CREATED_EXTENDED",
        entityType: "TransportRoute",
        entityId: route.id,
        metadata: { code: route.code, version: route.version },
      });
      return route;
    },
    { requestedBranchId: input.branchId },
  );
}

export async function reorderRouteStopsAndPublish(routeId: string, rawInput: unknown) {
  const input = reorderRouteStopsSchema.parse(rawInput);
  const validation = validateRouteStopTimetable(input.stops);
  if (!validation.valid) {
    throw new OperationsServiceError(validation.errors[0]!, 400, "INVALID_STOP_TIMETABLE", validation.errors);
  }
  return runOperationsTransaction("transport.manage_routes", async (tx, scope) => {
    const route = await tx.transportRoute.findFirst({ where: { id: routeId, schoolId: scope.schoolId } });
    if (!route) throw new OperationsServiceError("Transport route not found.", 404, "ROUTE_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.manage_routes", route.branchId);

    const activeRunningTrip = await tx.transportTrip.findFirst({
      where: { schoolId: scope.schoolId, routeId: route.id, status: "IN_PROGRESS" },
      select: { id: true },
    });
    if (activeRunningTrip) {
      throw new OperationsServiceError(
        "Active in-progress trip is running on this route version; create a new version instead of mutating live stop sequence.",
        409,
        "ACTIVE_TRIP_PROTECTION",
      );
    }

    await tx.transportRouteStop.deleteMany({ where: { schoolId: scope.schoolId, routeId: route.id } });
    await tx.transportRouteStop.createMany({
      data: input.stops.map((st) => ({
        schoolId: scope.schoolId,
        routeId: route.id,
        stopId: st.stopId,
        stopOrder: st.stopOrder,
        pickupTime: st.pickupTime ?? null,
        dropTime: st.dropTime ?? null,
        waitingMinutes: st.waitingMinutes ?? 2,
      })),
    });

    const updated = await tx.transportRoute.update({
      where: { id: route.id },
      data: {
        ...(input.publish ? { publishStatus: "PUBLISHED", isActive: true } : {}),
        ...(input.diversionNote !== undefined ? { isDiverted: Boolean(input.diversionNote), diversionNote: input.diversionNote } : {}),
      },
    });
    await recordAudit(tx, scope, {
      action: "TRANSPORT_ROUTE_STOPS_REORDERED",
      entityType: "TransportRoute",
      entityId: route.id,
      metadata: { stopCount: input.stops.length, published: input.publish },
    });
    return updated;
  });
}

export async function manageAllocationLifecycle(allocationId: string, rawInput: unknown) {
  const input = allocationLifecycleActionSchema.parse(rawInput);
  return runOperationsTransaction("transport.assign_students", async (tx, scope) => {
    const allocation = await tx.studentTransportAllocation.findFirst({
      where: { id: allocationId, schoolId: scope.schoolId },
    });
    if (!allocation) throw new OperationsServiceError("Transport allocation not found.", 404, "ALLOCATION_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.assign_students", allocation.branchId);

    const nextRouteId = input.routeId ?? allocation.routeId;
    if (input.action === "RESUME" || input.action === "TRANSFER") {
      const targetRoute = await tx.transportRoute.findFirst({
        where: { id: nextRouteId, schoolId: scope.schoolId, isActive: true },
      });
      if (!targetRoute) throw new OperationsServiceError("Target active transport route not found.", 404, "ROUTE_NOT_FOUND");
      await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${targetRoute.vehicleId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      const vehicle = await tx.transportVehicle.findFirstOrThrow({
        where: { id: targetRoute.vehicleId, schoolId: scope.schoolId },
        select: { passengerCapacity: true, approvedStudentCapacity: true },
      });
      const capacity = vehicle.approvedStudentCapacity ?? vehicle.passengerCapacity;
      const activeCount = await tx.studentTransportAllocation.count({
        where: { schoolId: scope.schoolId, routeId: targetRoute.id, status: "ACTIVE", id: { not: allocation.id } },
      });
      if (activeCount >= capacity) {
        throw new OperationsServiceError("Target vehicle has reached authorized student capacity.", 409, "VEHICLE_CAPACITY_EXCEEDED");
      }
    }

    const updated = await tx.studentTransportAllocation.update({
      where: { id: allocation.id },
      data: {
        ...(input.action === "SUSPEND" ? { status: "SUSPENDED", suspendedFrom: input.suspendedFrom ? dateAtUtcStart(input.suspendedFrom) : new Date(), suspendedUntil: input.suspendedUntil ? dateAtUtcStart(input.suspendedUntil) : null } : {}),
        ...(input.action === "RESUME" ? { status: "ACTIVE", suspendedFrom: null, suspendedUntil: null } : {}),
        ...(input.action === "CANCEL" ? { status: "CANCELLED" } : {}),
        ...(input.action === "TRANSFER" || input.action === "UPDATE"
          ? {
              routeId: nextRouteId,
              ...(input.pickupRouteStopId !== undefined ? { pickupRouteStopId: input.pickupRouteStopId } : {}),
              ...(input.dropRouteStopId !== undefined ? { dropRouteStopId: input.dropRouteStopId } : {}),
              ...(input.serviceMode !== undefined ? { serviceMode: input.serviceMode } : {}),
              ...(input.feeCategoryCode !== undefined ? { feeCategoryCode: input.feeCategoryCode } : {}),
              ...(input.pickupInstructions !== undefined ? { pickupInstructions: input.pickupInstructions } : {}),
              ...(input.effectiveUntil !== undefined ? { effectiveUntil: input.effectiveUntil ? dateAtUtcStart(input.effectiveUntil) : null } : {}),
            }
          : {}),
        ...(input.reason !== undefined ? { remarks: input.reason } : {}),
      },
    });
    await recordAudit(tx, scope, {
      action: `STUDENT_TRANSPORT_${input.action}`,
      entityType: "StudentTransportAllocation",
      entityId: allocation.id,
      metadata: { routeId: nextRouteId, reason: input.reason ?? null },
    });
    return updated;
  });
}

export async function getPreTripChecklist(tripId: string) {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const trip = await tx.transportTrip.findFirst({ where: { id: tripId, schoolId: scope.schoolId } });
    if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.view", trip.branchId);
    return tx.transportPreTripChecklist.findFirst({ where: { schoolId: scope.schoolId, tripId: trip.id } });
  });
}

export async function submitPreTripChecklist(rawInput: unknown) {
  const input = submitPreTripChecklistSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_trips", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const trip = await tx.transportTrip.findFirst({ where: { id: input.tripId, schoolId: scope.schoolId } });
    if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.manage_trips", trip.branchId);

    const evaluation = evaluatePreTripChecklistReadiness(input.items);
    if (input.mode === "CLEAR" && !evaluation.mandatoryPassed) {
      throw new OperationsServiceError(
        `Cannot clear trip with failed mandatory safety checks: ${evaluation.failedMandatoryCodes.join(", ")}`,
        409,
        "MANDATORY_SAFETY_CHECK_FAILED",
      );
    }

    const nextChecklistStatus =
      input.mode === "FLAG_ISSUE"
        ? "ISSUE_FLAGGED"
        : input.mode === "CLEAR"
          ? "CLEARED"
          : input.mode === "SUBMIT"
            ? "SUBMITTED"
            : "DRAFT";

    const checklist = await tx.transportPreTripChecklist.upsert({
      where: { schoolId_tripId: { schoolId: scope.schoolId, tripId: trip.id } },
      create: {
        schoolId: scope.schoolId,
        branchId: trip.branchId,
        tripId: trip.id,
        vehicleId: trip.vehicleId,
        inspectorUserId: scope.actor.userId,
        status: nextChecklistStatus,
        itemsJson: input.items,
        mandatoryPassed: evaluation.mandatoryPassed,
        photoFileAssetId: input.photoFileAssetId ?? null,
        clearanceRemarks: input.clearanceRemarks ?? null,
        clearedByUserId: input.mode === "CLEAR" ? scope.actor.userId : null,
        clearedAt: input.mode === "CLEAR" ? new Date() : null,
        idempotencyKey: input.idempotencyKey,
      },
      update: {
        status: nextChecklistStatus,
        itemsJson: input.items,
        mandatoryPassed: evaluation.mandatoryPassed,
        ...(input.photoFileAssetId !== undefined ? { photoFileAssetId: input.photoFileAssetId } : {}),
        ...(input.clearanceRemarks !== undefined ? { clearanceRemarks: input.clearanceRemarks } : {}),
        ...(input.mode === "CLEAR" ? { clearedByUserId: scope.actor.userId, clearedAt: new Date() } : {}),
      },
    });

    if (input.mode === "CLEAR" && ["DRAFT", "SCHEDULED", "AWAITING_READINESS"].includes(trip.status)) {
      await tx.transportTrip.update({ where: { id: trip.id }, data: { status: "READY" } });
    } else if (input.mode === "FLAG_ISSUE") {
      await tx.transportTrip.update({ where: { id: trip.id }, data: { status: "ASSISTANCE_REQUIRED" } });
    }

    await recordAudit(tx, scope, {
      action: `TRANSPORT_PRETRIP_CHECKLIST_${nextChecklistStatus}`,
      entityType: "TransportPreTripChecklist",
      entityId: checklist.id,
      metadata: { tripId: trip.id, mandatoryPassed: evaluation.mandatoryPassed },
    });
    return checklist;
  });
}

export async function createTransportTripExtended(rawInput: unknown) {
  const input = createTransportTripExtendedSchema.parse(rawInput);
  try {
    return await runOperationsTransaction(
      "transport.manage_trips",
      async (tx, scope) => {
        await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
        const existing = await tx.transportTrip.findUnique({
          where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } },
        });
        if (existing) return existing;

        const route = await tx.transportRoute.findFirst({ where: { id: input.routeId, schoolId: scope.schoolId, isActive: true } });
        if (!route) throw new OperationsServiceError("Active route was not found.", 404, "ROUTE_NOT_FOUND");
        await assertOperationsBranchAccess(tx, scope, "transport.manage_trips", route.branchId);

        const vehicleId = input.vehicleId ?? route.vehicleId;
        await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${vehicleId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
        const vehicle = await tx.transportVehicle.findFirstOrThrow({ where: { id: vehicleId, schoolId: scope.schoolId } });
        if (!["AVAILABLE", "ASSIGNED"].includes(vehicle.status)) {
          throw new OperationsServiceError(`Vehicle ${vehicle.vehicleNo} is ${vehicle.status} and cannot be scheduled.`, 409, "VEHICLE_UNAVAILABLE");
        }

        const tripDate = dateAtUtcStart(input.tripDate);
        const driverId = input.driverEmployeeId ?? route.assignedDriverEmployeeId ?? null;
        if (driverId) {
          const conflictingDriverTrip = await tx.transportTrip.findFirst({
            where: {
              schoolId: scope.schoolId,
              driverEmployeeId: driverId,
              tripDate,
              direction: input.direction,
              status: { in: ["SCHEDULED", "AWAITING_READINESS", "READY", "IN_PROGRESS"] },
            },
            select: { id: true },
          });
          if (conflictingDriverTrip) {
            throw new OperationsServiceError("Assigned driver already has a scheduled trip in this slot.", 409, "DRIVER_DOUBLE_BOOKED");
          }
        }

        const tripNumber = await nextTenantNumber(
          tx,
          { schoolId: scope.schoolId, branchId: route.branchId ?? undefined, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
          { seriesKey: "TRN_TRIP", prefix: "TRP-", padding: 6 },
        );

        const trip = await tx.transportTrip.create({
          data: {
            schoolId: scope.schoolId,
            branchId: route.branchId,
            tripNumber,
            academicSessionId: input.academicSessionId ?? route.academicSessionId ?? null,
            tripCategory: input.tripCategory,
            routeId: route.id,
            vehicleId,
            driverEmployeeId: driverId,
            attendantEmployeeId: input.attendantEmployeeId ?? route.assignedConductorEmployeeId ?? null,
            tripDate,
            direction: input.direction,
            scheduledDepartAt: new Date(input.scheduledDepartAt),
            expectedCompleteAt: input.expectedCompleteAt ? new Date(input.expectedCompleteAt) : null,
            instructions: input.instructions ?? null,
            schoolEventId: input.schoolEventId ?? null,
            status: input.initialStatus,
            idempotencyKey: input.idempotencyKey,
            createdByUserId: scope.actor.userId,
          },
        });

        await recordAudit(tx, scope, {
          action: "TRANSPORT_TRIP_CREATED_EXTENDED",
          entityType: "TransportTrip",
          entityId: trip.id,
          metadata: { tripNumber, category: input.tripCategory },
        });
        return trip;
      },
      { requestedBranchId: input.branchId },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new OperationsServiceError("Duplicate trip creation request.", 409, "DUPLICATE_TRIP");
    }
    throw error;
  }
}

export async function recordExtendedPassengerEvent(tripId: string, rawInput: unknown) {
  const input = recordExtendedPassengerEventSchema.parse(rawInput);
  return runOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const prior = await tx.transportTripEvent.findUnique({
      where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } },
    });
    if (prior) return prior;

    await tx.$queryRaw`SELECT "id" FROM "transport_trips" WHERE "id" = ${tripId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const trip = await tx.transportTrip.findFirst({ where: { id: tripId, schoolId: scope.schoolId } });
    if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.record_attendance", trip.branchId);
    if (!["IN_PROGRESS", "DELAYED"].includes(trip.status)) {
      throw new OperationsServiceError("Passenger attendance requires an active in-progress or delayed trip.", 409, "TRIP_NOT_ACTIVE");
    }

    const routeStop = await tx.transportRouteStop.findFirst({
      where: { id: input.stopId, routeId: trip.routeId, schoolId: scope.schoolId },
      select: { id: true },
    });
    if (!routeStop) throw new OperationsServiceError("Stop does not belong to this trip route.", 409, "STOP_ROUTE_MISMATCH");

    const allocation = await tx.studentTransportAllocation.findFirst({
      where: {
        schoolId: scope.schoolId,
        studentId: input.studentId,
        routeId: trip.routeId,
        status: "ACTIVE",
        effectiveFrom: { lte: trip.tripDate },
        OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: trip.tripDate } }],
      },
      select: { id: true, pickupRouteStopId: true, dropRouteStopId: true },
    });
    if (!allocation) {
      throw new OperationsServiceError("Student has no active allocation for this trip route.", 409, "STUDENT_NOT_ALLOCATED");
    }

    // Never allow DROP boarding at school without validating drop stop on handover events, while allowing SCHOOL_BOARDED at any route stop (campus departure).
    if (
      trip.direction === "PICKUP" &&
      (input.eventType === "BOARDED" || input.eventType === "PICKUP_ABSENT") &&
      allocation.pickupRouteStopId &&
      allocation.pickupRouteStopId !== input.stopId
    ) {
      throw new OperationsServiceError("Pickup event must match the student's allocated pickup stop.", 409, "PICKUP_STOP_MISMATCH");
    }

    if (trip.direction === "DROP" && (input.eventType === "HANDED_OVER" || input.eventType === "DROPPED")) {
      if (allocation.dropRouteStopId && allocation.dropRouteStopId !== input.stopId) {
        throw new OperationsServiceError("Handover must be confirmed at the student's allocated drop stop.", 409, "DROP_STOP_MISMATCH");
      }
      if (!input.recipientName || !input.verificationMethod) {
        throw new OperationsServiceError(
          "Authorized guardian recipient name and verification method are mandatory before recording student handover.",
          409,
          "GUARDIAN_VERIFICATION_REQUIRED",
        );
      }
    }

    if (trip.direction === "DROP" && (input.eventType === "SCHOOL_BOARDED" || input.eventType === "BOARDED")) {
      const startOfDay = new Date(trip.tripDate);
      startOfDay.setUTCHours(0, 0, 0, 0);
      const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
      const earlyRelease = await tx.studentPickupRelease.findFirst({
        where: {
          schoolId: scope.schoolId,
          studentId: input.studentId,
          status: "RELEASED",
          releasedAt: { gte: startOfDay, lt: endOfDay },
        },
        select: { id: true, pickupPersonName: true },
      });
      if (earlyRelease) {
        throw new OperationsServiceError(
          `Student was already released via Reception Early Departure (${earlyRelease.pickupPersonName}) and must not board the afternoon drop bus.`,
          409,
          "EARLY_DEPARTURE_RELEASED",
        );
      }
    }

    if (trip.direction === "DROP" && (input.eventType === "HANDED_OVER" || input.eventType === "DROPPED" || input.eventType === "GUARDIAN_UNAVAILABLE")) {
      const boarded = await tx.transportTripEvent.findFirst({
        where: {
          schoolId: scope.schoolId,
          tripId: trip.id,
          studentId: input.studentId,
          eventType: { in: ["SCHOOL_BOARDED", "BOARDED"] },
        },
        select: { id: true },
      });
      if (!boarded) {
        throw new OperationsServiceError("Student must be confirmed as boarded at school before stop handover.", 409, "SCHOOL_BOARDING_REQUIRED");
      }
    }

    const event = await tx.transportTripEvent.create({
      data: {
        schoolId: scope.schoolId,
        branchId: trip.branchId,
        tripId: trip.id,
        studentId: input.studentId,
        routeStopId: routeStop.id,
        eventType: input.eventType,
        sourceMethod: input.sourceMethod,
        reason: input.reason ?? null,
        recipientName: input.recipientName ?? null,
        recipientRelation: input.recipientRelation ?? null,
        verificationMethod: input.verificationMethod ?? null,
        handoverFileAssetId: input.handoverFileAssetId ?? null,
        idempotencyKey: input.idempotencyKey,
        actorUserId: scope.actor.userId,
      },
    });

    await recordAudit(tx, scope, {
      action: `TRANSPORT_PASSENGER_${input.eventType}`,
      entityType: "TransportTripEvent",
      entityId: event.id,
      metadata: { tripId: trip.id, studentId: input.studentId, sourceMethod: input.sourceMethod },
    });
    return event;
  });
}

export async function getTripReconciliationDetails(tripId: string) {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const trip = await tx.transportTrip.findFirst({ where: { id: tripId, schoolId: scope.schoolId } });
    if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.view", trip.branchId);

    const startOfDay = new Date(trip.tripDate);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);

    const [allocations, events, checklist, earlyReleases] = await Promise.all([
      tx.studentTransportAllocation.findMany({
        where: {
          schoolId: scope.schoolId,
          routeId: trip.routeId,
          status: "ACTIVE",
          serviceMode: { in: ["BOTH", trip.direction === "DROP" ? "DROP" : "PICKUP"] },
          effectiveFrom: { lte: trip.tripDate },
          OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: trip.tripDate } }],
        },
        select: { studentId: true, pickupRouteStopId: true, dropRouteStopId: true },
      }),
      tx.transportTripEvent.findMany({
        where: { schoolId: scope.schoolId, tripId: trip.id },
        orderBy: { occurredAt: "asc" },
      }),
      tx.transportPreTripChecklist.findFirst({ where: { schoolId: scope.schoolId, tripId: trip.id } }),
      trip.direction === "DROP"
        ? tx.studentPickupRelease.findMany({
            where: {
              schoolId: scope.schoolId,
              status: "RELEASED",
              releasedAt: { gte: startOfDay, lt: endOfDay },
            },
            select: { studentId: true },
          })
        : [],
    ]);

    const studentIds = allocations.map((a) => a.studentId);
    const [students, guardians, routeStops] = await Promise.all([
      studentIds.length
        ? tx.student.findMany({
            where: { schoolId: scope.schoolId, id: { in: studentIds } },
            select: { id: true, preferredDisplayName: true, admissionNumber: true },
          })
        : [],
      studentIds.length && trip.direction === "DROP"
        ? tx.studentGuardianRelationship.findMany({
            where: {
              schoolId: scope.schoolId,
              studentId: { in: studentIds },
              status: "ACTIVE",
              isAuthorizedPickup: true,
              verifiedAt: { not: null },
              revokedAt: null,
            },
            select: {
              id: true,
              studentId: true,
              relationshipType: true,
              guardian: { select: { fullName: true } },
            },
          })
        : [],
      tx.transportRouteStop.findMany({
        where: { schoolId: scope.schoolId, routeId: trip.routeId },
        orderBy: { stopOrder: "asc" },
      }),
    ]);

    const stopMap = new Map(
      (
        await tx.transportStop.findMany({
          where: { schoolId: scope.schoolId, id: { in: routeStops.map((rs) => rs.stopId) } },
          select: { id: true, name: true },
        })
      ).map((s) => [s.id, s.name]),
    );
    const routeStopNameById = new Map(routeStops.map((rs) => [rs.id, stopMap.get(rs.stopId) ?? "Stop"]));
    const studentMap = new Map(students.map((s) => [s.id, s]));

    const earlyReleasedSet = new Set(earlyReleases.map((r) => r.studentId));
    const expectedPassengers = allocations.map((a) => {
      const stu = studentMap.get(a.studentId);
      const stopId = trip.direction === "DROP" ? (a.dropRouteStopId ?? routeStops[0]?.id ?? "") : (a.pickupRouteStopId ?? routeStops[0]?.id ?? "");
      const latestEv = [...events].reverse().find((ev) => ev.studentId === a.studentId);
      return {
        studentId: a.studentId,
        studentName: stu?.preferredDisplayName ?? "Student",
        admissionNumber: stu?.admissionNumber ?? null,
        stopId,
        stopName: routeStopNameById.get(stopId) ?? null,
        earlyDepartureReleased: earlyReleasedSet.has(a.studentId),
        latestEventType: latestEv?.eventType ?? null,
        authorizedGuardians: guardians
          .filter((g) => g.studentId === a.studentId)
          .map((g) => ({
            relationshipId: g.id,
            fullName: g.guardian.fullName,
            relation: g.relationshipType,
          })),
      };
    });

    const checklistCleared = checklist?.status === "CLEARED" && checklist.mandatoryPassed;
    const summary = reconcileFullTripPassengers(
      trip.direction === "DROP" ? "DROP" : "PICKUP",
      expectedPassengers.map((p) => ({ studentId: p.studentId, studentName: p.studentName })),
      events,
      checklistCleared,
    );

    return { trip, checklistCleared, expectedPassengers, events, summary };
  });
}

export async function completeTripWithReconciliation(tripId: string, rawInput: unknown) {
  const input = reconcileTripCompleteSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_trips", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    await tx.$queryRaw`SELECT "id" FROM "transport_trips" WHERE "id" = ${tripId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const trip = await tx.transportTrip.findFirst({ where: { id: tripId, schoolId: scope.schoolId } });
    if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.manage_trips", trip.branchId);

    if (!canTransitionExtendedTripStatus(trip.status as ExtendedTransportTripStatus, "COMPLETED")) {
      throw new OperationsServiceError(`Trip in status ${trip.status} cannot be reconciled to COMPLETED.`, 409, "TRIP_TRANSITION_INVALID");
    }

    const [allocations, events, checklist] = await Promise.all([
      tx.studentTransportAllocation.findMany({
        where: {
          schoolId: scope.schoolId,
          routeId: trip.routeId,
          status: "ACTIVE",
          serviceMode: { in: ["BOTH", trip.direction === "DROP" ? "DROP" : "PICKUP"] },
          effectiveFrom: { lte: trip.tripDate },
          OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: trip.tripDate } }],
        },
        select: { studentId: true },
      }),
      tx.transportTripEvent.findMany({ where: { schoolId: scope.schoolId, tripId: trip.id } }),
      tx.transportPreTripChecklist.findFirst({ where: { schoolId: scope.schoolId, tripId: trip.id } }),
    ]);

    const checklistCleared = !checklist || (checklist.status === "CLEARED" && checklist.mandatoryPassed);
    const reconciliation = reconcileFullTripPassengers(
      trip.direction === "DROP" ? "DROP" : "PICKUP",
      allocations.map((a) => ({ studentId: a.studentId })),
      events,
      checklistCleared,
    );

    if (!reconciliation.canCloseTrip) {
      throw new OperationsServiceError(
        `Cannot close trip: ${reconciliation.unresolvedCount} passenger check(s) or mandatory pre-trip clearance remain unresolved.`,
        409,
        "TRIP_RECONCILIATION_INCOMPLETE",
        reconciliation.items.filter((i) => i.status !== "RECONCILED"),
      );
    }

    const updated = await tx.transportTrip.update({
      where: { id: trip.id },
      data: {
        status: "COMPLETED",
        actualArriveAt: new Date(),
        reconciledAt: new Date(),
        reconciledByUserId: scope.actor.userId,
        finalClearanceConfirmed: input.finalClearanceConfirmed,
      },
    });

    await recordAudit(tx, scope, {
      action: "TRANSPORT_TRIP_RECONCILED_COMPLETED",
      entityType: "TransportTrip",
      entityId: trip.id,
      metadata: {
        totalExpected: reconciliation.totalExpected,
        reconciledCount: reconciliation.reconciledCount,
        remarks: input.remarks ?? null,
      },
    });
    return { trip: updated, reconciliation };
  });
}

export async function reportTripDelayAndNotify(tripId: string, rawInput: unknown) {
  const input = reportTripDelaySchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_trips", async (tx, scope) => {
    await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
    const trip = await tx.transportTrip.findFirst({ where: { id: tripId, schoolId: scope.schoolId } });
    if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.manage_trips", trip.branchId);

    const updated = await tx.transportTrip.update({
      where: { id: trip.id },
      data: {
        status: "DELAYED",
        delayMinutes: input.delayMinutes,
        delayReason: input.note ? `${input.reason}: ${input.note}` : input.reason,
      },
    });

    let notifiedCount = 0;
    let skippedDuplicate = false;

    if (input.notifyParents) {
      const allocs = await tx.studentTransportAllocation.findMany({
        where: { schoolId: scope.schoolId, routeId: trip.routeId, status: "ACTIVE" },
        select: { studentId: true },
      });
      const studentIds = allocs.map((a) => a.studentId);
      const rels = studentIds.length
        ? await tx.studentGuardianRelationship.findMany({
            where: {
              schoolId: scope.schoolId,
              studentId: { in: studentIds },
              status: "ACTIVE",
              revokedAt: null,
            },
            select: { guardianId: true },
          })
        : [];
      const guardianIds = Array.from(new Set(rels.map((r) => r.guardianId)));
      const guardianLinks = guardianIds.length
        ? await tx.guardianAccountLink.findMany({
            where: { schoolId: scope.schoolId, guardianId: { in: guardianIds }, status: "ACTIVE" },
            select: { userId: true },
          })
        : [];
      const userIds = Array.from(new Set(guardianLinks.map((g) => g.userId)));

      if (userIds.length > 0) {
        const recent = await tx.schoolNotification.findFirst({
          where: { schoolId: scope.schoolId, entityType: "TransportTrip", entityId: trip.id, category: "transport" },
          orderBy: { createdAt: "desc" },
          select: { createdAt: true },
        });
        if (shouldDeduplicateNotification(recent?.createdAt, 15)) {
          skippedDuplicate = true;
        } else {
          const safeCopy = sanitizeLockScreenNotification({
            category: "VEHICLE_DELAY",
            title: "School Transport Delay Update",
            body: `Assigned transport route is delayed by approximately ${input.delayMinutes} minutes (${input.reason}).`,
          });
          await tx.schoolNotification.createMany({
            data: userIds.map((recipientUserId) => ({
              schoolId: scope.schoolId,
              branchId: trip.branchId,
              recipientUserId,
              category: "transport",
              severity: "WARNING",
              title: safeCopy.title,
              body: safeCopy.body,
              actionHref: "/portal/parent/transport",
              entityType: "TransportTrip",
              entityId: trip.id,
              dedupeKey: `trip-delay:${trip.id}:${Math.floor(Date.now() / (15 * 60_000))}`,
            })),
            skipDuplicates: true,
          });
          notifiedCount = userIds.length;
        }
      }
    }

    await recordAudit(tx, scope, {
      action: "TRANSPORT_TRIP_DELAY_REPORTED",
      entityType: "TransportTrip",
      entityId: trip.id,
      metadata: { delayMinutes: input.delayMinutes, notifiedCount, skippedDuplicate },
    });
    return { trip: updated, notifiedCount, skippedDuplicate };
  });
}

export async function updateTripStopProgress(
  tripId: string,
  rawInput: { routeStopId: string; status: "PENDING" | "ARRIVED" | "COMPLETED" | "SKIPPED" | "DIVERTED"; note?: string },
) {
  const body = z
    .object({
      routeStopId: z.string().uuid(),
      status: z.enum(["PENDING", "ARRIVED", "COMPLETED", "SKIPPED", "DIVERTED"]),
      note: z.string().trim().max(300).optional(),
    })
    .parse(rawInput);

  return runOperationsTransaction("transport.manage_trips", async (tx, scope) => {
    const trip = await tx.transportTrip.findFirst({ where: { id: tripId, schoolId: scope.schoolId } });
    if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.manage_trips", trip.branchId);

    const routeStop = await tx.transportRouteStop.findFirst({
      where: { id: body.routeStopId, schoolId: scope.schoolId, routeId: trip.routeId },
    });
    if (!routeStop) throw new OperationsServiceError("Stop does not belong to trip route.", 404, "STOP_NOT_FOUND");

    const now = new Date();
    const record = await tx.transportTripStopProgress.upsert({
      where: { schoolId_tripId_routeStopId: { schoolId: scope.schoolId, tripId: trip.id, routeStopId: routeStop.id } },
      create: {
        schoolId: scope.schoolId,
        branchId: trip.branchId,
        tripId: trip.id,
        routeStopId: routeStop.id,
        scheduledTime: trip.direction === "DROP" ? routeStop.dropTime : routeStop.pickupTime,
        actualArriveAt: body.status === "ARRIVED" ? now : null,
        actualDepartAt: body.status === "COMPLETED" ? now : null,
        status: body.status,
        note: body.note ?? null,
        updatedByUserId: scope.actor.userId,
      },
      update: {
        status: body.status,
        ...(body.status === "ARRIVED" ? { actualArriveAt: now } : {}),
        ...(body.status === "COMPLETED" ? { actualDepartAt: now } : {}),
        ...(body.note !== undefined ? { note: body.note } : {}),
        updatedByUserId: scope.actor.userId,
      },
    });
    return record;
  });
}
