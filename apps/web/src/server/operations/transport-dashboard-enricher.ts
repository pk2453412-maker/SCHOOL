import "server-only";
import type { Prisma } from "@arclivo/database/client";
import { classifyDocumentExpiryBucket, classifyTelemetryFreshness } from "@arclivo/operations/transport";

function employeeBranchWhere(branchWhere: Record<string, unknown>): Record<string, unknown> {
  if (branchWhere.branchId !== undefined) return { currentBranchId: branchWhere.branchId };
  const or = branchWhere.OR;
  if (!Array.isArray(or)) return {};
  return { OR: or.map((condition) => ({ currentBranchId: (condition as { branchId?: unknown }).branchId })) };
}

export async function loadLatestVehicleLocationEvents(
  tx: Prisma.TransactionClient,
  schoolId: string,
  vehicleIds: string[],
) {
  if (vehicleIds.length === 0) return [];
  const newestTimestamps = await tx.vehicleLocationEvent.groupBy({
    by: ["vehicleId"],
    where: { schoolId, vehicleId: { in: vehicleIds } },
    _max: { recordedAt: true },
  });
  const newestRows = newestTimestamps
    .filter((row) => row._max.recordedAt !== null)
    .map((row) => ({ vehicleId: row.vehicleId, recordedAt: row._max.recordedAt! }));
  if (newestRows.length === 0) return [];
  return tx.vehicleLocationEvent.findMany({
    where: { schoolId, OR: newestRows },
    orderBy: [{ vehicleId: "asc" }, { receivedAt: "desc" }],
  });
}

export async function loadTransportAllocationMetrics(
  tx: Prisma.TransactionClient,
  schoolId: string,
  branchWhere: Record<string, unknown>,
) {
  const where = { schoolId, ...branchWhere, status: "ACTIVE" as const };
  const [activeAllocationCount, routeCounts] = await Promise.all([
    tx.studentTransportAllocation.count({ where }),
    tx.studentTransportAllocation.groupBy({
      by: ["routeId"],
      where,
      _count: { _all: true },
    }),
  ]);
  return {
    activeAllocationCount,
    routeAllocationCounts: new Map(routeCounts.map((row) => [row.routeId, row._count._all])),
  };
}

export function countAvailableTransportDrivers(
  driverEmployeeIds: Iterable<string>,
  busyDriverIds: ReadonlySet<string>,
  onLeaveEmployeeIds: ReadonlySet<string>,
): number {
  let available = 0;
  for (const id of new Set(driverEmployeeIds)) {
    if (!busyDriverIds.has(id) && !onLeaveEmployeeIds.has(id)) available += 1;
  }
  return available;
}

export async function loadExtendedTransportDashboardExtras(
  tx: Prisma.TransactionClient,
  schoolId: string,
  branchWhere: Record<string, unknown>,
  baseMetrics: {
    totalVehicles: number;
    availableVehicles: number;
    underMaintenance: number;
    activeRoutes: number;
    runningTrips: number;
    delayedTrips: number;
    assignedStudents: number;
    studentsOnboard: number;
    availableDrivers: number;
    expiringDocs: number;
    openComplaints: number;
  },
) {
  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const employeeBranchScope = employeeBranchWhere(branchWhere);

  const [
    vehicles,
    tripsToday,
    stops,
    fuelLogs,
    maintenanceRecords,
    expenseEntries,
    emergencies,
    incidents,
    complaints,
    requests,
    staffVerifications,
    eventsToday,
    schoolEvents,
    activeLeavesCount,
    driverEmployees,
    activeRoutesAll,
    allRouteStops,
  ] = await Promise.all([
    tx.transportVehicle.findMany({ where: { schoolId, ...branchWhere }, orderBy: { vehicleNo: "asc" } }),
    tx.transportTrip.findMany({
      where: { schoolId, ...branchWhere, tripDate: todayStart },
      orderBy: { scheduledDepartAt: "asc" },
    }),
    tx.transportStop.findMany({ where: { schoolId, ...branchWhere }, orderBy: { name: "asc" } }),
    tx.transportFuelLog.findMany({ where: { schoolId, ...branchWhere }, orderBy: { fuelDate: "desc" }, take: 30 }),
    tx.transportMaintenanceRecord.findMany({
      where: { schoolId, ...branchWhere },
      orderBy: [{ maintenanceDate: "desc" }],
      take: 40,
    }),
    tx.transportExpenseEntry.findMany({ where: { schoolId, ...branchWhere }, orderBy: { expenseDate: "desc" }, take: 40 }),
    tx.transportEmergencyAlert.findMany({ where: { schoolId, ...branchWhere }, orderBy: { createdAt: "desc" }, take: 30 }),
    tx.transportIncidentReport.findMany({ where: { schoolId, ...branchWhere }, orderBy: { occurredAt: "desc" }, take: 30 }),
    tx.transportComplaintRecord.findMany({ where: { schoolId, ...branchWhere }, orderBy: { createdAt: "desc" }, take: 40 }),
    tx.transportRequestRecord.findMany({ where: { schoolId, ...branchWhere }, orderBy: { createdAt: "desc" }, take: 40 }),
    tx.transportEmployeeVerification.findMany({ where: { schoolId, ...branchWhere } }),
    tx.transportTripEvent.findMany({
      where: { schoolId, ...branchWhere, occurredAt: { gte: todayStart } },
      orderBy: { occurredAt: "desc" },
      take: 300,
    }),
    tx.schoolEvent.findMany({
      where: {
        schoolId,
        ...branchWhere,
        archivedAt: null,
        startAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
      },
      select: { id: true, title: true, category: true, startAt: true, venue: true, status: true },
      orderBy: { startAt: "asc" },
      take: 15,
    }),
    tx.leaveApplication.count({
      where: { schoolId, ...branchWhere, status: "APPROVED", startDate: { lte: todayStart }, endDate: { gte: todayStart } },
    }),
    tx.employee.findMany({
      where: {
        schoolId,
        ...(Object.keys(employeeBranchScope).length ? { AND: [employeeBranchScope] } : {}),
        status: "ACTIVE",
        OR: [
          { categoryKey: { in: ["TRANSPORT", "DRIVER", "CONDUCTOR"] } },
          { currentDesignation: { name: { contains: "Driver", mode: "insensitive" } } },
          { currentDesignation: { name: { contains: "Conductor", mode: "insensitive" } } },
        ],
      },
      select: { id: true, displayName: true, employeeCode: true, personalPhone: true, categoryKey: true, currentDesignation: { select: { name: true } } },
      take: 100,
    }),
    tx.transportRoute.findMany({ where: { schoolId, isActive: true, ...branchWhere }, select: { id: true, vehicleId: true, code: true, name: true } }),
    tx.transportRouteStop.findMany({ where: { schoolId }, orderBy: { stopOrder: "asc" } }),
  ]);

  const documentRecords = vehicles.length
    ? await tx.transportVehicleDocument.findMany({
        where: { schoolId, vehicleId: { in: vehicles.map((vehicle) => vehicle.id) } },
      })
    : [];

  const activeVehiclesCount = vehicles.filter((v) =>
    ["AVAILABLE", "ASSIGNED", "ON_TRIP"].includes(v.status),
  ).length;
  const unavailableVehiclesCount = vehicles.filter((v) =>
    ["BREAKDOWN", "TEMPORARILY_UNAVAILABLE", "OUT_OF_SERVICE", "RETIRED"].includes(v.status),
  ).length;
  const totalConductors = driverEmployees.filter(
    (e) =>
      e.categoryKey === "CONDUCTOR" ||
      (e.currentDesignation?.name ?? "").toLowerCase().includes("conductor") ||
      (e.currentDesignation?.name ?? "").toLowerCase().includes("attendant"),
  ).length;
  const totalDrivers = Math.max(driverEmployees.length - totalConductors, baseMetrics.availableDrivers);

  const scheduledTripsCount = tripsToday.filter((t) =>
    ["DRAFT", "SCHEDULED", "AWAITING_READINESS", "READY"].includes(t.status),
  ).length;
  const completedTripsCount = tripsToday.filter((t) => t.status === "COMPLETED").length;

  const pickedUpCount = eventsToday.filter((e) => e.eventType === "BOARDED" || e.eventType === "ARRIVED_AT_SCHOOL").length;
  const droppedCount = eventsToday.filter((e) => e.eventType === "HANDED_OVER" || e.eventType === "DROPPED").length;
  const awaitingHandoverCount = eventsToday.filter(
    (e) => e.eventType === "AWAITING_HANDOVER" || e.eventType === "GUARDIAN_UNAVAILABLE",
  ).length;

  const pendingRequestsCount = requests.filter((r) =>
    ["SUBMITTED", "UNDER_REVIEW", "FORWARDED"].includes(r.status),
  ).length;

  const latestPings = await loadLatestVehicleLocationEvents(tx, schoolId, vehicles.map((vehicle) => vehicle.id));
  const latestPingByVehicle = new Map<string, (typeof latestPings)[number]>();
  for (const ping of latestPings) {
    if (!latestPingByVehicle.has(ping.vehicleId)) latestPingByVehicle.set(ping.vehicleId, ping);
  }

  let gpsOfflineVehicles = 0;
  for (const v of vehicles) {
    const ping = latestPingByVehicle.get(v.id);
    const activeTrip = tripsToday.find((t) => t.vehicleId === v.id && ["IN_PROGRESS", "DELAYED"].includes(t.status));
    const freshness = classifyTelemetryFreshness(ping?.recordedAt, ping?.expiresAt, activeTrip?.status ?? null, now);
    if (freshness.state === "GPS_OFFLINE" || (activeTrip && freshness.state === "LOCATION_UNAVAILABLE")) {
      gpsOfflineVehicles += 1;
    }
  }

  const overdueMaintenance = maintenanceRecords.filter(
    (m) => m.nextServiceDate && m.nextServiceDate < todayStart && m.status !== "CLEARED" && m.status !== "CANCELLED",
  ).length;
  const driverDocsExpiring = staffVerifications.filter((ver) => {
    const b = classifyDocumentExpiryBucket(ver.licenceExpiresAt, now).bucket;
    return b === "EXPIRED" || b === "REMINDER_1D" || b === "REMINDER_7D" || b === "REMINDER_15D" || b === "REMINDER_30D";
  }).length;
  const breakdownVehicles = vehicles.filter((v) => v.status === "BREAKDOWN").length;
  const openEmergencyCount = emergencies.filter((e) => e.status !== "RESOLVED").length;
  const openComplaintsTotal = baseMetrics.openComplaints + complaints.filter((c) => ["OPEN", "IN_REVIEW", "ESCALATED"].includes(c.status)).length;
  const expiredVehicleDocs = documentRecords.filter(
    (d) => classifyDocumentExpiryBucket(d.expiresAt, now, d.reminderDays).bucket === "EXPIRED",
  ).length;

  const activeRoutesSummary = activeRoutesAll.map((r) => ({
    ...r,
    stopCount: allRouteStops.filter((rs) => rs.routeId === r.id).length,
  }));

  return {
    activeRoutesSummary,
    kpiOverview: {
      totalVehicles: baseMetrics.totalVehicles,
      activeVehicles: activeVehiclesCount,
      availableVehicles: baseMetrics.availableVehicles,
      vehiclesUnderMaintenance: baseMetrics.underMaintenance,
      unavailableVehicles: unavailableVehiclesCount,
      totalDrivers,
      availableDrivers: baseMetrics.availableDrivers,
      driversOnLeave: activeLeavesCount,
      totalConductors,
      activeRoutes: baseMetrics.activeRoutes,
      totalTransportStudents: baseMetrics.assignedStudents,
      scheduledTrips: scheduledTripsCount,
      runningTrips: baseMetrics.runningTrips,
      completedTrips: completedTripsCount,
      delayedTrips: baseMetrics.delayedTrips,
      studentsPickedUp: pickedUpCount,
      studentsDropped: droppedCount,
      pendingAttendanceRecords: Math.max(0, baseMetrics.assignedStudents - pickedUpCount),
      gpsOfflineVehicles,
      pendingTransportRequests: pendingRequestsCount,
    },
    alertCategories: {
      delayedBus: baseMetrics.delayedTrips,
      gpsUnavailable: gpsOfflineVehicles,
      vehicleBreakdown: breakdownVehicles,
      driverUnavailable: activeLeavesCount,
      vehicleDocExpiry: baseMetrics.expiringDocs + expiredVehicleDocs,
      driverDocExpiry: driverDocsExpiring,
      maintenanceOverdue: overdueMaintenance,
      capacityConflict: 0,
      incompleteHandover: awaitingHandoverCount,
      unresolvedComplaint: openComplaintsTotal,
      emergencyNotification: openEmergencyCount,
    },
    extendedCollections: {
      stops,
      fuelLogs: fuelLogs.map((l) => ({
        ...l,
        quantityLitres: Number(l.quantityLitres),
        pricePerUnit: Number(l.pricePerUnit),
        totalAmountMinor: Number(l.totalAmountMinor),
        fuelEfficiencyKmPerLitre: l.fuelEfficiencyKmPerLitre != null ? Number(l.fuelEfficiencyKmPerLitre) : null,
        costPerKmMinor: l.costPerKmMinor != null ? Number(l.costPerKmMinor) : null,
      })),
      maintenanceRecords: maintenanceRecords.map((m) => ({
        ...m,
        expectedCostMinor: m.expectedCostMinor != null ? Number(m.expectedCostMinor) : null,
        actualCostMinor: m.actualCostMinor != null ? Number(m.actualCostMinor) : null,
      })),
      expenseEntries: expenseEntries.map((e) => ({ ...e, amountMinor: Number(e.amountMinor) })),
      emergencies,
      incidents,
      complaints,
      requests: requests.map((r) => ({ ...r, feeImpactMinor: r.feeImpactMinor != null ? Number(r.feeImpactMinor) : null })),
      staffVerifications,
      schoolEvents,
    },
  };
}
