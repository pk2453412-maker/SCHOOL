import "server-only";
import { createHash } from "node:crypto";
import { writeAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import { nextTenantNumber } from "@arclivo/database/numbering";
import {
  allocateTransportStudentSchema,
  assertReplacementVehicleCapacity,
  assertTransportCapacity,
  driverManifestSchema,
  driverLocationPrefix,
  assertTransportTripTransition,
  assertVehicleCanBeScheduled,
  createRouteSchema,
  createTransportTripSchema,
  createVehicleSchema,
  cancelTransportAllocationSchema,
  listVehicleDocumentsQuerySchema,
  replaceRouteVehicleSchema,
  sortAndValidateStops,
  transportOperationalExpenseSchema,
  transportTelemetryIngestSchema,
  tripPassengerEventSchema,
  updateVehicleSchema,
  vehicleDocumentSchema,
  vehicleDocumentVerificationSchema,
  verifyTrackingEvent,
  updateTransportTripStatusSchema,
} from "@arclivo/operations/transport";
import { getEffectiveSchoolAuthorizationSummaryInTransaction } from "@arclivo/permissions/server";
import {
  assertOperationsBranchAccess,
  lockOperationsIdempotencyKey,
  OperationsServiceError,
  runOperationsTransaction,
  type OperationsTransactionScope,
} from "./operations-auth";

import { prepareDriverDeparture, requireDriverCompletion } from "./driver-workflow.service";
import { enrichDriverWorkspaceData } from "./driver-extended.service";
import {
  assertDriverTripBranchAccess,
  getActiveDriverEmployeeLinks,
  runDriverOperationsTransaction,
} from "./driver-auth.helper";

function dateAtUtcStart(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

async function recordOperationsAudit(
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
  const hasUnscopedAssigned = (summary.scopedGrants ?? []).some(
    (grant) =>
      grant.permissionKey === permission &&
      grant.scopes.includes("ASSIGNED") &&
      grant.branchId === null,
  );
  if (scope.branchId)
    return {
      branchIds: [scope.branchId],
      includeUnassigned: hasSchoolScope || hasUnscopedAssigned,
    };
  if (hasSchoolScope) return { branchIds: null as string[] | null, includeUnassigned: true };
  const rows = await tx.branchMembership.findMany({
    where: { schoolId: scope.schoolId, membershipId: scope.actor.membershipId!, isActive: true },
    select: { branchId: true },
  });
  if (rows.length === 0 && hasUnscopedAssigned) {
    return { branchIds: null as string[] | null, includeUnassigned: true };
  }
  return { branchIds: rows.map((row) => row.branchId), includeUnassigned: hasUnscopedAssigned };
}

async function requireFleetRead(tx: Prisma.TransactionClient, scope: OperationsTransactionScope) {
  const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, scope.actor);
  const allowed = summary.grants.some(
    (grant) =>
      grant.permissionKey === "transport.view" &&
      (grant.scopes.includes("SCHOOL") || grant.scopes.includes("BRANCH")),
  );
  if (!allowed)
    throw new OperationsServiceError(
      "Fleet lists require branch or school transport access.",
      403,
      "TRANSPORT_FLEET_VIEW_FORBIDDEN",
    );
}

export async function isAssignedTransportWorkspace() {
  return runDriverOperationsTransaction("transport.view", async (tx, scope) => {
    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, scope.actor);
    return (
      (summary.scopedGrants ?? []).some(
        (grant) => grant.permissionKey === "transport.view" && grant.scopes.includes("ASSIGNED"),
      ) && !summary.grants.some((grant) => grant.permissionKey === "transport.view")
    );
  });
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

export async function listTransportVehicles(input: {
  status?: "AVAILABLE" | "ASSIGNED" | "UNDER_MAINTENANCE" | "OUT_OF_SERVICE" | "RETIRED";
  cursor?: string;
  limit?: number;
}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    await requireFleetRead(tx, scope);
    const visibility = await branchVisibility(tx, scope, "transport.view");
    return tx.transportVehicle.findMany({
      where: {
        schoolId: scope.schoolId,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        ...(input.status ? { status: input.status } : {}),
        ...(input.cursor ? { id: { lt: input.cursor } } : {}),
      },
      orderBy: [{ vehicleNo: "asc" }],
      take: limit,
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
    });
  });
}

export async function updateTransportVehicle(vehicleId: string, rawInput: unknown) {
  const input = updateVehicleSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_vehicles", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${vehicleId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const vehicle = await tx.transportVehicle.findFirst({
      where: { id: vehicleId, schoolId: scope.schoolId },
    });
    if (!vehicle)
      throw new OperationsServiceError(
        "Transport vehicle was not found.",
        404,
        "VEHICLE_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "transport.manage_vehicles", vehicle.branchId);
    if (vehicle.status === "RETIRED" && input.status && input.status !== "RETIRED") {
      throw new OperationsServiceError(
        "Retired vehicles cannot be reactivated directly.",
        409,
        "VEHICLE_RETIRED",
      );
    }
    if (input.status && ["UNDER_MAINTENANCE", "OUT_OF_SERVICE", "RETIRED"].includes(input.status)) {
      const activeTripCount = await tx.transportTrip.count({
        where: { schoolId: scope.schoolId, vehicleId: vehicle.id, status: "IN_PROGRESS" },
      });
      if (activeTripCount > 0) {
        throw new OperationsServiceError(
          "Finish or reassign the in-progress trip before removing this vehicle from service.",
          409,
          "VEHICLE_IN_ACTIVE_TRIP",
        );
      }
    }
    if (
      input.passengerCapacity !== undefined &&
      input.passengerCapacity < vehicle.passengerCapacity
    ) {
      const activeRoutes = await tx.transportRoute.findMany({
        where: { schoolId: scope.schoolId, vehicleId: vehicle.id, isActive: true },
        select: { id: true },
      });
      for (const route of activeRoutes) {
        const activeAllocations = await tx.studentTransportAllocation.count({
          where: { schoolId: scope.schoolId, routeId: route.id, status: "ACTIVE" },
        });
        try {
          assertTransportCapacity({
            capacity: input.passengerCapacity,
            activePassengers: activeAllocations,
            requestedSeats: 0,
          });
        } catch {
          throw new OperationsServiceError(
            `Cannot reduce seats below ${activeAllocations} active student allocations on assigned route.`,
            409,
            "TRANSPORT_CAPACITY_EXCEEDED",
          );
        }
      }
    }
    const updated = await tx.transportVehicle.update({
      where: { id: vehicle.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.vehicleType !== undefined ? { vehicleType: input.vehicleType } : {}),
        ...(input.manufacturer !== undefined ? { manufacturer: input.manufacturer } : {}),
        ...(input.model !== undefined ? { model: input.model } : {}),
        ...(input.gpsDeviceRef !== undefined ? { gpsDeviceRef: input.gpsDeviceRef } : {}),
        ...(input.passengerCapacity !== undefined
          ? { passengerCapacity: input.passengerCapacity }
          : {}),
        ...(input.fuelType !== undefined ? { fuelType: input.fuelType } : {}),
        ...(input.odometerKm !== undefined
          ? { odometerKm: Math.max(vehicle.odometerKm, input.odometerKm) }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
    });
    await recordOperationsAudit(tx, scope, {
      action: "TRANSPORT_VEHICLE_UPDATED",
      entityType: "TransportVehicle",
      entityId: updated.id,
      metadata: {
        status: updated.status,
        odometerKm: updated.odometerKm,
        passengerCapacity: updated.passengerCapacity,
      },
    });
    return updated;
  });
}

export async function createTransportVehicle(rawInput: unknown) {
  const input = createVehicleSchema.parse(rawInput);
  const branchOption = input.branchId === undefined ? undefined : input.branchId;
  try {
    return await runOperationsTransaction(
      "transport.manage_vehicles",
      async (tx, scope) => {
        const vehicle = await tx.transportVehicle.create({
          data: {
            schoolId: scope.schoolId,
            branchId: input.branchId === undefined ? scope.branchId : input.branchId,
            vehicleNo: input.vehicleNo,
            registrationNo: input.registrationNo.toUpperCase(),
            name: input.name,
            vehicleType: input.vehicleType,
            manufacturer: input.manufacturer,
            model: input.model,
            gpsDeviceRef: input.gpsDeviceRef ?? null,
            passengerCapacity: input.passengerCapacity,
            fuelType: input.fuelType,
            odometerKm: input.odometerKm,
          },
        });
        await assertOperationsBranchAccess(
          tx,
          scope,
          "transport.manage_vehicles",
          vehicle.branchId,
        );
        await recordOperationsAudit(tx, scope, {
          action: "TRANSPORT_VEHICLE_CREATED",
          entityType: "TransportVehicle",
          entityId: vehicle.id,
        });
        return vehicle;
      },
      { requestedBranchId: branchOption },
    );
  } catch (error) {
    if (isUniqueConstraintError(error))
      throw new OperationsServiceError(
        "Vehicle number or registration number is already in use.",
        409,
        "DUPLICATE_VEHICLE",
      );
    throw error;
  }
}

export async function listTransportVehicleDocuments(rawInput: unknown = {}) {
  const input = listVehicleDocumentsQuerySchema.parse(rawInput);
  const limit = input.limit ?? 100;
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    await requireFleetRead(tx, scope);
    const visibility = await branchVisibility(tx, scope, "transport.view");
    const vehicles = await tx.transportVehicle.findMany({
      where: {
        schoolId: scope.schoolId,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        ...(input.vehicleId ? { id: input.vehicleId } : {}),
      },
      select: { id: true },
    });
    if (!vehicles.length) return [];
    const where: Prisma.TransportVehicleDocumentWhereInput = {
      schoolId: scope.schoolId,
      vehicleId: { in: vehicles.map((vehicle) => vehicle.id) },
    };
    if (input.expiringWithinDays !== undefined) {
      const deadline = new Date();
      deadline.setUTCDate(deadline.getUTCDate() + input.expiringWithinDays);
      where.expiresAt = { lte: new Date(`${deadline.toISOString().slice(0, 10)}T23:59:59.999Z`) };
    }
    return tx.transportVehicleDocument.findMany({
      where,
      orderBy: [{ expiresAt: "asc" }, { createdAt: "desc" }],
      take: limit,
    });
  });
}

export async function createTransportVehicleDocument(rawInput: unknown) {
  const input = vehicleDocumentSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_documents", async (tx, scope) => {
    const vehicle = await tx.transportVehicle.findFirst({
      where: { id: input.vehicleId, schoolId: scope.schoolId },
      select: { id: true, branchId: true },
    });
    if (!vehicle)
      throw new OperationsServiceError(
        "Transport vehicle was not found.",
        404,
        "VEHICLE_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "transport.manage_documents", vehicle.branchId);
    if (input.fileAssetId) {
      const file = await tx.fileAsset.findFirst({
        where: {
          id: input.fileAssetId,
          schoolId: scope.schoolId,
          visibility: "PRIVATE",
          lifecycleStatus: "ACTIVE",
        },
        select: { id: true, branchId: true },
      });
      if (!file)
        throw new OperationsServiceError(
          "A private, active school file is required for a linked vehicle document.",
          404,
          "DOCUMENT_FILE_NOT_FOUND",
        );
      if (vehicle.branchId && file.branchId && file.branchId !== vehicle.branchId)
        throw new OperationsServiceError(
          "Vehicle document file belongs to a different branch.",
          409,
          "BRANCH_MISMATCH",
        );
    }
    const document = await tx.transportVehicleDocument.create({
      data: {
        schoolId: scope.schoolId,
        vehicleId: vehicle.id,
        fileAssetId: input.fileAssetId,
        documentType: input.documentType,
        documentNumber: input.documentNumber,
        issuedAt: input.issuedAt ? dateAtUtcStart(input.issuedAt) : null,
        expiresAt: input.expiresAt ? dateAtUtcStart(input.expiresAt) : null,
        verificationStatus: "UNVERIFIED",
      },
    });
    await recordOperationsAudit(tx, scope, {
      action: "TRANSPORT_VEHICLE_DOCUMENT_RECORDED",
      entityType: "TransportVehicleDocument",
      entityId: document.id,
      metadata: {
        vehicleId: vehicle.id,
        documentType: input.documentType,
        hasFile: Boolean(input.fileAssetId),
      },
    });
    return document;
  });
}

export async function verifyTransportVehicleDocument(documentId: string, rawInput: unknown) {
  const input = vehicleDocumentVerificationSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_documents", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "transport_vehicle_documents" WHERE "id" = ${documentId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const document = await tx.transportVehicleDocument.findFirst({
      where: { id: documentId, schoolId: scope.schoolId },
    });
    if (!document)
      throw new OperationsServiceError(
        "Vehicle document was not found.",
        404,
        "VEHICLE_DOCUMENT_NOT_FOUND",
      );
    const vehicle = await tx.transportVehicle.findFirst({
      where: { id: document.vehicleId, schoolId: scope.schoolId },
      select: { branchId: true },
    });
    if (!vehicle)
      throw new OperationsServiceError(
        "Transport vehicle was not found.",
        404,
        "VEHICLE_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "transport.manage_documents", vehicle.branchId);
    if (document.verificationStatus === "VERIFIED" && input.status === "VERIFIED")
      throw new OperationsServiceError(
        "This document is already verified.",
        409,
        "DOCUMENT_ALREADY_VERIFIED",
      );
    const updated = await tx.transportVehicleDocument.update({
      where: { id: document.id },
      data: { verificationStatus: input.status },
    });
    await recordOperationsAudit(tx, scope, {
      action: `TRANSPORT_VEHICLE_DOCUMENT_${input.status}`,
      entityType: "TransportVehicleDocument",
      entityId: document.id,
      metadata: { vehicleId: document.vehicleId, reason: input.reason },
    });
    return updated;
  });
}

export async function listTransportRoutes(input: { cursor?: string; limit?: number }) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    await requireFleetRead(tx, scope);
    const visibility = await branchVisibility(tx, scope, "transport.view");
    const routes = await tx.transportRoute.findMany({
      where: {
        schoolId: scope.schoolId,
        isActive: true,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        ...(input.cursor ? { id: { lt: input.cursor } } : {}),
      },
      orderBy: [{ code: "asc" }, { version: "desc" }],
      take: limit,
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
      },
    });
    const stops =
      routes.length === 0
        ? []
        : await tx.transportRouteStop.findMany({
            where: { schoolId: scope.schoolId, routeId: { in: routes.map((route) => route.id) } },
            orderBy: [{ stopOrder: "asc" }],
            select: {
              id: true,
              routeId: true,
              stopId: true,
              stopOrder: true,
              pickupTime: true,
              dropTime: true,
            },
          });
    const stopIds = Array.from(new Set(stops.map((stop) => stop.stopId)));
    const stopRecords =
      stopIds.length === 0
        ? []
        : await tx.transportStop.findMany({
            where: { schoolId: scope.schoolId, id: { in: stopIds } },
            select: { id: true, code: true, name: true, latitude: true, longitude: true },
          });
    const stopById = new Map(stopRecords.map((stop) => [stop.id, stop]));
    return routes.map((route) => ({
      ...route,
      stops: stops
        .filter((stop) => stop.routeId === route.id)
        .map((stop) => ({ ...stop, stop: stopById.get(stop.stopId) ?? null })),
    }));
  });
}

export async function createTransportRoute(rawInput: unknown) {
  const input = createRouteSchema.parse(rawInput);
  const stops = sortAndValidateStops(input.stops);
  const branchOption = input.branchId === undefined ? undefined : input.branchId;
  return runOperationsTransaction(
    "transport.manage_routes",
    async (tx, scope) => {
      const routeBranchId = input.branchId === undefined ? scope.branchId : input.branchId;
      const vehicle = await tx.transportVehicle.findFirst({
        where: { id: input.vehicleId, schoolId: scope.schoolId },
        select: { id: true, branchId: true, status: true },
      });
      if (!vehicle)
        throw new OperationsServiceError("Transport vehicle not found.", 404, "VEHICLE_NOT_FOUND");
      await assertOperationsBranchAccess(tx, scope, "transport.manage_routes", vehicle.branchId);
      if (routeBranchId !== vehicle.branchId)
        throw new OperationsServiceError(
          "Route and assigned vehicle must belong to the same branch.",
          409,
          "BRANCH_MISMATCH",
        );
      await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${vehicle.id}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      const lockedVehicle = await tx.transportVehicle.findFirstOrThrow({
        where: { id: vehicle.id, schoolId: scope.schoolId },
        select: { status: true },
      });
      try {
        assertVehicleCanBeScheduled(lockedVehicle.status);
      } catch {
        throw new OperationsServiceError(
          "Unavailable vehicles cannot be assigned to a route.",
          409,
          "VEHICLE_UNAVAILABLE",
        );
      }
      const existing = await tx.transportRoute.findFirst({
        where: { schoolId: scope.schoolId, code: input.code, isActive: true },
        orderBy: { version: "desc" },
        select: { id: true, version: true },
      });
      if (existing)
        await tx.transportRoute.update({ where: { id: existing.id }, data: { isActive: false } });
      const route = await tx.transportRoute.create({
        data: {
          schoolId: scope.schoolId,
          branchId: routeBranchId,
          vehicleId: vehicle.id,
          code: input.code,
          name: input.name,
          version: (existing?.version ?? 0) + 1,
          serviceDays: Array.from(new Set(input.serviceDays)).sort(),
          effectiveFrom: dateAtUtcStart(input.effectiveFrom),
          effectiveUntil: input.effectiveUntil ? dateAtUtcStart(input.effectiveUntil) : null,
          supersedesRouteId: existing?.id ?? null,
        },
      });
      for (const stop of stops) {
        let stopId = stop.stopId;
        if (stopId) {
          const existingStop = await tx.transportStop.findFirst({
            where: { id: stopId, schoolId: scope.schoolId, isActive: true },
            select: { id: true, branchId: true },
          });
          if (!existingStop)
            throw new OperationsServiceError("A route stop is unavailable.", 404, "STOP_NOT_FOUND");
          await assertOperationsBranchAccess(
            tx,
            scope,
            "transport.manage_routes",
            existingStop.branchId,
          );
          if (existingStop.branchId !== routeBranchId)
            throw new OperationsServiceError(
              "Route stops must belong to the route branch.",
              409,
              "BRANCH_MISMATCH",
            );
        } else {
          if (!stop.code || !stop.name)
            throw new OperationsServiceError(
              "A new stop requires both a code and name.",
              400,
              "STOP_DETAILS_REQUIRED",
            );
          const createdStop = await tx.transportStop.create({
            data: {
              schoolId: scope.schoolId,
              branchId: routeBranchId,
              code: stop.code,
              name: stop.name,
              latitude: stop.latitude == null ? undefined : String(stop.latitude),
              longitude: stop.longitude == null ? undefined : String(stop.longitude),
            },
          });
          stopId = createdStop.id;
        }
        await tx.transportRouteStop.create({
          data: {
            schoolId: scope.schoolId,
            routeId: route.id,
            stopId: stopId!,
            stopOrder: stop.stopOrder,
            pickupTime: stop.pickupTime,
            dropTime: stop.dropTime,
          },
        });
      }
      if (vehicle.status === "AVAILABLE")
        await tx.transportVehicle.update({
          where: { id: vehicle.id },
          data: { status: "ASSIGNED" },
        });
      await recordOperationsAudit(tx, scope, {
        action: "TRANSPORT_ROUTE_VERSION_CREATED",
        entityType: "TransportRoute",
        entityId: route.id,
        metadata: { code: route.code, version: route.version, stopCount: stops.length },
      });
      return route;
    },
    { requestedBranchId: branchOption },
  );
}

export async function allocateTransportStudent(rawInput: unknown) {
  const input = allocateTransportStudentSchema.parse(rawInput);
  try {
    return await runOperationsTransaction("transport.assign_students", async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const prior = await tx.studentTransportAllocation.findUnique({
        where: {
          schoolId_idempotencyKey: {
            schoolId: scope.schoolId,
            idempotencyKey: input.idempotencyKey,
          },
        },
      });
      if (prior) {
        await assertOperationsBranchAccess(tx, scope, "transport.assign_students", prior.branchId);
        const start = dateAtUtcStart(input.effectiveFrom);
        const end = input.effectiveUntil ? dateAtUtcStart(input.effectiveUntil) : null;
        if (
          prior.studentId !== input.studentId ||
          prior.routeId !== input.routeId ||
          prior.academicSessionId !== input.academicSessionId ||
          prior.pickupRouteStopId !== (input.pickupStopId ?? null) ||
          prior.dropRouteStopId !== (input.dropStopId ?? null) ||
          prior.serviceMode !== input.serviceMode ||
          prior.effectiveFrom.getTime() !== start.getTime() ||
          prior.effectiveUntil?.getTime() !== end?.getTime()
        )
          throw new OperationsServiceError(
            "Idempotency key was used for a different transport allocation.",
            409,
            "IDEMPOTENCY_CONFLICT",
          );
        return prior;
      }
      const route = await tx.transportRoute.findFirst({
        where: {
          id: input.routeId,
          schoolId: scope.schoolId,
          isActive: true,
          effectiveFrom: { lte: dateAtUtcStart(input.effectiveFrom) },
          OR: input.effectiveUntil
            ? [
                { effectiveUntil: null },
                { effectiveUntil: { gte: dateAtUtcStart(input.effectiveUntil) } },
              ]
            : [{ effectiveUntil: null }],
        },
        select: { id: true, branchId: true, vehicleId: true },
      });
      if (!route)
        throw new OperationsServiceError(
          "An active route covering the allocation dates is required.",
          409,
          "ROUTE_NOT_AVAILABLE",
        );
      await assertOperationsBranchAccess(tx, scope, "transport.assign_students", route.branchId);
      const enrollment = await tx.studentEnrollment.findFirst({
        where: {
          schoolId: scope.schoolId,
          studentId: input.studentId,
          academicSessionId: input.academicSessionId,
          status: "ACTIVE",
        },
        select: { branchId: true },
      });
      if (!enrollment)
        throw new OperationsServiceError(
          "Student does not have an active enrollment in the selected academic session.",
          409,
          "STUDENT_NOT_ELIGIBLE",
        );
      if (route.branchId && enrollment.branchId !== route.branchId)
        throw new OperationsServiceError(
          "Student enrollment and route must belong to the same branch.",
          409,
          "BRANCH_MISMATCH",
        );
      await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${route.vehicleId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      const vehicle = await tx.transportVehicle.findFirstOrThrow({
        where: { id: route.vehicleId, schoolId: scope.schoolId },
        select: { status: true, passengerCapacity: true },
      });
      try {
        assertVehicleCanBeScheduled(vehicle.status);
      } catch {
        throw new OperationsServiceError(
          "Vehicle is unavailable for this route.",
          409,
          "VEHICLE_UNAVAILABLE",
        );
      }
      const start = dateAtUtcStart(input.effectiveFrom);
      const end = input.effectiveUntil ? dateAtUtcStart(input.effectiveUntil) : null;
      const allocations = await tx.studentTransportAllocation.findMany({
        where: {
          schoolId: scope.schoolId,
          routeId: route.id,
          status: "ACTIVE",
          effectiveFrom: end ? { lte: end } : undefined,
          OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: start } }],
        },
        select: { id: true },
        take: vehicle.passengerCapacity + 1,
      });
      try {
        assertTransportCapacity({
          capacity: vehicle.passengerCapacity,
          activePassengers: allocations.length,
          requestedSeats: 1,
        });
      } catch {
        throw new OperationsServiceError(
          "The vehicle has no available passenger capacity for these dates.",
          409,
          "TRANSPORT_CAPACITY_EXCEEDED",
        );
      }
      const stopIds = [input.pickupStopId, input.dropStopId].filter((id): id is string =>
        Boolean(id),
      );
      const stops = await tx.transportRouteStop.findMany({
        where: { schoolId: scope.schoolId, routeId: route.id, id: { in: stopIds } },
        select: { id: true },
      });
      if (stops.length !== new Set(stopIds).size)
        throw new OperationsServiceError(
          "Pickup and drop stops must belong to the selected route.",
          409,
          "ROUTE_STOP_MISMATCH",
        );
      const allocation = await tx.studentTransportAllocation.create({
        data: {
          schoolId: scope.schoolId,
          branchId: route.branchId,
          studentId: input.studentId,
          academicSessionId: input.academicSessionId,
          routeId: route.id,
          pickupRouteStopId: input.pickupStopId,
          dropRouteStopId: input.dropStopId,
          serviceMode: input.serviceMode,
          effectiveFrom: start,
          effectiveUntil: end,
          idempotencyKey: input.idempotencyKey,
          createdByUserId: scope.actor.userId,
        },
      });
      await recordOperationsAudit(tx, scope, {
        action: "STUDENT_TRANSPORT_ALLOCATED",
        entityType: "StudentTransportAllocation",
        entityId: allocation.id,
        metadata: { routeId: route.id, serviceMode: input.serviceMode },
      });
      return allocation;
    });
  } catch (error) {
    if (isUniqueConstraintError(error))
      throw new OperationsServiceError(
        "Student already has an active transport allocation for this session.",
        409,
        "ACTIVE_ALLOCATION_EXISTS",
      );
    throw error;
  }
}

export async function listTransportAllocations(input: {
  routeId?: string;
  cursor?: string;
  limit?: number;
}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    await requireFleetRead(tx, scope);
    const visibility = await branchVisibility(tx, scope, "transport.view");
    return tx.studentTransportAllocation.findMany({
      where: {
        schoolId: scope.schoolId,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        ...(input.routeId ? { routeId: input.routeId } : {}),
        ...(input.cursor ? { id: { lt: input.cursor } } : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      select: {
        id: true,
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
    });
  });
}

export async function cancelTransportAllocation(allocationId: string, rawInput: unknown) {
  const input = cancelTransportAllocationSchema.parse(rawInput);
  return runOperationsTransaction("transport.assign_students", async (tx, scope) => {
    const allocation = await tx.studentTransportAllocation.findFirst({
      where: { id: allocationId, schoolId: scope.schoolId },
    });
    if (!allocation)
      throw new OperationsServiceError(
        "Transport allocation not found.",
        404,
        "ALLOCATION_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "transport.assign_students", allocation.branchId);
    if (allocation.status !== "ACTIVE")
      throw new OperationsServiceError(
        "Only an active allocation can be cancelled.",
        409,
        "ALLOCATION_NOT_ACTIVE",
      );
    const updated = await tx.studentTransportAllocation.update({
      where: { id: allocation.id },
      data: { status: "CANCELLED" },
    });
    await recordOperationsAudit(tx, scope, {
      action: "STUDENT_TRANSPORT_CANCELLED",
      entityType: "StudentTransportAllocation",
      entityId: allocation.id,
      metadata: { reason: input.reason },
    });
    return updated;
  });
}

export async function createTransportTrip(rawInput: unknown) {
  const input = createTransportTripSchema.parse(rawInput);
  try {
    return await runOperationsTransaction("transport.manage_trips", async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const prior = await tx.transportTrip.findUnique({
        where: {
          schoolId_idempotencyKey: {
            schoolId: scope.schoolId,
            idempotencyKey: input.idempotencyKey,
          },
        },
      });
      if (prior) {
        await assertOperationsBranchAccess(tx, scope, "transport.manage_trips", prior.branchId);
        if (
          prior.routeId !== input.routeId ||
          prior.tripDate.toISOString().slice(0, 10) !== input.tripDate ||
          prior.direction !== input.direction ||
          prior.scheduledDepartAt.getTime() !== new Date(input.scheduledDepartAt).getTime() ||
          prior.driverEmployeeId !== (input.driverEmployeeId ?? null) ||
          prior.attendantEmployeeId !== (input.attendantEmployeeId ?? null)
        )
          throw new OperationsServiceError(
            "Idempotency key was used for a different trip.",
            409,
            "IDEMPOTENCY_CONFLICT",
          );
        return prior;
      }
      const route = await tx.transportRoute.findFirst({
        where: { id: input.routeId, schoolId: scope.schoolId, isActive: true },
        select: {
          id: true,
          branchId: true,
          vehicleId: true,
          effectiveFrom: true,
          effectiveUntil: true,
          serviceDays: true,
        },
      });
      if (!route)
        throw new OperationsServiceError("Active route not found.", 404, "ROUTE_NOT_FOUND");
      await assertOperationsBranchAccess(tx, scope, "transport.manage_trips", route.branchId);
      const tripDate = dateAtUtcStart(input.tripDate);
      if (
        tripDate < route.effectiveFrom ||
        (route.effectiveUntil && tripDate > route.effectiveUntil)
      )
        throw new OperationsServiceError(
          "Route is not effective on the requested trip date.",
          409,
          "ROUTE_NOT_EFFECTIVE",
        );
      const weekday = tripDate.getUTCDay() === 0 ? 7 : tripDate.getUTCDay();
      if (!route.serviceDays.includes(weekday))
        throw new OperationsServiceError(
          "Route does not operate on the requested trip date.",
          409,
          "ROUTE_NOT_SCHEDULED",
        );
      await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${route.vehicleId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      const vehicle = await tx.transportVehicle.findFirstOrThrow({
        where: { id: route.vehicleId, schoolId: scope.schoolId },
        select: { status: true },
      });
      try {
        assertVehicleCanBeScheduled(vehicle.status);
      } catch {
        throw new OperationsServiceError(
          "Unavailable vehicles cannot be scheduled.",
          409,
          "VEHICLE_UNAVAILABLE",
        );
      }
      if (input.driverEmployeeId) {
        const driver = await tx.employee.findFirst({
          where: { id: input.driverEmployeeId, schoolId: scope.schoolId, status: "ACTIVE" },
          select: { id: true },
        });
        if (!driver)
          throw new OperationsServiceError(
            "Assigned driver must be an active school employee.",
            409,
            "DRIVER_UNAVAILABLE",
          );
      }
      const trip = await tx.transportTrip.create({
        data: {
          schoolId: scope.schoolId,
          branchId: route.branchId,
          routeId: route.id,
          vehicleId: route.vehicleId,
          driverEmployeeId: input.driverEmployeeId,
          attendantEmployeeId: input.attendantEmployeeId,
          tripDate,
          direction: input.direction,
          scheduledDepartAt: new Date(input.scheduledDepartAt),
          idempotencyKey: input.idempotencyKey,
          createdByUserId: scope.actor.userId,
        },
      });
      await recordOperationsAudit(tx, scope, {
        action: "TRANSPORT_TRIP_CREATED",
        entityType: "TransportTrip",
        entityId: trip.id,
        metadata: { routeId: route.id, direction: input.direction },
      });
      return trip;
    });
  } catch (error) {
    if (isUniqueConstraintError(error))
      throw new OperationsServiceError(
        "A trip is already scheduled for this route, date, and direction.",
        409,
        "DUPLICATE_TRIP",
      );
    throw error;
  }
}

export async function updateTransportTripStatus(tripId: string, rawInput: unknown) {
  const input = updateTransportTripStatusSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_trips", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "transport_trips" WHERE "id" = ${tripId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const trip = await tx.transportTrip.findFirst({
      where: { id: tripId, schoolId: scope.schoolId },
    });
    if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.manage_trips", trip.branchId);
    try {
      assertTransportTripTransition(trip.status, input.status);
    } catch {
      throw new OperationsServiceError(
        `Trip cannot transition from ${trip.status} to ${input.status}.`,
        409,
        "TRIP_TRANSITION_INVALID",
      );
    }
    const driverManifest = await tx.driverTripRecord.findFirst({
      where: { schoolId: scope.schoolId, tripId, kind: "MANIFEST" },
      select: { id: true },
    });
    if (
      input.status === "IN_PROGRESS" &&
      !trip.actualDepartAt &&
      trip.driverEmployeeId &&
      !driverManifest &&
      (await tx.driverTripRecord.findFirst({
        where: { schoolId: scope.schoolId, tripId, kind: "PRECHECK" },
        select: { id: true },
      }))
    ) {
      await tx.$queryRaw`SELECT "id" FROM "employees" WHERE "id" = ${trip.driverEmployeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      await prepareDriverDeparture(tx, scope, trip);
    }
    if (driverManifest && input.status === "COMPLETED") await requireDriverCompletion(tx, trip);
    if (driverManifest && trip.actualDepartAt && input.status === "CANCELLED") {
      throw new OperationsServiceError(
        "Resolve passenger safety checks before closing this duty.",
        409,
        "PASSENGER_RECONCILIATION_REQUIRED",
      );
    }
    const now = new Date();
    const updated = await tx.transportTrip.update({
      where: { id: trip.id },
      data: {
        status: input.status,
        ...(input.status === "IN_PROGRESS" ? { actualDepartAt: trip.actualDepartAt ?? now } : {}),
        ...(input.status === "COMPLETED" ? { actualArriveAt: now } : {}),
      },
    });
    await recordOperationsAudit(tx, scope, {
      action: `TRANSPORT_TRIP_${input.status}`,
      entityType: "TransportTrip",
      entityId: trip.id,
      metadata: { reason: input.reason ?? null },
    });
    return updated;
  });
}

async function assertAssignedTripActor(
  tx: Prisma.TransactionClient,
  scope: OperationsTransactionScope,
  trip: {
    driverEmployeeId: string | null;
    attendantEmployeeId: string | null;
    branchId: string | null;
  },
): Promise<"MANAGER" | "ASSIGNED"> {
  const grants = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, scope.actor);
  const canManage = grants.grants.some(
    (grant) =>
      grant.permissionKey === "transport.manage_trips" &&
      (grant.scopes.includes("SCHOOL") || (scope.branchId && grant.scopes.includes("BRANCH"))),
  );
  if (canManage) return "MANAGER";
  const activeEmployeeLinks = await tx.employeeAccountLink.findMany({
    where: { schoolId: scope.schoolId, userId: scope.actor.userId, status: "ACTIVE" },
    select: { employeeId: true },
  });
  if (
    activeEmployeeLinks.some(
      (link) =>
        link.employeeId === trip.driverEmployeeId || link.employeeId === trip.attendantEmployeeId,
    )
  )
    return "ASSIGNED";
  throw new OperationsServiceError(
    "Trip access is restricted to the assigned driver, attendant, or authorized transport manager.",
    403,
    "TRIP_ASSIGNMENT_FORBIDDEN",
  );
}

export async function recordTransportPassengerEvent(tripId: string, rawInput: unknown) {
  const input = tripPassengerEventSchema.parse(rawInput);
  try {
    return await runDriverOperationsTransaction(
      "transport.record_attendance",
      async (tx, scope) => {
        await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
        const prior = await tx.transportTripEvent.findUnique({
          where: {
            schoolId_idempotencyKey: {
              schoolId: scope.schoolId,
              idempotencyKey: input.idempotencyKey,
            },
          },
        });
        if (prior) {
          const trip = await tx.transportTrip.findFirst({
            where: { id: prior.tripId, schoolId: scope.schoolId },
            select: { branchId: true, driverEmployeeId: true, attendantEmployeeId: true },
          });
          if (!trip)
            throw new OperationsServiceError(
              "The trip for this passenger event is unavailable.",
              404,
              "TRIP_NOT_FOUND",
            );
          await assertDriverTripBranchAccess(
            tx,
            scope,
            "transport.record_attendance",
            trip.branchId,
          );
          await assertAssignedTripActor(tx, scope, trip);
          if (
            prior.tripId !== tripId ||
            prior.studentId !== input.studentId ||
            prior.routeStopId !== input.stopId ||
            prior.eventType !== input.eventType ||
            prior.reason !== (input.reason ?? null)
          )
            throw new OperationsServiceError(
              "Idempotency key was used for a different trip event.",
              409,
              "IDEMPOTENCY_CONFLICT",
            );
          return prior;
        }
        await tx.$queryRaw`SELECT "id" FROM "transport_trips" WHERE "id" = ${tripId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
        const trip = await tx.transportTrip.findFirst({
          where: { id: tripId, schoolId: scope.schoolId },
        });
        if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
        await assertDriverTripBranchAccess(tx, scope, "transport.record_attendance", trip.branchId);
        const access = await assertAssignedTripActor(tx, scope, trip);
        if (trip.status !== "IN_PROGRESS")
          throw new OperationsServiceError(
            "Passenger events may be recorded only for an in-progress trip.",
            409,
            "TRIP_NOT_IN_PROGRESS",
          );
        const routeStop = await tx.transportRouteStop.findFirst({
          where: { id: input.stopId, routeId: trip.routeId, schoolId: scope.schoolId },
          select: { id: true },
        });
        if (!routeStop)
          throw new OperationsServiceError(
            "Stop is not part of this trip route.",
            409,
            "STOP_ROUTE_MISMATCH",
          );
        const manifest = await tx.driverTripRecord.findFirst({
          where: { schoolId: scope.schoolId, tripId, kind: "MANIFEST" },
        });
        if (manifest) {
          if (
            trip.direction !== "PICKUP" ||
            !["BOARDED", "PICKUP_ABSENT"].includes(input.eventType)
          ) {
            throw new OperationsServiceError(
              "Use this trip's managed passenger workflow.",
              409,
              "DRIVER_WORKFLOW_REQUIRED",
            );
          }
          const passenger = driverManifestSchema
            .parse(manifest.payload)
            .passengers.find((row) => row.studentId === input.studentId);
          const stopRecords = await tx.driverTripRecord.findMany({
            where: {
              schoolId: scope.schoolId,
              tripId,
              recordKey: { in: ["STOP_ARRIVED:" + input.stopId, "STOP_COMPLETED:" + input.stopId] },
            },
            select: { kind: true },
          });
          if (
            passenger?.stopId !== input.stopId ||
            stopRecords.length !== 1 ||
            stopRecords[0]?.kind !== "STOP_ARRIVED"
          ) {
            throw new OperationsServiceError(
              "Attendance requires the assigned passenger and an open assigned stop.",
              409,
              "STOP_NOT_OPEN",
            );
          }
        } else {
          if (input.eventType === "DROPPED" && access === "ASSIGNED") {
            throw new OperationsServiceError(
              "Drop-off requires verified handover through dispatch.",
              409,
              "HANDOVER_REQUIRED",
            );
          }
          const allocation = await tx.studentTransportAllocation.findFirst({
            where: {
              schoolId: scope.schoolId,
              studentId: input.studentId,
              routeId: trip.routeId,
              status: "ACTIVE",
              effectiveFrom: { lte: trip.tripDate },
              OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: trip.tripDate } }],
            },
            select: { id: true, serviceMode: true, pickupRouteStopId: true, dropRouteStopId: true },
          });
          if (!allocation)
            throw new OperationsServiceError(
              "Student has no active transport allocation for this trip.",
              409,
              "STUDENT_NOT_ALLOCATED",
            );
          if (
            ["BOARDED", "PICKUP_ABSENT"].includes(input.eventType) &&
            allocation.pickupRouteStopId !== input.stopId
          )
            throw new OperationsServiceError(
              "Pickup attendance must use the student's allocated pickup stop.",
              409,
              "PICKUP_STOP_MISMATCH",
            );
          if (input.eventType === "DROPPED" && allocation.dropRouteStopId !== input.stopId)
            throw new OperationsServiceError(
              "Drop attendance must use the student's allocated drop stop.",
              409,
              "DROP_STOP_MISMATCH",
            );
        }
        const priorPickup = await tx.transportTripEvent.findFirst({
          where: {
            schoolId: scope.schoolId,
            tripId,
            studentId: input.studentId,
            eventType: { in: ["BOARDED", "PICKUP_ABSENT"] },
          },
          select: { eventType: true },
        });
        if (priorPickup && ["BOARDED", "PICKUP_ABSENT"].includes(input.eventType))
          throw new OperationsServiceError(
            "Pickup attendance has already been recorded for this student.",
            409,
            "PICKUP_EVENT_EXISTS",
          );
        if (input.eventType === "DROPPED") {
          const boarding = await tx.transportTripEvent.findFirst({
            where: {
              schoolId: scope.schoolId,
              tripId,
              studentId: input.studentId,
              eventType: "BOARDED",
            },
            select: { id: true },
          });
          if (!boarding)
            throw new OperationsServiceError(
              "A student must be recorded as boarded before drop-off.",
              409,
              "BOARDING_REQUIRED",
            );
        }
        const event = await tx.transportTripEvent.create({
          data: {
            schoolId: scope.schoolId,
            branchId: trip.branchId,
            tripId,
            studentId: input.studentId,
            routeStopId: routeStop.id,
            eventType: input.eventType,
            reason: input.reason,
            idempotencyKey: input.idempotencyKey,
            actorUserId: scope.actor.userId,
          },
        });
        await recordOperationsAudit(tx, scope, {
          action: `TRANSPORT_PASSENGER_${input.eventType}`,
          entityType: "TransportTripEvent",
          entityId: event.id,
        });
        return event;
      },
    );
  } catch (error) {
    if (isUniqueConstraintError(error))
      throw new OperationsServiceError(
        "This trip attendance event has already been recorded.",
        409,
        "DUPLICATE_TRIP_EVENT",
      );
    throw error;
  }
}

export async function listTransportTrips(input: {
  date?: string;
  status?: "SCHEDULED" | "READY" | "IN_PROGRESS" | "COMPLETED" | "DELAYED" | "CANCELLED";
  limit?: number;
}) {
  const limit = Math.min(Math.max(input.limit ?? 50, 1), 100);
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "transport.view");
    const summary = await getEffectiveSchoolAuthorizationSummaryInTransaction(tx, scope.actor);
    const broadAccess = summary.grants.some(
      (grant) =>
        grant.permissionKey === "transport.view" &&
        (grant.scopes.includes("SCHOOL") || grant.scopes.includes("BRANCH")),
    );
    const branches = branchWhere(visibility.branchIds, visibility.includeUnassigned);
    const filters: Prisma.TransportTripWhereInput[] = [branches];
    if (!broadAccess) {
      const links = await tx.employeeAccountLink.findMany({
        where: { schoolId: scope.schoolId, userId: scope.actor.userId, status: "ACTIVE" },
        select: { employeeId: true },
      });
      const ids = links.map((link) => link.employeeId);
      filters.push({
        OR: [{ driverEmployeeId: { in: ids } }, { attendantEmployeeId: { in: ids } }],
      });
    }
    const trips = await tx.transportTrip.findMany({
      where: {
        schoolId: scope.schoolId,
        AND: filters,
        ...(input.date ? { tripDate: dateAtUtcStart(input.date) } : {}),
        ...(input.status ? { status: input.status } : {}),
      },
      orderBy: [{ tripDate: "desc" }, { scheduledDepartAt: "desc" }],
      take: limit,
    });
    const tripIds = trips.map((trip) => trip.id);
    const events = tripIds.length
      ? await tx.transportTripEvent.findMany({
          where: { schoolId: scope.schoolId, tripId: { in: tripIds } },
          orderBy: { occurredAt: "asc" },
        })
      : [];
    return trips.map((trip) => ({
      ...trip,
      passengerEvents: events.filter((event) => event.tripId === trip.id),
    }));
  });
}

/** Driver-facing data is selected by the signed-in employee link, never by a client-supplied ID. */
export async function getDriverTransportWorkspace() {
  return runDriverOperationsTransaction("transport.view", async (tx, scope) => {
    const { activeEmployeeIds: employeeIds } = await getActiveDriverEmployeeLinks(tx, scope);
    const today = dateAtUtcStart(new Date().toISOString().slice(0, 10));
    const visibility = await branchVisibility(tx, scope, "transport.view");
    const branches = branchWhere(visibility.branchIds, visibility.includeUnassigned);
    const trips = employeeIds.length
      ? await tx.transportTrip.findMany({
          where: {
            schoolId: scope.schoolId,
            OR: [
              { driverEmployeeId: { in: employeeIds } },
              { attendantEmployeeId: { in: employeeIds } },
            ],
            AND: [
              branches,
              {
                OR: [
                  { tripDate: { gte: today } },
                  { status: "IN_PROGRESS" },
                  { status: "DELAYED", actualDepartAt: { not: null } },
                ],
              },
            ],
          },
          orderBy: [{ tripDate: "asc" }, { scheduledDepartAt: "asc" }],
          take: 30,
        })
      : [];
    const history = await tx.transportTrip.findMany({
      where: {
        schoolId: scope.schoolId,
        OR: [
          { driverEmployeeId: { in: employeeIds } },
          { attendantEmployeeId: { in: employeeIds } },
        ],
        ...branches,
        status: { in: ["COMPLETED", "CANCELLED"] },
      },
      orderBy: [{ tripDate: "desc" }, { scheduledDepartAt: "desc" }],
      take: 30,
      select: {
        id: true,
        tripDate: true,
        direction: true,
        status: true,
        actualDepartAt: true,
        actualArriveAt: true,
      },
    });
    const routeIds = [...new Set(trips.map((trip) => trip.routeId))];
    const vehicleIds = [...new Set(trips.map((trip) => trip.vehicleId))];
    const [routes, stops, vehicles, allocations, events, documents] = await Promise.all([
      tx.transportRoute.findMany({
        where: { schoolId: scope.schoolId, id: { in: routeIds } },
        select: { id: true, code: true, name: true, vehicleId: true },
      }),
      tx.transportRouteStop.findMany({
        where: { schoolId: scope.schoolId, routeId: { in: routeIds } },
        orderBy: { stopOrder: "asc" },
        select: {
          id: true,
          routeId: true,
          stopOrder: true,
          pickupTime: true,
          dropTime: true,
          stopId: true,
        },
      }),
      tx.transportVehicle.findMany({
        where: { schoolId: scope.schoolId, id: { in: vehicleIds } },
        select: {
          id: true,
          vehicleNo: true,
          registrationNo: true,
          status: true,
          passengerCapacity: true,
          odometerKm: true,
          manufacturer: true,
          model: true,
          fuelType: true,
        },
      }),
      tx.studentTransportAllocation.findMany({
        where: {
          schoolId: scope.schoolId,
          routeId: { in: routeIds },
          status: "ACTIVE",
          AND: [
            branches,
            {
              OR: trips.map((trip) => ({
                routeId: trip.routeId,
                serviceMode: { in: ["BOTH", trip.direction === "DROP" ? "DROP" : "PICKUP"] },
                effectiveFrom: { lte: trip.tripDate },
                OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: trip.tripDate } }],
              })),
            },
          ],
        },
        select: {
          effectiveFrom: true,
          effectiveUntil: true,
          id: true,
          studentId: true,
          routeId: true,
          pickupRouteStopId: true,
          dropRouteStopId: true,
          serviceMode: true,
        },
      }),
      tx.transportTripEvent.findMany({
        where: { schoolId: scope.schoolId, tripId: { in: trips.map((trip) => trip.id) } },
        select: {
          id: true,
          tripId: true,
          studentId: true,
          routeStopId: true,
          eventType: true,
          occurredAt: true,
        },
      }),
      tx.transportVehicleDocument.findMany({
        where: { schoolId: scope.schoolId, vehicleId: { in: vehicleIds } },
        orderBy: { expiresAt: "asc" },
        select: {
          id: true,
          vehicleId: true,
          documentType: true,
          expiresAt: true,
          verificationStatus: true,
        },
      }),
    ]);
    const stopNames = await tx.transportStop.findMany({
      where: { schoolId: scope.schoolId, id: { in: stops.map((stop) => stop.stopId) } },
      select: { id: true, name: true, latitude: true, longitude: true },
    });
    const students = await tx.student.findMany({
      where: {
        schoolId: scope.schoolId,
        id: { in: allocations.map((allocation) => allocation.studentId) },
      },
      select: { id: true, preferredDisplayName: true, admissionNumber: true },
    });
    const locations = new Map(stopNames.map((stop) => [stop.id, stop]));
    const extended = await enrichDriverWorkspaceData(tx, scope, {
      employeeIds,
      tripIds: trips.map((t) => t.id),
      routeIds,
      vehicleIds,
      studentIds: students.map((s) => s.id),
      trips,
      documents,
    });
    return {
      trips: trips.map(
        ({
          id,
          routeId,
          vehicleId,
          direction,
          status,
          tripDate,
          scheduledDepartAt,
          actualDepartAt,
        }) => ({
          id,
          routeId,
          vehicleId,
          direction,
          status,
          tripDate,
          scheduledDepartAt,
          actualDepartAt,
        }),
      ),
      locationSharingEnabled: process.env.TRANSPORT_DRIVER_GPS_ENABLED === "true",
      routes,
      vehicles,
      allocations,
      students,
      events,
      documents,
      history,
      stops: stops.map((stop) => {
        const location = locations.get(stop.stopId);
        return {
          ...stop,
          name: location?.name ?? "",
          latitude: location?.latitude?.toNumber() ?? null,
          longitude: location?.longitude?.toNumber() ?? null,
        };
      }),
      ...extended,
    };
  });
}

export async function updateAssignedDriverTripStatus(tripId: string, rawInput: unknown) {
  const input = updateTransportTripStatusSchema.parse(rawInput);
  if (!["IN_PROGRESS", "COMPLETED", "DELAYED"].includes(input.status))
    throw new OperationsServiceError(
      "This trip transition requires a transport manager.",
      403,
      "TRIP_STATUS_FORBIDDEN",
    );
  return runDriverOperationsTransaction("transport.record_attendance", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "transport_trips" WHERE "id" = ${tripId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const trip = await tx.transportTrip.findFirst({
      where: { id: tripId, schoolId: scope.schoolId },
    });
    if (!trip) throw new OperationsServiceError("Trip not found.", 404, "TRIP_NOT_FOUND");
    await assertDriverTripBranchAccess(tx, scope, "transport.record_attendance", trip.branchId);
    const link = await tx.employeeAccountLink.findFirst({
      where: {
        schoolId: scope.schoolId,
        userId: scope.actor.userId,
        employeeId: trip.driverEmployeeId ?? undefined,
        status: "ACTIVE",
        employee: { status: "ACTIVE", archivedAt: null },
      },
      select: { id: true },
    });
    if (!trip.driverEmployeeId || !link)
      throw new OperationsServiceError(
        "Only the assigned driver can update this trip.",
        403,
        "TRIP_ASSIGNMENT_FORBIDDEN",
      );
    if (trip.status === input.status) return trip;
    try {
      assertTransportTripTransition(trip.status, input.status);
    } catch {
      throw new OperationsServiceError(
        `Trip cannot transition from ${trip.status} to ${input.status}.`,
        409,
        "TRIP_TRANSITION_INVALID",
      );
    }
    if (input.status === "IN_PROGRESS" && !trip.actualDepartAt) {
      await tx.$queryRaw`SELECT "id" FROM "employees" WHERE "id" = ${trip.driverEmployeeId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      await prepareDriverDeparture(tx, scope, trip);
    }
    if (input.status === "COMPLETED") await requireDriverCompletion(tx, trip);
    const now = new Date();
    const updated = await tx.transportTrip.update({
      where: { id: trip.id },
      data: {
        status: input.status,
        ...(input.status === "IN_PROGRESS" ? { actualDepartAt: trip.actualDepartAt ?? now } : {}),
        ...(input.status === "COMPLETED" ? { actualArriveAt: now } : {}),
      },
    });
    await recordOperationsAudit(tx, scope, {
      action: `TRANSPORT_TRIP_${input.status}`,
      entityType: "TransportTrip",
      entityId: trip.id,
      metadata: { reason: input.reason ?? null },
    });
    return updated;
  });
}

export async function replaceTransportRouteVehicle(routeId: string, rawInput: unknown) {
  const input = replaceRouteVehicleSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_routes", async (tx, scope) => {
    await tx.$queryRaw`SELECT "id" FROM "transport_routes" WHERE "id" = ${routeId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const route = await tx.transportRoute.findFirst({
      where: { id: routeId, schoolId: scope.schoolId, isActive: true },
    });
    if (!route)
      throw new OperationsServiceError(
        "Active transport route was not found.",
        404,
        "ROUTE_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "transport.manage_routes", route.branchId);
    await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${input.vehicleId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
    const nextVehicle = await tx.transportVehicle.findFirst({
      where: { id: input.vehicleId, schoolId: scope.schoolId },
    });
    if (!nextVehicle)
      throw new OperationsServiceError(
        "Replacement vehicle was not found.",
        404,
        "VEHICLE_NOT_FOUND",
      );
    await assertOperationsBranchAccess(tx, scope, "transport.manage_routes", nextVehicle.branchId);
    if (route.branchId !== nextVehicle.branchId) {
      throw new OperationsServiceError(
        "Replacement vehicle and route must belong to the same branch.",
        409,
        "BRANCH_MISMATCH",
      );
    }
    const activeAllocations = await tx.studentTransportAllocation.count({
      where: { schoolId: scope.schoolId, routeId: route.id, status: "ACTIVE" },
    });
    try {
      assertReplacementVehicleCapacity({
        currentActiveAllocations: activeAllocations,
        newVehicleCapacity: nextVehicle.passengerCapacity,
        newVehicleStatus: nextVehicle.status,
      });
    } catch {
      throw new OperationsServiceError(
        `Replacement vehicle (${nextVehicle.passengerCapacity} seats, ${nextVehicle.status}) cannot cover ${activeAllocations} active student allocations.`,
        409,
        "TRANSPORT_CAPACITY_EXCEEDED",
      );
    }
    const updatedRoute = await tx.transportRoute.update({
      where: { id: route.id },
      data: { vehicleId: nextVehicle.id },
    });
    if (nextVehicle.status === "AVAILABLE") {
      await tx.transportVehicle.update({
        where: { id: nextVehicle.id },
        data: { status: "ASSIGNED" },
      });
    }
    await recordOperationsAudit(tx, scope, {
      action: "TRANSPORT_ROUTE_VEHICLE_REPLACED",
      entityType: "TransportRoute",
      entityId: route.id,
      metadata: {
        previousVehicleId: route.vehicleId,
        nextVehicleId: nextVehicle.id,
        reason: input.reason,
      },
    });
    return updatedRoute;
  });
}

export async function recordTransportOperationalExpense(rawInput: unknown) {
  const input = transportOperationalExpenseSchema.parse(rawInput);
  const permission =
    input.expenseType === "FUEL" ? "transport.manage_fuel" : "transport.manage_maintenance";
  try {
    return await runOperationsTransaction(permission, async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const prior = await tx.expenseRecord.findUnique({
        where: {
          schoolId_idempotencyKey: {
            schoolId: scope.schoolId,
            idempotencyKey: input.idempotencyKey,
          },
        },
      });
      if (prior) {
        await assertOperationsBranchAccess(tx, scope, permission, prior.branchId);
        return {
          ...prior,
          amountMinor: prior.amountMinor.toString(),
          paidMinor: prior.paidMinor.toString(),
        };
      }
      await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${input.vehicleId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      const vehicle = await tx.transportVehicle.findFirst({
        where: { id: input.vehicleId, schoolId: scope.schoolId },
      });
      if (!vehicle)
        throw new OperationsServiceError(
          "Transport vehicle was not found.",
          404,
          "VEHICLE_NOT_FOUND",
        );
      await assertOperationsBranchAccess(tx, scope, permission, vehicle.branchId);
      if (input.markUnderMaintenance) {
        const activeTrip = await tx.transportTrip.count({
          where: { schoolId: scope.schoolId, vehicleId: vehicle.id, status: "IN_PROGRESS" },
        });
        if (activeTrip > 0)
          throw new OperationsServiceError(
            "Finish the active trip before placing vehicle under maintenance.",
            409,
            "VEHICLE_IN_ACTIVE_TRIP",
          );
      }
      const categories = await tx.expenseCategory.findMany({
        where: { schoolId: scope.schoolId, isActive: true },
        orderBy: [{ code: "asc" }],
        select: { id: true, code: true, name: true },
      });
      const preferredCode = input.expenseType === "FUEL" ? "FUEL" : "MAINTENANCE";
      const category =
        categories.find((c) => c.code.toUpperCase().includes(preferredCode)) ??
        categories.find(
          (c) =>
            c.code.toUpperCase().includes("TRANSPORT") ||
            c.name.toUpperCase().includes("TRANSPORT"),
        ) ??
        categories[0];
      if (!category) {
        throw new OperationsServiceError(
          "Configure an active accounting expense category before posting fuel or maintenance costs.",
          409,
          "EXPENSE_ACCOUNTING_NOT_CONFIGURED",
        );
      }
      const school = await tx.school.findUniqueOrThrow({
        where: { id: scope.schoolId },
        select: { defaultCurrency: true },
      });
      const expenseNumber = await nextTenantNumber(
        tx,
        {
          schoolId: scope.schoolId,
          branchId: scope.branchId ?? undefined,
          actorId: scope.actor.userId,
          actorMembershipId: scope.actor.membershipId!,
        },
        { seriesKey: "FIN_EXP", prefix: "EXP-", padding: 6 },
      );
      const expense = await tx.expenseRecord.create({
        data: {
          schoolId: scope.schoolId,
          expenseNumber,
          categoryId: category.id,
          branchId: vehicle.branchId,
          description: `[${vehicle.vehicleNo}] ${input.description}`,
          transactionDate: dateAtUtcStart(input.transactionDate),
          currency: school.defaultCurrency,
          amountMinor: BigInt(input.amountMinor),
          sourceModule: input.expenseType === "FUEL" ? "TRANSPORT_FUEL" : "TRANSPORT_MAINTENANCE",
          sourceId: `${vehicle.id}:${input.idempotencyKey}`,
          idempotencyKey: input.idempotencyKey,
          supportingFileId: input.supportingFileId ?? null,
          status: "PENDING_APPROVAL",
          createdByUserId: scope.actor.userId,
          approvals: { create: [{ stepNumber: 1, status: "PENDING" }] },
        },
      });
      const shouldUpdateOdo =
        input.odometerKm !== undefined && input.odometerKm > vehicle.odometerKm;
      const shouldMarkMaint = Boolean(input.markUnderMaintenance && vehicle.status !== "RETIRED");
      if (shouldUpdateOdo || shouldMarkMaint) {
        await tx.transportVehicle.update({
          where: { id: vehicle.id },
          data: {
            ...(shouldUpdateOdo ? { odometerKm: input.odometerKm } : {}),
            ...(shouldMarkMaint ? { status: "UNDER_MAINTENANCE" } : {}),
          },
        });
      }
      await recordOperationsAudit(tx, scope, {
        action: `TRANSPORT_${input.expenseType}_EXPENSE_RECORDED`,
        entityType: "ExpenseRecord",
        entityId: expense.id,
        metadata: { vehicleId: vehicle.id, amountMinor: input.amountMinor },
      });
      return {
        ...expense,
        amountMinor: expense.amountMinor.toString(),
        paidMinor: expense.paidMinor.toString(),
      };
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new OperationsServiceError(
        "A duplicate transport expense entry was already submitted.",
        409,
        "DUPLICATE_EXPENSE",
      );
    }
    throw error;
  }
}

export async function recordVerifiedVehicleLocation(rawInput: unknown) {
  const input = transportTelemetryIngestSchema.parse(rawInput);
  if (input.deviceId.startsWith(driverLocationPrefix)) {
    throw new OperationsServiceError(
      "This device namespace is reserved.",
      400,
      "INVALID_DEVICE_ID",
    );
  }
  const secret = process.env.TRANSPORT_TELEMETRY_SECRET?.trim();
  if (!secret) {
    throw new OperationsServiceError(
      "Live GPS telemetry verification secret is not configured on this server.",
      503,
      "TELEMETRY_PROVIDER_NOT_CONFIGURED",
    );
  }
  const recordedAt = new Date(input.recordedAt);
  const valid = verifyTrackingEvent({
    event: {
      deviceId: input.deviceId,
      vehicleId: input.vehicleId,
      recordedAt,
      latitude: input.latitude,
      longitude: input.longitude,
      nonce: input.nonce,
    },
    signature: input.signature,
    secret,
  });
  if (!valid) {
    throw new OperationsServiceError(
      "GPS telemetry signature or timestamp verification failed.",
      403,
      "INVALID_TELEMETRY_SIGNATURE",
    );
  }
  const nonceHash = createHash("sha256").update(input.nonce).digest("hex");
  const expiresAt = new Date(recordedAt.getTime() + 5 * 60_000);
  try {
    return await runOperationsTransaction("transport.manage_trips", async (tx, scope) => {
      const vehicle = await tx.transportVehicle.findFirst({
        where: { id: input.vehicleId, schoolId: scope.schoolId },
        select: { id: true, branchId: true, gpsDeviceRef: true },
      });
      if (!vehicle)
        throw new OperationsServiceError(
          "Transport vehicle was not found.",
          404,
          "VEHICLE_NOT_FOUND",
        );
      await assertOperationsBranchAccess(tx, scope, "transport.manage_trips", vehicle.branchId);
      if (vehicle.gpsDeviceRef !== input.deviceId) {
        throw new OperationsServiceError(
          "GPS device is not configured for this vehicle.",
          403,
          "GPS_DEVICE_MISMATCH",
        );
      }
      const event = await tx.vehicleLocationEvent.create({
        data: {
          schoolId: scope.schoolId,
          vehicleId: vehicle.id,
          deviceId: input.deviceId,
          recordedAt,
          latitude: String(input.latitude),
          longitude: String(input.longitude),
          nonceHash,
          expiresAt,
        },
      });
      return event;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new OperationsServiceError(
        "Duplicate GPS telemetry nonce rejected.",
        409,
        "DUPLICATE_TELEMETRY_NONCE",
      );
    }
    throw error;
  }
}
