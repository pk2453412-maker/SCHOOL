import "server-only";
import { writeSchoolFiles } from "@/server/school/storage-quota";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { writeAuditEvent } from "@arclivo/database/audit";
import type { Prisma } from "@arclivo/database/client";
import { nextTenantNumber } from "@arclivo/database/numbering";
import {
  assertUploadSize,
  createTransportPrivateStorageKey,
  ensureStorageDirectory,
  getStorageRoot,
  inspectUploadedFileSignature,
  resolveTransportPrivateStoragePath,
  sanitizeFilename,
  type TransportPrivateBucket,
} from "@arclivo/storage";
import {
  calculateFuelLogMetrics,
  classifyDocumentExpiryBucket,
  classifyTelemetryFreshness,
  createAssignmentChangeSchema,
  createEmergencyAlertSchema,
  createFuelLogSchema,
  createIncidentReportSchema,
  createMaintenanceRecordSchema,
  createTransportComplaintSchema,
  createTransportExpenseSchema,
  createTransportRequestSchema,
  reviewTransportRequestSchema,
  sanitizeLockScreenNotification,
  sendTransportCommunicationSchema,
  updateEmergencyAlertSchema,
  updateIncidentReportSchema,
  updateMaintenanceLifecycleSchema,
  updateTransportComplaintSchema,
  upsertTransportEmployeeVerificationSchema,
  validateMaintenanceLifecycleTransition,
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

// =========================================================
// 1. FUEL REGISTER & EFFICIENCY ANALYTICS
// =========================================================

export async function listFuelLogs(vehicleId?: string) {
  return runOperationsTransaction("transport.manage_fuel", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "transport.manage_fuel");
    const logs = await tx.transportFuelLog.findMany({
      where: {
        schoolId: scope.schoolId,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        ...(vehicleId ? { vehicleId } : {}),
      },
      orderBy: [{ fuelDate: "desc" }],
      take: 100,
    });
    const vehicleIds = Array.from(new Set(logs.map((l) => l.vehicleId)));
    const vehicles = vehicleIds.length
      ? await tx.transportVehicle.findMany({
          where: { schoolId: scope.schoolId, id: { in: vehicleIds } },
          select: { id: true, vehicleNo: true, name: true },
        })
      : [];
    const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
    return logs.map((l) => ({
      ...l,
      quantityLitres: Number(l.quantityLitres),
      pricePerUnit: Number(l.pricePerUnit),
      totalAmountMinor: Number(l.totalAmountMinor),
      fuelEfficiencyKmPerLitre: l.fuelEfficiencyKmPerLitre != null ? Number(l.fuelEfficiencyKmPerLitre) : null,
      costPerKmMinor: l.costPerKmMinor != null ? Number(l.costPerKmMinor) : null,
      vehicleNo: vehicleMap.get(l.vehicleId)?.vehicleNo ?? "",
      vehicleName: vehicleMap.get(l.vehicleId)?.name ?? "",
    }));
  });
}

export async function createFuelLogEntry(rawInput: unknown) {
  const input = createFuelLogSchema.parse(rawInput);
  try {
    return await runOperationsTransaction(
      "transport.manage_fuel",
      async (tx, scope) => {
        await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
        const existing = await tx.transportFuelLog.findUnique({
          where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } },
        });
        if (existing) return existing;

        const vehicle = await tx.transportVehicle.findFirst({
          where: { id: input.vehicleId, schoolId: scope.schoolId },
          select: { id: true, branchId: true, odometerKm: true },
        });
        if (!vehicle) throw new OperationsServiceError("Vehicle was not found.", 404, "VEHICLE_NOT_FOUND");
        await assertOperationsBranchAccess(tx, scope, "transport.manage_fuel", vehicle.branchId);

        const prevOdo = input.previousOdometerKm ?? (vehicle.odometerKm > 0 ? vehicle.odometerKm : null);
        const metrics = calculateFuelLogMetrics({
          quantityLitres: input.quantityLitres,
          pricePerUnit: input.pricePerUnit,
          previousOdometerKm: prevOdo,
          currentOdometerKm: input.currentOdometerKm ?? null,
          isFullTank: input.isFullTank,
          isPartialRefuel: input.isPartialRefuel,
          odometerCorrected: input.odometerCorrected,
        });

        const school = await tx.school.findUniqueOrThrow({
          where: { id: scope.schoolId },
          select: { defaultCurrency: true },
        });

        const fuelLog = await tx.transportFuelLog.create({
          data: {
            schoolId: scope.schoolId,
            branchId: vehicle.branchId,
            vehicleId: vehicle.id,
            driverEmployeeId: input.driverEmployeeId ?? null,
            fuelType: input.fuelType,
            fuelDate: new Date(input.fuelDate),
            fuelStation: input.fuelStation,
            quantityLitres: String(input.quantityLitres),
            pricePerUnit: String(input.pricePerUnit),
            totalAmountMinor: BigInt(metrics.totalAmountMinor),
            currency: school.defaultCurrency,
            previousOdometerKm: prevOdo,
            currentOdometerKm: input.currentOdometerKm ?? null,
            isFullTank: input.isFullTank,
            isPartialRefuel: input.isPartialRefuel,
            odometerCorrected: input.odometerCorrected,
            distanceKm: metrics.distanceKm,
            fuelEfficiencyKmPerLitre:
              metrics.fuelEfficiencyKmPerLitre != null ? String(metrics.fuelEfficiencyKmPerLitre) : null,
            costPerKmMinor: metrics.costPerKmMinor != null ? BigInt(metrics.costPerKmMinor) : null,
            calculationStatus: metrics.calculationStatus,
            paymentMethod: input.paymentMethod ?? null,
            receiptFileAssetId: input.receiptFileAssetId ?? null,
            anomalyFlag: metrics.anomalyFlag,
            anomalyReason: metrics.anomalyReason,
            approvalStatus: "PENDING",
            submittedByUserId: scope.actor.userId,
            remarks: input.remarks ?? null,
            idempotencyKey: input.idempotencyKey,
          },
        });

        if (input.currentOdometerKm != null && input.currentOdometerKm > vehicle.odometerKm) {
          await tx.transportVehicle.update({
            where: { id: vehicle.id },
            data: { odometerKm: input.currentOdometerKm },
          });
        }

        await recordAudit(tx, scope, {
          action: "TRANSPORT_FUEL_LOG_CREATED",
          entityType: "TransportFuelLog",
          entityId: fuelLog.id,
          metadata: {
            vehicleId: vehicle.id,
            calculationStatus: metrics.calculationStatus,
            anomalyFlag: metrics.anomalyFlag,
          },
        });

        return {
          ...fuelLog,
          quantityLitres: Number(fuelLog.quantityLitres),
          pricePerUnit: Number(fuelLog.pricePerUnit),
          totalAmountMinor: Number(fuelLog.totalAmountMinor),
          fuelEfficiencyKmPerLitre:
            fuelLog.fuelEfficiencyKmPerLitre != null ? Number(fuelLog.fuelEfficiencyKmPerLitre) : null,
          costPerKmMinor: fuelLog.costPerKmMinor != null ? Number(fuelLog.costPerKmMinor) : null,
        };
      },
      { requestedBranchId: input.branchId },
    );
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new OperationsServiceError("Duplicate fuel entry submission prevented.", 409, "DUPLICATE_FUEL_LOG");
    }
    throw error;
  }
}

// =========================================================
// 2. VEHICLE MAINTENANCE & EXPLICIT CLEARANCE WORKFLOW
// =========================================================

export async function listMaintenanceRecords(vehicleId?: string) {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "transport.view");
    const records = await tx.transportMaintenanceRecord.findMany({
      where: {
        schoolId: scope.schoolId,
        ...branchWhere(visibility.branchIds, visibility.includeUnassigned),
        ...(vehicleId ? { vehicleId } : {}),
      },
      orderBy: [{ maintenanceDate: "desc" }, { createdAt: "desc" }],
      take: 100,
    });
    const vehicleIds = Array.from(new Set(records.map((r) => r.vehicleId)));
    const vehicles = vehicleIds.length
      ? await tx.transportVehicle.findMany({
          where: { schoolId: scope.schoolId, id: { in: vehicleIds } },
          select: { id: true, vehicleNo: true, name: true, status: true },
        })
      : [];
    const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
    return records.map((r) => ({
      ...r,
      expectedCostMinor: r.expectedCostMinor != null ? Number(r.expectedCostMinor) : null,
      actualCostMinor: r.actualCostMinor != null ? Number(r.actualCostMinor) : null,
      vehicleNo: vehicleMap.get(r.vehicleId)?.vehicleNo ?? "",
      vehicleName: vehicleMap.get(r.vehicleId)?.name ?? "",
      vehicleStatus: vehicleMap.get(r.vehicleId)?.status ?? "",
    }));
  });
}

export async function createMaintenanceRecord(rawInput: unknown) {
  const input = createMaintenanceRecordSchema.parse(rawInput);
  return runOperationsTransaction(
    "transport.manage_maintenance",
    async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const existing = await tx.transportMaintenanceRecord.findUnique({
        where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } },
      });
      if (existing) return existing;

      const vehicle = await tx.transportVehicle.findFirst({
        where: { id: input.vehicleId, schoolId: scope.schoolId },
        select: { id: true, branchId: true, status: true },
      });
      if (!vehicle) throw new OperationsServiceError("Vehicle not found.", 404, "VEHICLE_NOT_FOUND");
      await assertOperationsBranchAccess(tx, scope, "transport.manage_maintenance", vehicle.branchId);

      if (input.markVehicleUnavailable) {
        const activeTrip = await tx.transportTrip.count({
          where: { schoolId: scope.schoolId, vehicleId: vehicle.id, status: "IN_PROGRESS" },
        });
        if (activeTrip > 0) {
          throw new OperationsServiceError(
            "Vehicle is running an active trip; conclude or transfer the trip before moving it to maintenance.",
            409,
            "VEHICLE_IN_ACTIVE_TRIP",
          );
        }
      }

      const school = await tx.school.findUniqueOrThrow({
        where: { id: scope.schoolId },
        select: { defaultCurrency: true },
      });

      const record = await tx.transportMaintenanceRecord.create({
        data: {
          schoolId: scope.schoolId,
          branchId: vehicle.branchId,
          vehicleId: vehicle.id,
          category: input.category,
          reportedIssue: input.reportedIssue,
          maintenanceDate: dateAtUtcStart(input.maintenanceDate),
          odometerKm: input.odometerKm ?? null,
          serviceProvider: input.serviceProvider ?? null,
          expectedCostMinor: input.expectedCostMinor != null ? BigInt(input.expectedCostMinor) : null,
          currency: school.defaultCurrency,
          scheduledServiceDate: input.scheduledServiceDate ? dateAtUtcStart(input.scheduledServiceDate) : null,
          nextServiceDate: input.nextServiceDate ? dateAtUtcStart(input.nextServiceDate) : null,
          nextServiceOdometerKm: input.nextServiceOdometerKm ?? null,
          responsibleEmployeeId: input.responsibleEmployeeId ?? null,
          status: input.markVehicleUnavailable ? "IN_PROGRESS" : "SCHEDULED",
          clearanceStatus: "PENDING",
          remarks: input.remarks ?? null,
          createdByUserId: scope.actor.userId,
          idempotencyKey: input.idempotencyKey,
        },
      });

      if (input.markVehicleUnavailable && vehicle.status !== "RETIRED") {
        await tx.transportVehicle.update({ where: { id: vehicle.id }, data: { status: "UNDER_MAINTENANCE" } });
      }

      await recordAudit(tx, scope, {
        action: "TRANSPORT_MAINTENANCE_CREATED",
        entityType: "TransportMaintenanceRecord",
        entityId: record.id,
        metadata: { vehicleId: vehicle.id, category: input.category },
      });
      return record;
    },
    { requestedBranchId: input.branchId },
  );
}

export async function updateMaintenanceLifecycle(recordId: string, rawInput: unknown) {
  const input = updateMaintenanceLifecycleSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_maintenance", async (tx, scope) => {
    const record = await tx.transportMaintenanceRecord.findFirst({
      where: { id: recordId, schoolId: scope.schoolId },
    });
    if (!record) throw new OperationsServiceError("Maintenance record was not found.", 404, "MAINTENANCE_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.manage_maintenance", record.branchId);

    const transition = validateMaintenanceLifecycleTransition(record.status, input.action);
    if (!transition.allowed) {
      throw new OperationsServiceError(transition.reason ?? "Invalid maintenance transition.", 409, "INVALID_MAINTENANCE_STATE");
    }

    const updated = await tx.transportMaintenanceRecord.update({
      where: { id: record.id },
      data: {
        status: transition.nextStatus,
        ...(input.actualCostMinor !== undefined
          ? { actualCostMinor: input.actualCostMinor != null ? BigInt(input.actualCostMinor) : null }
          : {}),
        ...(input.invoiceFileAssetId !== undefined ? { invoiceFileAssetId: input.invoiceFileAssetId } : {}),
        ...(input.nextServiceDate !== undefined
          ? { nextServiceDate: input.nextServiceDate ? dateAtUtcStart(input.nextServiceDate) : null }
          : {}),
        ...(input.nextServiceOdometerKm !== undefined ? { nextServiceOdometerKm: input.nextServiceOdometerKm } : {}),
        ...(input.remarks !== undefined ? { remarks: input.remarks } : {}),
        ...(input.action === "COMPLETE_WORK" ? { completedAt: new Date() } : {}),
        ...(input.action === "CLEAR_AND_RESTORE"
          ? {
              clearanceStatus: "APPROVED",
              clearedByUserId: scope.actor.userId,
              clearedAt: new Date(),
              vehicleRestoredAfterClearance: true,
            }
          : {}),
      },
    });

    if (transition.restoresVehicle) {
      const remainingOpen = await tx.transportMaintenanceRecord.count({
        where: {
          schoolId: scope.schoolId,
          vehicleId: record.vehicleId,
          id: { not: record.id },
          status: { in: ["IN_PROGRESS", "WORK_COMPLETED"] },
        },
      });
      if (remainingOpen === 0) {
        const activeRoute = await tx.transportRoute.findFirst({
          where: { schoolId: scope.schoolId, vehicleId: record.vehicleId, isActive: true },
          select: { id: true },
        });
        await tx.transportVehicle.update({
          where: { id: record.vehicleId },
          data: { status: input.restoreVehicleStatus ?? (activeRoute ? "ASSIGNED" : "AVAILABLE") },
        });
      }
    }

    await recordAudit(tx, scope, {
      action: `TRANSPORT_MAINTENANCE_${input.action}`,
      entityType: "TransportMaintenanceRecord",
      entityId: record.id,
      metadata: { restoresVehicle: transition.restoresVehicle },
    });
    return updated;
  });
}

// =========================================================
// 3. TRANSPORT EXPENSES + FINANCE SYNC & READ-ONLY FEES
// =========================================================

export async function listTransportExpensesExtended() {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "transport.view");
    const entries = await tx.transportExpenseEntry.findMany({
      where: { schoolId: scope.schoolId, ...branchWhere(visibility.branchIds, visibility.includeUnassigned) },
      orderBy: [{ expenseDate: "desc" }, { createdAt: "desc" }],
      take: 100,
    });
    return entries.map((e) => ({ ...e, amountMinor: Number(e.amountMinor) }));
  });
}

export async function createTransportExpenseExtended(rawInput: unknown) {
  const input = createTransportExpenseSchema.parse(rawInput);
  return runOperationsTransaction(
    "transport.manage_maintenance",
    async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const existing = await tx.transportExpenseEntry.findUnique({
        where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } },
      });
      if (existing) return existing;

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
        { seriesKey: "TRN_EXP", prefix: "TEXP-", padding: 6 },
      );

      let linkedExpenseRecordId: string | null = null;
      const entryId = randomUUID();

      if (input.forwardToFinance) {
        const categories = await tx.expenseCategory.findMany({
          where: { schoolId: scope.schoolId, isActive: true },
          select: { id: true, code: true, name: true },
        });
        const cat =
          categories.find((c) => c.code.toUpperCase().includes(input.category)) ??
          categories.find((c) => c.code.toUpperCase().includes("TRANSPORT") || c.name.toUpperCase().includes("TRANSPORT")) ??
          categories[0];

        if (cat) {
          const finNumber = await nextTenantNumber(
            tx,
            {
              schoolId: scope.schoolId,
              branchId: scope.branchId ?? undefined,
              actorId: scope.actor.userId,
              actorMembershipId: scope.actor.membershipId!,
            },
            { seriesKey: "FIN_EXP", prefix: "EXP-", padding: 6 },
          );
          const finExp = await tx.expenseRecord.create({
            data: {
              schoolId: scope.schoolId,
              expenseNumber: finNumber,
              categoryId: cat.id,
              branchId: scope.branchId,
              description: `[Transport ${input.category}] ${input.vendorName} — ${input.description}`,
              transactionDate: dateAtUtcStart(input.expenseDate),
              currency: school.defaultCurrency,
              amountMinor: BigInt(input.amountMinor),
              sourceModule: "TRANSPORT_EXPENSE",
              sourceId: entryId,
              idempotencyKey: `fin:${input.idempotencyKey}`,
              supportingFileId: input.receiptFileAssetId ?? null,
              status: "PENDING_APPROVAL",
              createdByUserId: scope.actor.userId,
              approvals: { create: [{ stepNumber: 1, status: "PENDING" }] },
            },
          });
          linkedExpenseRecordId = finExp.id;
        }
      }

      const entry = await tx.transportExpenseEntry.create({
        data: {
          id: entryId,
          schoolId: scope.schoolId,
          branchId: scope.branchId,
          expenseNumber,
          category: input.category,
          vehicleId: input.vehicleId ?? null,
          routeId: input.routeId ?? null,
          expenseDate: dateAtUtcStart(input.expenseDate),
          vendorName: input.vendorName,
          amountMinor: BigInt(input.amountMinor),
          currency: school.defaultCurrency,
          paymentReference: input.paymentReference ?? null,
          invoiceNumber: input.invoiceNumber ?? null,
          receiptFileAssetId: input.receiptFileAssetId ?? null,
          description: input.description,
          approvalStatus: "PENDING_APPROVAL",
          linkedExpenseRecordId,
          submittedByUserId: scope.actor.userId,
          idempotencyKey: input.idempotencyKey,
        },
      });

      await recordAudit(tx, scope, {
        action: "TRANSPORT_EXPENSE_ENTRY_CREATED",
        entityType: "TransportExpenseEntry",
        entityId: entry.id,
        metadata: { category: input.category, syncedToFinance: Boolean(linkedExpenseRecordId) },
      });
      return { ...entry, amountMinor: Number(entry.amountMinor) };
    },
    { requestedBranchId: input.branchId },
  );
}

export async function getTransportFeesReadOnlyOverview() {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const [routes, stops, categories, activeAllocationsCount] = await Promise.all([
      tx.transportRoute.findMany({
        where: { schoolId: scope.schoolId, isActive: true },
        select: { id: true, code: true, name: true, feeCategoryCode: true },
      }),
      tx.transportStop.findMany({
        where: { schoolId: scope.schoolId, isActive: true },
        select: { id: true, code: true, name: true, feeCategoryCode: true },
      }),
      tx.feeCategory.findMany({
        where: {
          schoolId: scope.schoolId,
          isActive: true,
          OR: [
            { code: { contains: "TRANS", mode: "insensitive" } },
            { name: { contains: "Transport", mode: "insensitive" } },
          ],
        },
        include: {
          structureItems: {
            select: { amountMinor: true, scheduleKey: true, structure: { select: { name: true, currency: true, status: true } } },
          },
        },
      }),
      tx.studentTransportAllocation.count({ where: { schoolId: scope.schoolId, status: "ACTIVE" } }),
    ]);

    return {
      readOnlyNotice:
        "Transport Managers can view fee slabs and forward fee adjustment enquiries to Accounts. Fee collections, refunds, and concessions remain restricted to Finance.",
      activeTransportEnrollments: activeAllocationsCount,
      feeCategories: categories.map((cat) => ({
        id: cat.id,
        code: cat.code,
        name: cat.name,
        frequency: cat.frequency,
        items: cat.structureItems.map((it) => ({
          structureName: it.structure.name,
          status: it.structure.status,
          currency: it.structure.currency,
          amountMinor: Number(it.amountMinor),
          scheduleKey: it.scheduleKey,
        })),
      })),
      routeFeeTags: routes,
      stopFeeTags: stops,
    };
  });
}

// =========================================================
// 4. STAFF DIRECTORY (DRIVERS & CONDUCTORS), ATTENDANCE & SUBSTITUTIONS
// =========================================================

export async function listTransportStaffWorkspace() {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const employees = await tx.employee.findMany({
      where: {
        schoolId: scope.schoolId,
        status: "ACTIVE",
        OR: [
          { categoryKey: { in: ["TRANSPORT", "DRIVER", "CONDUCTOR", "NON_TEACHING"] } },
          { currentDesignation: { name: { contains: "Driver", mode: "insensitive" } } },
          { currentDesignation: { name: { contains: "Conductor", mode: "insensitive" } } },
          { currentDesignation: { name: { contains: "Attendant", mode: "insensitive" } } },
        ],
      },
      // Strictly exclude sensitive compensation/bank/payroll details
      select: {
        id: true,
        employeeCode: true,
        displayName: true,
        officialEmail: true,
        personalPhone: true,
        categoryKey: true,
        employmentType: true,
        currentBranchId: true,
        currentDesignation: { select: { name: true } },
      },
      orderBy: { displayName: "asc" },
      take: 150,
    });

    const empIds = employees.map((e) => e.id);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const [verifications, attendanceToday, activeLeaves, substitutions, vehicles] = await Promise.all([
      empIds.length
        ? tx.transportEmployeeVerification.findMany({
            where: { schoolId: scope.schoolId, employeeId: { in: empIds } },
          })
        : [],
      empIds.length
        ? tx.employeeDailyAttendance.findMany({
            where: { schoolId: scope.schoolId, employeeId: { in: empIds }, attendanceDate: today },
            select: { employeeId: true, status: true, lateMinutes: true, firstCheckInAt: true },
          })
        : [],
      empIds.length
        ? tx.leaveApplication.findMany({
            where: {
              schoolId: scope.schoolId,
              employeeId: { in: empIds },
              status: "APPROVED",
              startDate: { lte: today },
              endDate: { gte: today },
            },
            select: { employeeId: true, generalReason: true, endDate: true },
          })
        : [],
      tx.transportAssignmentChange.findMany({
        where: { schoolId: scope.schoolId, status: { in: ["PENDING", "ACTIVE"] } },
        orderBy: { effectiveDate: "desc" },
        take: 40,
      }),
      tx.transportVehicle.findMany({
        where: { schoolId: scope.schoolId },
        select: { id: true, vehicleNo: true, assignedDriverEmployeeId: true, assignedConductorEmployeeId: true },
      }),
    ]);

    const verifByEmp = new Map(verifications.map((v) => [v.employeeId, v]));
    const attByEmp = new Map(attendanceToday.map((a) => [a.employeeId, a]));
    const leaveByEmp = new Map(activeLeaves.map((l) => [l.employeeId!, l]));

    const staff = employees.map((emp) => {
      const ver = verifByEmp.get(emp.id) ?? null;
      const att = attByEmp.get(emp.id) ?? null;
      const leave = leaveByEmp.get(emp.id) ?? null;
      const assignedVehicle = vehicles.find(
        (v) => v.assignedDriverEmployeeId === emp.id || v.assignedConductorEmployeeId === emp.id,
      );
      const roleTitle = emp.currentDesignation?.name ?? emp.categoryKey;
      const staffRole =
        ver?.staffRole ??
        (roleTitle.toLowerCase().includes("conductor") || roleTitle.toLowerCase().includes("attendant")
          ? "CONDUCTOR"
          : "DRIVER");
      return {
        ...emp,
        designationTitle: emp.currentDesignation?.name ?? null,
        staffRole,
        verification: ver,
        licenceExpiryStatus: ver ? classifyDocumentExpiryBucket(ver.licenceExpiresAt) : null,
        attendanceTodayStatus: leave ? "ON_LEAVE" : att?.status ?? "NOT_MARKED",
        lateMinutes: att?.lateMinutes ?? 0,
        onLeave: Boolean(leave),
        leaveUntil: leave?.endDate ?? null,
        assignedVehicleNo: assignedVehicle?.vehicleNo ?? null,
      };
    });

    return { staff, substitutions };
  });
}

export async function upsertTransportEmployeeVerification(rawInput: unknown) {
  const input = upsertTransportEmployeeVerificationSchema.parse(rawInput);
  const perm = input.verifyNow ? "transport.manage_documents" : "transport.manage_drivers";
  return runOperationsTransaction(
    perm,
    async (tx, scope) => {
      const emp = await tx.employee.findFirst({
        where: { id: input.employeeId, schoolId: scope.schoolId },
        select: { id: true, currentBranchId: true },
      });
      if (!emp) throw new OperationsServiceError("Transport employee was not found.", 404, "EMPLOYEE_NOT_FOUND");

      const rec = await tx.transportEmployeeVerification.upsert({
        where: {
          schoolId_employeeId_staffRole: {
            schoolId: scope.schoolId,
            employeeId: emp.id,
            staffRole: input.staffRole,
          },
        },
        create: {
          schoolId: scope.schoolId,
          branchId: emp.currentBranchId,
          employeeId: emp.id,
          staffRole: input.staffRole,
          licenceNumber: input.licenceNumber ?? null,
          licenceCategory: input.licenceCategory ?? null,
          licenceExpiresAt: input.licenceExpiresAt ? dateAtUtcStart(input.licenceExpiresAt) : null,
          identityVerificationStatus: input.verifyNow ? "VERIFIED" : input.identityVerificationStatus,
          schoolVerificationStatus: input.verifyNow ? "VERIFIED" : input.schoolVerificationStatus,
          medicalFitnessStatus: input.medicalFitnessStatus,
          medicalExpiresAt: input.medicalExpiresAt ? dateAtUtcStart(input.medicalExpiresAt) : null,
          trainingCompleted: input.trainingCompleted,
          trainingCompletedAt: input.trainingCompletedAt ? dateAtUtcStart(input.trainingCompletedAt) : null,
          dutyScheduleLabel: input.dutyScheduleLabel ?? null,
          operationalNotes: input.operationalNotes ?? null,
          documentFileAssetId: input.documentFileAssetId ?? null,
          verifiedByUserId: input.verifyNow ? scope.actor.userId : null,
          verifiedAt: input.verifyNow ? new Date() : null,
        },
        update: {
          licenceNumber: input.licenceNumber ?? undefined,
          licenceCategory: input.licenceCategory ?? undefined,
          licenceExpiresAt: input.licenceExpiresAt !== undefined ? (input.licenceExpiresAt ? dateAtUtcStart(input.licenceExpiresAt) : null) : undefined,
          identityVerificationStatus: input.verifyNow ? "VERIFIED" : input.identityVerificationStatus,
          schoolVerificationStatus: input.verifyNow ? "VERIFIED" : input.schoolVerificationStatus,
          medicalFitnessStatus: input.medicalFitnessStatus,
          medicalExpiresAt: input.medicalExpiresAt !== undefined ? (input.medicalExpiresAt ? dateAtUtcStart(input.medicalExpiresAt) : null) : undefined,
          trainingCompleted: input.trainingCompleted,
          trainingCompletedAt: input.trainingCompletedAt !== undefined ? (input.trainingCompletedAt ? dateAtUtcStart(input.trainingCompletedAt) : null) : undefined,
          dutyScheduleLabel: input.dutyScheduleLabel ?? undefined,
          operationalNotes: input.operationalNotes ?? undefined,
          documentFileAssetId: input.documentFileAssetId ?? undefined,
          ...(input.verifyNow ? { verifiedByUserId: scope.actor.userId, verifiedAt: new Date() } : {}),
        },
      });
      await recordAudit(tx, scope, {
        action: input.verifyNow ? "TRANSPORT_STAFF_VERIFIED" : "TRANSPORT_STAFF_RECORD_UPDATED",
        entityType: "TransportEmployeeVerification",
        entityId: rec.id,
        metadata: { staffRole: input.staffRole },
      });
      return rec;
    },
    { requestedBranchId: input.branchId },
  );
}

export async function createTransportAssignmentChange(rawInput: unknown) {
  const input = createAssignmentChangeSchema.parse(rawInput);
  return runOperationsTransaction(
    "transport.manage_drivers",
    async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const existing = await tx.transportAssignmentChange.findUnique({
        where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } },
      });
      if (existing) return existing;

      const effectiveDate = dateAtUtcStart(input.effectiveDate);

      if (input.changeType === "REPLACEMENT_VEHICLE") {
        if (!input.replacementVehicleId) {
          throw new OperationsServiceError("Replacement vehicle is required.", 400, "REPLACEMENT_VEHICLE_REQUIRED");
        }
        const replacement = await tx.transportVehicle.findFirst({
          where: { id: input.replacementVehicleId, schoolId: scope.schoolId },
        });
        if (!replacement) throw new OperationsServiceError("Replacement vehicle not found.", 404, "VEHICLE_NOT_FOUND");
        if (!["AVAILABLE", "ASSIGNED"].includes(replacement.status)) {
          throw new OperationsServiceError(
            `Replacement vehicle ${replacement.vehicleNo} is ${replacement.status} and lacks clearance.`,
            409,
            "VEHICLE_UNAVAILABLE",
          );
        }
        if (input.tripId) {
          const trip = await tx.transportTrip.findFirst({
            where: { id: input.tripId, schoolId: scope.schoolId },
            select: { routeId: true, tripDate: true, direction: true },
          });
          if (trip) {
            const conflictingTrip = await tx.transportTrip.findFirst({
              where: {
                schoolId: scope.schoolId,
                vehicleId: replacement.id,
                id: { not: input.tripId },
                tripDate: trip.tripDate,
                direction: trip.direction,
                status: { in: ["SCHEDULED", "READY", "IN_PROGRESS"] },
              },
              select: { id: true },
            });
            if (conflictingTrip) {
              throw new OperationsServiceError("Replacement vehicle is already committed to another trip in that slot.", 409, "REPLACEMENT_VEHICLE_CONFLICT");
            }
            const allocCount = await tx.studentTransportAllocation.count({
              where: { schoolId: scope.schoolId, routeId: trip.routeId, status: "ACTIVE" },
            });
            const cap = replacement.approvedStudentCapacity ?? replacement.passengerCapacity;
            if (allocCount > cap) {
              throw new OperationsServiceError(
                `Replacement vehicle capacity (${cap}) cannot accommodate ${allocCount} allocated students.`,
                409,
                "CAPACITY_INSUFFICIENT",
              );
            }
            await tx.transportTrip.update({ where: { id: input.tripId }, data: { vehicleId: replacement.id } });
          }
        }
      } else {
        if (!input.replacementEmployeeId) {
          throw new OperationsServiceError("Substitute driver/conductor is required.", 400, "SUBSTITUTE_REQUIRED");
        }
        const conflict = await tx.transportTrip.findFirst({
          where: {
            schoolId: scope.schoolId,
            tripDate: effectiveDate,
            ...(input.tripId ? { id: { not: input.tripId } } : {}),
            status: { in: ["SCHEDULED", "READY", "IN_PROGRESS"] },
            ...(input.changeType === "SUBSTITUTE_DRIVER"
              ? { driverEmployeeId: input.replacementEmployeeId }
              : { attendantEmployeeId: input.replacementEmployeeId }),
          },
          select: { id: true },
        });
        if (conflict) {
          throw new OperationsServiceError("Substitute crew member already has an overlapping trip duty.", 409, "SUBSTITUTE_CONFLICT");
        }
        if (input.tripId) {
          await tx.transportTrip.update({
            where: { id: input.tripId },
            data:
              input.changeType === "SUBSTITUTE_DRIVER"
                ? { driverEmployeeId: input.replacementEmployeeId }
                : { attendantEmployeeId: input.replacementEmployeeId },
          });
        }
      }

      const change = await tx.transportAssignmentChange.create({
        data: {
          schoolId: scope.schoolId,
          branchId: scope.branchId,
          tripId: input.tripId ?? null,
          routeId: input.routeId ?? null,
          changeType: input.changeType,
          reasonCode: input.reasonCode,
          originalVehicleId: input.originalVehicleId ?? null,
          replacementVehicleId: input.replacementVehicleId ?? null,
          originalEmployeeId: input.originalEmployeeId ?? null,
          replacementEmployeeId: input.replacementEmployeeId ?? null,
          effectiveDate,
          endDate: input.endDate ? dateAtUtcStart(input.endDate) : null,
          status: "ACTIVE",
          remarks: input.remarks ?? null,
          createdByUserId: scope.actor.userId,
          idempotencyKey: input.idempotencyKey,
        },
      });

      await recordAudit(tx, scope, {
        action: `TRANSPORT_${input.changeType}_ASSIGNED`,
        entityType: "TransportAssignmentChange",
        entityId: change.id,
        metadata: { reasonCode: input.reasonCode, tripId: input.tripId ?? null },
      });
      return change;
    },
    { requestedBranchId: input.branchId },
  );
}

// =========================================================
// 5. EMERGENCIES, INCIDENTS, COMPLAINTS & TRANSPORT REQUESTS
// =========================================================

export async function listEmergencyAlerts() {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "transport.view");
    return tx.transportEmergencyAlert.findMany({
      where: { schoolId: scope.schoolId, ...branchWhere(visibility.branchIds, visibility.includeUnassigned) },
      orderBy: [{ createdAt: "desc" }],
      take: 60,
    });
  });
}

export async function createEmergencyAlert(rawInput: unknown) {
  const input = createEmergencyAlertSchema.parse(rawInput);
  return runOperationsTransaction(
    "transport.manage_trips",
    async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const existing = await tx.transportEmergencyAlert.findUnique({
        where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } },
      });
      if (existing) return existing;

      let affectedPassengerCount = input.affectedPassengerCount ?? null;
      if (affectedPassengerCount == null && input.routeId) {
        affectedPassengerCount = await tx.studentTransportAllocation.count({
          where: { schoolId: scope.schoolId, routeId: input.routeId, status: "ACTIVE" },
        });
      }

      const timeline = [
        {
          at: new Date().toISOString(),
          actorUserId: scope.actor.userId,
          action: "ALERT_CREATED",
          note: input.description,
        },
      ];

      const alert = await tx.transportEmergencyAlert.create({
        data: {
          schoolId: scope.schoolId,
          branchId: scope.branchId,
          tripId: input.tripId ?? null,
          vehicleId: input.vehicleId ?? null,
          routeId: input.routeId ?? null,
          category: input.category,
          severity: input.severity,
          status: "ACTIVE",
          title: input.title,
          description: input.description,
          lastConfirmedLatitude: input.lastConfirmedLatitude != null ? String(input.lastConfirmedLatitude) : null,
          lastConfirmedLongitude: input.lastConfirmedLongitude != null ? String(input.lastConfirmedLongitude) : null,
          lastLocationAt: input.lastConfirmedLatitude != null ? new Date() : null,
          affectedPassengerCount,
          assignedEmployeeId: input.assignedEmployeeId ?? null,
          timelineJson: timeline,
          reportedByUserId: scope.actor.userId,
          idempotencyKey: input.idempotencyKey,
        },
      });

      const adminMemberships = await tx.schoolRoleAssignment.findMany({
        where: {
          schoolId: scope.schoolId,
          status: "ACTIVE",
          role: { key: { in: ["PRINCIPAL", "VICE_PRINCIPAL", "ADMIN", "BRANCH_ADMIN"] } },
        },
        select: { membership: { select: { userId: true } } },
      });
      const adminUserIds = Array.from(new Set(adminMemberships.map((m) => m.membership.userId)));

      let notifiedAdmins = 0;
      if (adminUserIds.length > 0) {
        await tx.schoolNotification.createMany({
          data: adminUserIds.map((recipientUserId) => ({
            schoolId: scope.schoolId,
            branchId: scope.branchId,
            recipientUserId,
            category: "transport",
            severity: "CRITICAL",
            title: `[Transport Emergency] ${input.title}`,
            body: `${input.category}: ${input.description}`,
            actionHref: "/portal/transport",
            entityType: "TransportEmergencyAlert",
            entityId: alert.id,
            dedupeKey: `emergency:${alert.id}`,
          })),
          skipDuplicates: true,
        });
        notifiedAdmins = adminUserIds.length;
      }

      await recordAudit(tx, scope, {
        action: "TRANSPORT_EMERGENCY_CREATED",
        entityType: "TransportEmergencyAlert",
        entityId: alert.id,
        metadata: { category: input.category, notifiedAdmins },
      });
      return { ...alert, notifiedAdmins, emergencyServicesDisclaimer: "App alerts support school coordination only; call national/local emergency services directly in life-safety situations." };
    },
    { requestedBranchId: input.branchId },
  );
}

export async function updateEmergencyAlert(alertId: string, rawInput: unknown) {
  const input = updateEmergencyAlertSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_trips", async (tx, scope) => {
    const alert = await tx.transportEmergencyAlert.findFirst({
      where: { id: alertId, schoolId: scope.schoolId },
    });
    if (!alert) throw new OperationsServiceError("Emergency alert not found.", 404, "EMERGENCY_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.manage_trips", alert.branchId);

    const prevTimeline = Array.isArray(alert.timelineJson) ? alert.timelineJson : [];
    const nextStatus =
      input.action === "ACKNOWLEDGE"
        ? "ACKNOWLEDGED"
        : input.action === "DISPATCH_ASSISTANCE"
          ? "ASSISTANCE_DISPATCHED"
          : input.action === "RESOLVE"
            ? "RESOLVED"
            : alert.status;

    const updated = await tx.transportEmergencyAlert.update({
      where: { id: alert.id },
      data: {
        status: nextStatus,
        ...(input.assignedEmployeeId !== undefined ? { assignedEmployeeId: input.assignedEmployeeId } : {}),
        ...(input.action === "ACKNOWLEDGE" && !alert.acknowledgedAt
          ? { acknowledgedByUserId: scope.actor.userId, acknowledgedAt: new Date() }
          : {}),
        ...(input.action === "RESOLVE" ? { resolvedByUserId: scope.actor.userId, resolvedAt: new Date() } : {}),
        timelineJson: [
          ...prevTimeline,
          { at: new Date().toISOString(), actorUserId: scope.actor.userId, action: input.action, note: input.note },
        ],
      },
    });
    await recordAudit(tx, scope, {
      action: `TRANSPORT_EMERGENCY_${input.action}`,
      entityType: "TransportEmergencyAlert",
      entityId: alert.id,
      metadata: { nextStatus },
    });
    return updated;
  });
}

export async function listIncidentReports() {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "transport.view");
    return tx.transportIncidentReport.findMany({
      where: { schoolId: scope.schoolId, ...branchWhere(visibility.branchIds, visibility.includeUnassigned) },
      orderBy: [{ occurredAt: "desc" }],
      take: 80,
    });
  });
}

export async function createIncidentReport(rawInput: unknown) {
  const input = createIncidentReportSchema.parse(rawInput);
  return runOperationsTransaction(
    "transport.manage_trips",
    async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const existing = await tx.transportIncidentReport.findUnique({
        where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } },
      });
      if (existing) return existing;

      const incidentNumber = await nextTenantNumber(
        tx,
        { schoolId: scope.schoolId, branchId: scope.branchId ?? undefined, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
        { seriesKey: "TRN_INC", prefix: "TRN-INC-", padding: 5 },
      );

      const report = await tx.transportIncidentReport.create({
        data: {
          schoolId: scope.schoolId,
          branchId: scope.branchId,
          incidentNumber,
          category: input.category,
          occurredAt: new Date(input.occurredAt),
          vehicleId: input.vehicleId ?? null,
          driverEmployeeId: input.driverEmployeeId ?? null,
          conductorEmployeeId: input.conductorEmployeeId ?? null,
          routeId: input.routeId ?? null,
          tripId: input.tripId ?? null,
          locationText: input.locationText,
          description: input.description,
          affectedSummary: input.affectedSummary ?? null,
          immediateActions: input.immediateActions ?? null,
          attachmentFileAssetId: input.attachmentFileAssetId ?? null,
          followUpDate: input.followUpDate ? dateAtUtcStart(input.followUpDate) : null,
          status: "REPORTED",
          timelineJson: [{ at: new Date().toISOString(), status: "REPORTED", actorUserId: scope.actor.userId }],
          reportedByUserId: scope.actor.userId,
          idempotencyKey: input.idempotencyKey,
        },
      });
      await recordAudit(tx, scope, {
        action: "TRANSPORT_INCIDENT_REPORTED",
        entityType: "TransportIncidentReport",
        entityId: report.id,
        metadata: { incidentNumber, category: input.category },
      });
      return report;
    },
    { requestedBranchId: input.branchId },
  );
}

export async function updateIncidentReport(incidentId: string, rawInput: unknown) {
  const input = updateIncidentReportSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_trips", async (tx, scope) => {
    const report = await tx.transportIncidentReport.findFirst({ where: { id: incidentId, schoolId: scope.schoolId } });
    if (!report) throw new OperationsServiceError("Incident report not found.", 404, "INCIDENT_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.manage_trips", report.branchId);
    const prev = Array.isArray(report.timelineJson) ? report.timelineJson : [];
    const updated = await tx.transportIncidentReport.update({
      where: { id: report.id },
      data: {
        status: input.status,
        ...(input.investigatingEmployeeId !== undefined ? { investigatingEmployeeId: input.investigatingEmployeeId } : {}),
        ...(input.followUpDate !== undefined ? { followUpDate: input.followUpDate ? dateAtUtcStart(input.followUpDate) : null } : {}),
        ...(input.resolutionNotes !== undefined ? { resolutionNotes: input.resolutionNotes } : {}),
        timelineJson: [
          ...prev,
          { at: new Date().toISOString(), status: input.status, actorUserId: scope.actor.userId, note: input.note ?? null },
        ],
      },
    });
    await recordAudit(tx, scope, {
      action: `TRANSPORT_INCIDENT_${input.status}`,
      entityType: "TransportIncidentReport",
      entityId: report.id,
    });
    return updated;
  });
}

export async function listTransportComplaints() {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "transport.view");
    return tx.transportComplaintRecord.findMany({
      where: { schoolId: scope.schoolId, ...branchWhere(visibility.branchIds, visibility.includeUnassigned) },
      orderBy: [{ createdAt: "desc" }],
      take: 100,
    });
  });
}

export async function createTransportComplaint(rawInput: unknown) {
  const input = createTransportComplaintSchema.parse(rawInput);
  return runOperationsTransaction(
    "transport.view",
    async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const existing = await tx.transportComplaintRecord.findUnique({
        where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } },
      });
      if (existing) return existing;

      const complaintNumber = await nextTenantNumber(
        tx,
        { schoolId: scope.schoolId, branchId: scope.branchId ?? undefined, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
        { seriesKey: "TRN_CMP", prefix: "TRN-CMP-", padding: 5 },
      );

      const complaint = await tx.transportComplaintRecord.create({
        data: {
          schoolId: scope.schoolId,
          branchId: scope.branchId,
          complaintNumber,
          category: input.category,
          priority: input.priority,
          studentId: input.studentId ?? null,
          vehicleId: input.vehicleId ?? null,
          routeId: input.routeId ?? null,
          title: input.title,
          description: input.description,
          supportingFileAssetId: input.supportingFileAssetId ?? null,
          responseDeadline: input.responseDeadline ? new Date(input.responseDeadline) : null,
          status: input.category === "STUDENT_SAFETY" || input.priority === "URGENT" ? "ESCALATED" : "OPEN",
          createdByUserId: scope.actor.userId,
          idempotencyKey: input.idempotencyKey,
        },
      });
      await recordAudit(tx, scope, {
        action: "TRANSPORT_COMPLAINT_CREATED",
        entityType: "TransportComplaintRecord",
        entityId: complaint.id,
        metadata: { category: input.category, priority: input.priority },
      });
      return complaint;
    },
    { requestedBranchId: input.branchId },
  );
}

export async function updateTransportComplaint(complaintId: string, rawInput: unknown) {
  const input = updateTransportComplaintSchema.parse(rawInput);
  return runOperationsTransaction("transport.manage_trips", async (tx, scope) => {
    const row = await tx.transportComplaintRecord.findFirst({ where: { id: complaintId, schoolId: scope.schoolId } });
    if (!row) throw new OperationsServiceError("Transport complaint not found.", 404, "COMPLAINT_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.manage_trips", row.branchId);
    return tx.transportComplaintRecord.update({
      where: { id: row.id },
      data: {
        status: input.status,
        ...(input.assignedEmployeeId !== undefined ? { assignedEmployeeId: input.assignedEmployeeId } : {}),
        ...(input.resolutionRemarks !== undefined ? { resolutionRemarks: input.resolutionRemarks } : {}),
        ...(input.parentFeedback !== undefined ? { parentFeedback: input.parentFeedback } : {}),
      },
    });
  });
}

export async function listTransportRequests() {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const visibility = await branchVisibility(tx, scope, "transport.view");
    const rows = await tx.transportRequestRecord.findMany({
      where: { schoolId: scope.schoolId, ...branchWhere(visibility.branchIds, visibility.includeUnassigned) },
      orderBy: [{ createdAt: "desc" }],
      take: 100,
    });
    return rows.map((r) => ({ ...r, feeImpactMinor: r.feeImpactMinor != null ? Number(r.feeImpactMinor) : null }));
  });
}

export async function createTransportRequest(rawInput: unknown) {
  const input = createTransportRequestSchema.parse(rawInput);
  return runOperationsTransaction(
    "transport.view",
    async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      const existing = await tx.transportRequestRecord.findUnique({
        where: { schoolId_idempotencyKey: { schoolId: scope.schoolId, idempotencyKey: input.idempotencyKey } },
      });
      if (existing) return existing;

      const requestNumber = await nextTenantNumber(
        tx,
        { schoolId: scope.schoolId, branchId: scope.branchId ?? undefined, actorId: scope.actor.userId, actorMembershipId: scope.actor.membershipId! },
        { seriesKey: "TRN_REQ", prefix: "TRN-REQ-", padding: 5 },
      );

      const req = await tx.transportRequestRecord.create({
        data: {
          schoolId: scope.schoolId,
          branchId: scope.branchId,
          requestNumber,
          category: input.category,
          studentId: input.studentId,
          existingAllocationId: input.existingAllocationId ?? null,
          requestedRouteId: input.requestedRouteId ?? null,
          requestedPickupStopId: input.requestedPickupStopId ?? null,
          requestedDropStopId: input.requestedDropStopId ?? null,
          effectiveDate: input.effectiveDate ? dateAtUtcStart(input.effectiveDate) : null,
          reason: input.reason,
          feeImpactMinor: input.feeImpactMinor != null ? BigInt(input.feeImpactMinor) : null,
          supportingFileAssetId: input.supportingFileAssetId ?? null,
          status: "SUBMITTED",
          decisionHistoryJson: [{ at: new Date().toISOString(), decision: "SUBMITTED", by: scope.actor.userId }],
          createdByUserId: scope.actor.userId,
          idempotencyKey: input.idempotencyKey,
        },
      });
      return { ...req, feeImpactMinor: req.feeImpactMinor != null ? Number(req.feeImpactMinor) : null };
    },
    { requestedBranchId: input.branchId },
  );
}

export async function reviewTransportRequest(requestId: string, rawInput: unknown) {
  const input = reviewTransportRequestSchema.parse(rawInput);
  return runOperationsTransaction("transport.assign_students", async (tx, scope) => {
    const req = await tx.transportRequestRecord.findFirst({ where: { id: requestId, schoolId: scope.schoolId } });
    if (!req) throw new OperationsServiceError("Transport request not found.", 404, "REQUEST_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.assign_students", req.branchId);

    // Check route & vehicle capacity before auto-approving or applying route changes
    if ((input.decision === "APPROVE" || input.decision === "APPLY") && req.requestedRouteId) {
      const route = await tx.transportRoute.findFirst({
        where: { id: req.requestedRouteId, schoolId: scope.schoolId, isActive: true },
      });
      if (!route) throw new OperationsServiceError("Requested route is inactive or unavailable.", 404, "ROUTE_NOT_FOUND");
      await tx.$queryRaw`SELECT "id" FROM "transport_vehicles" WHERE "id" = ${route.vehicleId}::uuid AND "school_id" = ${scope.schoolId}::uuid FOR UPDATE`;
      const vehicle = await tx.transportVehicle.findFirstOrThrow({
        where: { id: route.vehicleId, schoolId: scope.schoolId },
        select: { passengerCapacity: true, approvedStudentCapacity: true },
      });
      const cap = vehicle.approvedStudentCapacity ?? vehicle.passengerCapacity;
      const activeCount = await tx.studentTransportAllocation.count({
        where: { schoolId: scope.schoolId, routeId: route.id, status: "ACTIVE" },
      });
      if (activeCount >= cap) {
        throw new OperationsServiceError(
          "Cannot approve request automatically because target route vehicle has reached full capacity.",
          409,
          "CAPACITY_EXCEEDED",
        );
      }
    }

    const prevHist = Array.isArray(req.decisionHistoryJson) ? req.decisionHistoryJson : [];
    const nextStatus =
      input.decision === "APPROVE"
        ? "APPROVED"
        : input.decision === "REJECT"
          ? "REJECTED"
          : input.decision === "FORWARD"
            ? "FORWARDED"
            : input.decision === "APPLY"
              ? "APPLIED"
              : "UNDER_REVIEW";

    if ((input.applyAllocationNow || input.decision === "APPLY") && req.category === "TRANSPORT_CANCELLATION" && req.existingAllocationId) {
      await tx.studentTransportAllocation.updateMany({
        where: { id: req.existingAllocationId, schoolId: scope.schoolId },
        data: { status: "CANCELLED", remarks: input.decisionNotes },
      });
    }

    const updated = await tx.transportRequestRecord.update({
      where: { id: req.id },
      data: {
        status: nextStatus,
        ...(input.assignedEmployeeId !== undefined ? { assignedEmployeeId: input.assignedEmployeeId } : {}),
        reviewedByUserId: scope.actor.userId,
        reviewedAt: new Date(),
        decisionNotes: input.decisionNotes,
        decisionHistoryJson: [
          ...prevHist,
          { at: new Date().toISOString(), decision: input.decision, by: scope.actor.userId, notes: input.decisionNotes },
        ],
      },
    });
    await recordAudit(tx, scope, {
      action: `TRANSPORT_REQUEST_${nextStatus}`,
      entityType: "TransportRequestRecord",
      entityId: req.id,
      metadata: { category: req.category },
    });
    return { ...updated, feeImpactMinor: updated.feeImpactMinor != null ? Number(updated.feeImpactMinor) : null };
  });
}

// =========================================================
// 6. COMMUNICATION CENTER, ANALYTICS REPORTS & PRIVATE FILES
// =========================================================

export async function listTransportCommunications() {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const notifications = await tx.schoolNotification.findMany({
      where: { schoolId: scope.schoolId, category: "transport" },
      orderBy: [{ createdAt: "desc" }],
      take: 60,
    });
    return notifications;
  });
}

export async function sendTransportCommunication(rawInput: unknown) {
  const input = sendTransportCommunicationSchema.parse(rawInput);
  return runOperationsTransaction(
    "transport.manage_trips",
    async (tx, scope) => {
      await lockOperationsIdempotencyKey(tx, scope, input.idempotencyKey);
      let recipientUserIds: string[] = [];

      if (input.recipientGroup === "ASSIGNED_PARENTS" || input.recipientGroup === "ROUTE") {
        const allocs = await tx.studentTransportAllocation.findMany({
          where: {
            schoolId: scope.schoolId,
            status: "ACTIVE",
            ...(input.routeId ? { routeId: input.routeId } : {}),
          },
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
          recipientUserIds = Array.from(new Set(links.map((g) => g.userId)));
        }
      } else if (input.recipientGroup === "ADMINISTRATION") {
        const admins = await tx.schoolRoleAssignment.findMany({
          where: {
            schoolId: scope.schoolId,
            status: "ACTIVE",
            role: { key: { in: ["PRINCIPAL", "VICE_PRINCIPAL", "ADMIN", "RECEPTIONIST"] } },
          },
          select: { membership: { select: { userId: true } } },
        });
        recipientUserIds = Array.from(new Set(admins.map((a) => a.membership.userId)));
      } else {
        const links = await tx.employeeAccountLink.findMany({
          where: { schoolId: scope.schoolId, status: "ACTIVE" },
          select: { userId: true },
          take: 50,
        });
        recipientUserIds = Array.from(new Set(links.map((l) => l.userId)));
      }

      if (recipientUserIds.length > 0) {
        const safe = sanitizeLockScreenNotification({
          category: input.templateCode,
          title: input.subject,
          body: input.messageBody,
        });
        await tx.schoolNotification.createMany({
          data: recipientUserIds.map((recipientUserId) => ({
            schoolId: scope.schoolId,
            branchId: scope.branchId,
            recipientUserId,
            category: "transport",
            severity: "INFO",
            title: safe.title,
            body: safe.body,
            actionHref: "/portal/parent/transport",
            entityType: "TransportCommunication",
            entityId: input.routeId ?? input.vehicleId ?? null,
            dedupeKey: `trn-comm:${input.idempotencyKey}:${recipientUserId}`,
          })),
          skipDuplicates: true,
        });
      }

      await recordAudit(tx, scope, {
        action: "TRANSPORT_COMMUNICATION_DISPATCHED",
        entityType: "SchoolNotification",
        entityId: input.idempotencyKey,
        metadata: {
          templateCode: input.templateCode,
          recipientGroup: input.recipientGroup,
          inAppRecipients: recipientUserIds.length,
        },
      });
      return {
        dispatchedCount: recipientUserIds.length,
        externalDispatchMode:
          process.env.QA_ENVIRONMENT === "isolated-test"
            ? "ISOLATED_NOOP_EXTERNAL_CHANNELS"
            : "IN_APP_AND_CONFIGURED_CHANNELS",
      };
    },
    { requestedBranchId: input.branchId },
  );
}

export async function getTransportReportsBundle(filters?: { dateFrom?: string; dateTo?: string; branchId?: string }) {
  return runOperationsTransaction(
    "transport.export",
    async (tx, scope) => {
      const visibility = await branchVisibility(tx, scope, "transport.export");
      const bw = branchWhere(visibility.branchIds, visibility.includeUnassigned);
      const [vehicles, routes, allocations, fuelLogs, maintRecords, trips, incidents, complaints, emergencies] =
        await Promise.all([
          tx.transportVehicle.findMany({ where: { schoolId: scope.schoolId, ...bw } }),
          tx.transportRoute.findMany({ where: { schoolId: scope.schoolId, isActive: true, ...bw } }),
          tx.studentTransportAllocation.findMany({ where: { schoolId: scope.schoolId, status: "ACTIVE", ...bw } }),
          tx.transportFuelLog.findMany({ where: { schoolId: scope.schoolId, ...bw }, take: 200 }),
          tx.transportMaintenanceRecord.findMany({ where: { schoolId: scope.schoolId, ...bw }, take: 200 }),
          tx.transportTrip.findMany({ where: { schoolId: scope.schoolId, ...bw }, take: 200 }),
          tx.transportIncidentReport.count({ where: { schoolId: scope.schoolId, ...bw } }),
          tx.transportComplaintRecord.count({ where: { schoolId: scope.schoolId, ...bw, status: { in: ["OPEN", "IN_REVIEW", "ESCALATED"] } } }),
          tx.transportEmergencyAlert.count({ where: { schoolId: scope.schoolId, ...bw, status: { not: "RESOLVED" } } }),
        ]);
      const docs = vehicles.length
        ? await tx.transportVehicleDocument.findMany({
            where: { schoolId: scope.schoolId, vehicleId: { in: vehicles.map((vehicle) => vehicle.id) } },
          })
        : [];

      const vehicleStatusCounts = new Map<string, number>();
      for (const v of vehicles) {
        vehicleStatusCounts.set(v.status, (vehicleStatusCounts.get(v.status) ?? 0) + 1);
      }

      const routeLoad = routes.map((r) => {
        const count = allocations.filter((a) => a.routeId === r.id).length;
        return { label: `${r.code} ${r.name}`, value: count, displayValue: `${count} students` };
      });

      const computedFuel = fuelLogs.filter((l) => l.calculationStatus === "COMPUTED" && l.fuelEfficiencyKmPerLitre != null);
      const fuelByVehicle = vehicles
        .map((v) => {
          const vLogs = computedFuel.filter((l) => l.vehicleId === v.id);
          if (vLogs.length === 0) return null;
          const avg = vLogs.reduce((acc, row) => acc + Number(row.fuelEfficiencyKmPerLitre), 0) / vLogs.length;
          return { label: v.vehicleNo, value: Number(avg.toFixed(2)), displayValue: `${avg.toFixed(2)} km/L` };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      const costByVehicle = vehicles.map((v) => {
        const fuelCost = fuelLogs.filter((l) => l.vehicleId === v.id).reduce((s, r) => s + Number(r.totalAmountMinor), 0);
        const maintCost = maintRecords
          .filter((m) => m.vehicleId === v.id)
          .reduce((s, r) => s + Number(r.actualCostMinor ?? r.expectedCostMinor ?? 0), 0);
        return {
          label: v.vehicleNo,
          value: fuelCost + maintCost,
          displayValue: `INR ${Math.round((fuelCost + maintCost) / 100)}`,
        };
      });

      const unavailableNotices: string[] = [];
      if (fuelLogs.some((f) => f.calculationStatus !== "COMPUTED")) {
        unavailableNotices.push("Fuel logs with partial refuels or missing/uncorrected odometers are excluded from km/L averages.");
      }
      if (vehicles.every((v) => !v.gpsDeviceRef)) {
        unavailableNotices.push("Distance travelled via automated GPS telemetry is unavailable without hardware tracker links.");
      }

      const now = new Date();
      const expiredDocsCount = docs.filter((d) => classifyDocumentExpiryBucket(d.expiresAt, now).bucket === "EXPIRED").length;

      const csvLines = [
        "Metric,Value",
        `Total Vehicles,${vehicles.length}`,
        `Active Routes,${routes.length}`,
        `Assigned Students,${allocations.length}`,
        `Recorded Trips,${trips.length}`,
        `Open Complaints,${complaints}`,
        `Active Emergencies,${emergencies}`,
        `Recorded Incidents,${incidents}`,
        `Expired Documents,${expiredDocsCount}`,
        ...routeLoad.map((r) => `Route:${r.label.replace(/,/g, " ")},${r.value}`),
      ];

      return {
        generatedAt: now.toISOString(),
        scopeSummary: `${filters?.branchId ? "Branch-scoped" : "Authorized School Fleet"} (${vehicles.length} vehicles, ${routes.length} routes)`,
        fleetUtilization: Array.from(vehicleStatusCounts.entries()).map(([label, value]) => ({ label, value })),
        routeStudentLoad: routeLoad,
        fuelEfficiencyByVehicle: fuelByVehicle,
        monthlyOperatingCostMinor: costByVehicle,
        safetySummary: {
          incidents,
          openComplaints: complaints,
          activeEmergencies: emergencies,
          expiredDocsCount,
          completedTrips: trips.filter((t) => t.status === "COMPLETED").length,
          delayedTrips: trips.filter((t) => t.status === "DELAYED").length,
        },
        unavailableNotices,
        csvExportText: csvLines.join("\n"),
      };
    },
    { requestedBranchId: filters?.branchId },
  );
}

export async function uploadPrivateTransportFile(rawInput: {
  bucket: TransportPrivateBucket;
  fileName: string;
  mimeType: string;
  base64Data: string;
  branchId?: string | null;
}) {
  const input = z
    .object({
      bucket: z.enum([
        "vehicles",
        "vehicle-documents",
        "driver-documents",
        "checklists",
        "fuel-receipts",
        "maintenance-invoices",
        "incidents",
        "handover",
        "exports",
      ]),
      fileName: z.string().trim().min(1).max(200),
      mimeType: z.string().trim().min(3).max(127),
      base64Data: z.string().min(4),
      branchId: z.string().uuid().optional().nullable(),
    })
    .parse(rawInput);

  const bytes = Buffer.from(input.base64Data, "base64");
  assertUploadSize(bytes.byteLength);
  const sig = inspectUploadedFileSignature(input.mimeType, bytes);
  if (!sig.valid) {
    throw new OperationsServiceError(sig.reason ?? "Invalid uploaded file signature.", 400, "INVALID_FILE_SIGNATURE");
  }

  return runOperationsTransaction(
    "transport.manage_documents",
    async (tx, scope) => {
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
          ${fileId}::uuid, ${scope.schoolId}::uuid, ${scope.branchId ?? null}::uuid,
          'TRANSPORT'::"FileCategory", 'PRIVATE'::"FileVisibility",
          ${safeName}, ${input.mimeType}, ${bytes.byteLength}, ${sha256},
          ${storageKey}, 'ACTIVE'::"FileLifecycleStatus", CURRENT_TIMESTAMP
        )
      `;

      await recordAudit(tx, scope, {
        action: "TRANSPORT_PRIVATE_FILE_UPLOADED",
        entityType: "FileAsset",
        entityId: fileId,
        metadata: { bucket: input.bucket, mimeType: input.mimeType },
      });

      return { fileAssetId: fileId, originalFilename: safeName, mimeType: input.mimeType, bucket: input.bucket };
    },
    { requestedBranchId: input.branchId },
  );
}

export async function readPrivateTransportFile(fileAssetId: string) {
  z.string().uuid().parse(fileAssetId);
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const asset = await tx.fileAsset.findFirst({
      where: { id: fileAssetId, schoolId: scope.schoolId, lifecycleStatus: "ACTIVE" },
    });
    if (!asset) throw new OperationsServiceError("Transport document asset was not found.", 404, "FILE_NOT_FOUND");
    await assertOperationsBranchAccess(tx, scope, "transport.view", asset.branchId);
    const parts = asset.storageKey.split("/");
    // private/schools/<schoolId>/transport/<bucket>/<fileId>
    const bucket = parts[4] as TransportPrivateBucket;
    const diskPath = resolveTransportPrivateStoragePath(getStorageRoot(), scope.schoolId, bucket, asset.id);
    const buffer = await readFile(diskPath);
    return {
      id: asset.id,
      originalFilename: asset.originalFilename,
      mimeType: asset.mimeType,
      buffer,
    };
  });
}

export async function listActiveSchoolEventsForTransport() {
  return runOperationsTransaction("transport.view", async (tx, scope) => {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return tx.schoolEvent.findMany({
      where: { schoolId: scope.schoolId, archivedAt: null, startAt: { gte: weekAgo } },
      select: { id: true, title: true, category: true, startAt: true, endAt: true, venue: true, status: true },
      orderBy: { startAt: "asc" },
      take: 40,
    });
  });
}

export { classifyTelemetryFreshness };
