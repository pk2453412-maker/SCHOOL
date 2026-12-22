import "server-only";
import type { Prisma } from "@arclivo/database/client";
import { classifyDocumentExpiryBucket, classifyTelemetryFreshness } from "@arclivo/operations/transport";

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
    documentRecords,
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
      where: { schoolId, occurredAt: { gte: todayStart } },
      orderBy: { occurredAt: "desc" },
      take: 300,
    }),
    tx.schoolEvent.findMany({
      where: { schoolId, archivedAt: null, startAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } },
      select: { id: true, title: true, category: true, startAt: true, venue: true, status: true },
      orderBy: { startAt: "asc" },
      take: 15,
    }),
    tx.leaveApplication.count({
      where: { schoolId, status: "APPROVED", startDate: { lte: todayStart }, endDate: { gte: todayStart } },
    }),
    tx.employee.findMany({
      where: {
        schoolId,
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
    tx.transportVehicleDocument.findMany({ where: { schoolId } }),
    tx.transportRoute.findMany({ where: { schoolId, isActive: true, ...branchWhere }, select: { id: true, vehicleId: true, code: true, name: true } }),
    tx.transportRouteStop.findMany({ where: { schoolId }, orderBy: { stopOrder: "asc" } }),
  ]);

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

  const latestPings = await tx.vehicleLocationEvent.findMany({
    where: { schoolId, vehicleId: { in: vehicles.map((v) => v.id) } },
    orderBy: { recordedAt: "desc" },
    take: Math.max(vehicles.length * 2, 10),
  });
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
