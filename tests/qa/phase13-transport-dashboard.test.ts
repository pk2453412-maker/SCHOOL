import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  countAvailableTransportDrivers,
  loadExtendedTransportDashboardExtras,
  loadLatestVehicleLocationEvents,
  loadTransportAllocationMetrics,
} from "../../apps/web/src/server/operations/transport-dashboard-enricher";

const many = () => vi.fn().mockResolvedValue([]);

describe("Phase 13 transport dashboard branch scope", () => {
  it("selects the latest location per visible vehicle instead of truncating a shared event list", async () => {
    const newest = new Date("2026-12-24T08:10:00.000Z");
    const tx = {
      vehicleLocationEvent: {
        groupBy: vi.fn().mockResolvedValue([{ vehicleId: "vehicle-a", _max: { recordedAt: newest } }]),
        findMany: vi.fn().mockResolvedValue([{ vehicleId: "vehicle-a", recordedAt: newest }]),
      },
    };

    const events = await loadLatestVehicleLocationEvents(tx as never, "school-a", ["vehicle-a"]);

    expect(events).toHaveLength(1);
    expect(tx.vehicleLocationEvent.groupBy).toHaveBeenCalledWith({
      by: ["vehicleId"],
      where: { schoolId: "school-a", vehicleId: { in: ["vehicle-a"] } },
      _max: { recordedAt: true },
    });
    expect(tx.vehicleLocationEvent.findMany).toHaveBeenCalledWith({
      where: { schoolId: "school-a", OR: [{ vehicleId: "vehicle-a", recordedAt: newest }] },
      orderBy: [{ vehicleId: "asc" }, { receivedAt: "desc" }],
    });
  });

  it("counts only drivers who are neither on a trip nor on approved leave", () => {
    expect(
      countAvailableTransportDrivers(
        ["driver-on-trip", "driver-on-leave", "available-driver", "available-driver"],
        new Set(["driver-on-trip"]),
        new Set(["driver-on-leave"]),
      ),
    ).toBe(1);
  });

  it("uses database allocation totals and route groups instead of the dashboard preview limit", async () => {
    const tx = {
      studentTransportAllocation: {
        count: vi.fn().mockResolvedValue(375),
        groupBy: vi.fn().mockResolvedValue([
          { routeId: "route-a", _count: { _all: 120 } },
          { routeId: "route-b", _count: { _all: 255 } },
        ]),
      },
    };
    const branchWhere = { branchId: { in: ["branch-a", "branch-b"] } };

    const result = await loadTransportAllocationMetrics(tx as never, "school-a", branchWhere);

    expect(result.activeAllocationCount).toBe(375);
    expect(result.routeAllocationCounts.get("route-a")).toBe(120);
    expect(result.routeAllocationCounts.get("route-b")).toBe(255);
    expect(tx.studentTransportAllocation.count).toHaveBeenCalledWith({
      where: { schoolId: "school-a", ...branchWhere, status: "ACTIVE" },
    });
    expect(tx.studentTransportAllocation.groupBy).toHaveBeenCalledWith({
      by: ["routeId"],
      where: { schoolId: "school-a", ...branchWhere, status: "ACTIVE" },
      _count: { _all: true },
    });
  });

  it("scopes trip events, employee records, leave, and vehicle documents to the selected branch", async () => {
    const vehicleLocationEvent = {
      groupBy: vi.fn().mockResolvedValue([]),
      findMany: many(),
    };
    const tx = {
      transportVehicle: { findMany: vi.fn().mockResolvedValue([{ id: "vehicle-a", status: "AVAILABLE" }]) },
      transportTrip: { findMany: many() },
      transportStop: { findMany: many() },
      transportFuelLog: { findMany: many() },
      transportMaintenanceRecord: { findMany: many() },
      transportExpenseEntry: { findMany: many() },
      transportEmergencyAlert: { findMany: many() },
      transportIncidentReport: { findMany: many() },
      transportComplaintRecord: { findMany: many() },
      transportRequestRecord: { findMany: many() },
      transportEmployeeVerification: { findMany: many() },
      transportTripEvent: { findMany: many() },
      schoolEvent: { findMany: many() },
      leaveApplication: { count: vi.fn().mockResolvedValue(0) },
      employee: { findMany: many() },
      transportVehicleDocument: { findMany: many() },
      transportRoute: { findMany: many() },
      transportRouteStop: { findMany: many() },
      vehicleLocationEvent,
    };
    const branchWhere = { OR: [{ branchId: { in: ["branch-a"] } }] };

    await loadExtendedTransportDashboardExtras(tx as never, "school-a", branchWhere, {
      totalVehicles: 1,
      availableVehicles: 1,
      underMaintenance: 0,
      activeRoutes: 0,
      runningTrips: 0,
      delayedTrips: 0,
      assignedStudents: 0,
      studentsOnboard: 0,
      availableDrivers: 0,
      expiringDocs: 0,
      openComplaints: 0,
    });

    expect(tx.transportTripEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ schoolId: "school-a", ...branchWhere }) }),
    );
    expect(tx.transportEmployeeVerification.findMany).toHaveBeenCalledWith({
      where: { schoolId: "school-a", ...branchWhere },
    });
    expect(tx.leaveApplication.count).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ schoolId: "school-a", ...branchWhere }) }),
    );
    expect(tx.employee.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ AND: [{ OR: [{ currentBranchId: { in: ["branch-a"] } }] }] }),
      }),
    );
    expect(tx.transportVehicleDocument.findMany).toHaveBeenCalledWith({
      where: { schoolId: "school-a", vehicleId: { in: ["vehicle-a"] } },
    });
    expect(tx.schoolEvent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ schoolId: "school-a", ...branchWhere }),
      }),
    );
  });
});
