import "server-only";
import { runOperationsTransaction } from "./operations-auth";

export type OperationsOverviewCard = { key: string; label: string; href: string; permission: string; status: "AVAILABLE" | "UNAVAILABLE"; value?: number; subtitle?: string };

export async function getOperationsOverview(): Promise<OperationsOverviewCard[]> {
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
  const cards = await Promise.all([
    runOperationsTransaction("library.view", async (tx, scope) => {
      const where = { schoolId: scope.schoolId, status: "ACTIVE" as const, ...(scope.branchId ? { library: { branchId: scope.branchId } } : {}) };
      const [active, overdue, copies] = await Promise.all([tx.libraryLoan.count({ where }), tx.libraryLoan.count({ where: { ...where, dueAt: { lt: today } } }), tx.libraryBookCopy.count({ where: { schoolId: scope.schoolId, ...(scope.branchId ? { library: { branchId: scope.branchId } } : {}) } })]);
      return { key: "library", label: "Library", href: "/portal/library", permission: "library.view", status: "AVAILABLE" as const, value: copies, subtitle: `${active} active loans · ${overdue} overdue` };
    }).catch(() => ({ key: "library", label: "Library", href: "/portal/library", permission: "library.view", status: "UNAVAILABLE" as const })),
    runOperationsTransaction("transport.view", async (tx, scope) => {
      const where = { schoolId: scope.schoolId, status: "ACTIVE" as const, effectiveFrom: { lte: today }, OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: today } }], ...(scope.branchId ? { branchId: scope.branchId } : {}) };
      const branch = scope.branchId ? { branchId: scope.branchId } : {};
      const [routes, allocations, capacity, availableVehicles, expiring] = await Promise.all([
        tx.transportRoute.count({ where: { schoolId: scope.schoolId, isActive: true, ...branch } }),
        tx.studentTransportAllocation.count({ where }),
        tx.transportVehicle.aggregate({ where: { schoolId: scope.schoolId, status: { notIn: ["OUT_OF_SERVICE", "RETIRED"] }, ...branch }, _sum: { passengerCapacity: true } }),
        tx.transportVehicle.count({ where: { schoolId: scope.schoolId, status: "AVAILABLE", ...branch } }),
        tx.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*)::bigint AS "count" FROM "transport_vehicle_documents" d JOIN "transport_vehicles" v ON v."id" = d."vehicle_id" AND v."school_id" = d."school_id" WHERE d."school_id" = ${scope.schoolId}::uuid AND d."expires_at" >= CURRENT_DATE AND d."expires_at" < CURRENT_DATE + INTERVAL '31 days' AND (${scope.branchId}::uuid IS NULL OR v."branch_id" = ${scope.branchId}::uuid)`,
      ]);
      const usableSeats = capacity._sum.passengerCapacity ?? 0;
      const utilization = usableSeats > 0 ? Math.min(100, Math.round(allocations / usableSeats * 100)) : 0;
      return { key: "transport", label: "Transport", href: "/portal/transport", permission: "transport.view", status: "AVAILABLE" as const, value: allocations, subtitle: `${routes} active routes · ${availableVehicles} vehicles available · ${utilization}% seat capacity used · ${Number(expiring[0]?.count ?? 0n)} documents expiring within 30 days` };
    }).catch(() => ({ key: "transport", label: "Transport", href: "/portal/transport", permission: "transport.view", status: "UNAVAILABLE" as const })),
    runOperationsTransaction("hostel.view", async (tx, scope) => {
      const branch = scope.branchId ? { branchId: scope.branchId } : {};
      const [beds, residents, availableBeds] = await Promise.all([
        tx.hostelBed.count({ where: { schoolId: scope.schoolId, status: { notIn: ["UNDER_MAINTENANCE", "OUT_OF_SERVICE"] }, ...branch } }),
        tx.hostelAllocation.count({ where: { schoolId: scope.schoolId, status: "ACTIVE", effectiveFrom: { lte: today }, OR: [{ effectiveUntil: null }, { effectiveUntil: { gte: today } }], ...branch } }),
        tx.hostelBed.count({ where: { schoolId: scope.schoolId, status: "AVAILABLE", ...branch } }),
      ]);
      const percent = beds > 0 ? Math.round(residents / beds * 100) : 0;
      return { key: "hostel", label: "Hostel", href: "/portal/hostel", permission: "hostel.view", status: "AVAILABLE" as const, value: percent, subtitle: `${residents} residents / ${beds} usable beds · ${availableBeds} available beds` };
    }).catch(() => ({ key: "hostel", label: "Hostel", href: "/portal/hostel", permission: "hostel.view", status: "UNAVAILABLE" as const })),
    runOperationsTransaction("inventory.view", async (tx, scope) => {
      const rows = await tx.$queryRaw<Array<{ count: bigint }>>`
        WITH on_hand AS (SELECT "school_id", "item_id", "warehouse_id", SUM("quantity_milli")::bigint AS q FROM "inventory_balances" WHERE "school_id" = ${scope.schoolId}::uuid GROUP BY 1,2,3),
        reserved AS (SELECT "school_id", "item_id", "warehouse_id", SUM("quantity_milli")::bigint AS q FROM "inventory_reservations" WHERE "school_id" = ${scope.schoolId}::uuid AND "status" = 'ACTIVE' AND ("expires_at" IS NULL OR "expires_at" > CURRENT_TIMESTAMP) GROUP BY 1,2,3)
        SELECT COUNT(*)::bigint AS "count" FROM "inventory_reorder_rules" r
        LEFT JOIN on_hand b USING ("school_id", "item_id", "warehouse_id") LEFT JOIN reserved x USING ("school_id", "item_id", "warehouse_id")
        WHERE r."school_id" = ${scope.schoolId}::uuid AND r."is_active" = true AND (${scope.branchId}::uuid IS NULL OR r."branch_id" = ${scope.branchId}::uuid) AND (COALESCE(b.q,0)-COALESCE(x.q,0)) <= r."reorder_point_milli"
      `;
      return { key: "inventory", label: "Inventory", href: "/portal/inventory", permission: "inventory.view", status: "AVAILABLE" as const, value: Number(rows[0]?.count ?? 0n), subtitle: "Low-stock items at configured reorder points" };
    }).catch(() => ({ key: "inventory", label: "Inventory", href: "/portal/inventory", permission: "inventory.view", status: "UNAVAILABLE" as const })),
    runOperationsTransaction("procurement.view", async (tx, scope) => ({ key: "procurement", label: "Procurement", href: "/portal/procurement", permission: "procurement.view", status: "AVAILABLE" as const, value: await tx.purchaseRequisition.count({ where: { schoolId: scope.schoolId, status: "SUBMITTED", ...(scope.branchId ? { branchId: scope.branchId } : {}) } }), subtitle: "Requisitions awaiting approval" })).catch(() => ({ key: "procurement", label: "Procurement", href: "/portal/procurement", permission: "procurement.view", status: "UNAVAILABLE" as const })),
    runOperationsTransaction("assets.view", async (tx, scope) => ({ key: "assets", label: "Assets and maintenance", href: "/portal/assets", permission: "assets.view", status: "AVAILABLE" as const, value: await tx.assetWorkOrder.count({ where: { schoolId: scope.schoolId, status: { in: ["OPEN", "SCHEDULED", "IN_PROGRESS"] }, ...(scope.branchId ? { branchId: scope.branchId } : {}) } }), subtitle: "Open maintenance work orders" })).catch(() => ({ key: "assets", label: "Assets and maintenance", href: "/portal/assets", permission: "assets.view", status: "UNAVAILABLE" as const })),
    runOperationsTransaction("visitors.view", async (tx, scope) => {
      const branch = scope.branchId ? { branchId: scope.branchId } : {};
      const [visitors, pickups] = await Promise.all([
        tx.frontOfficeVisitor.count({ where: { schoolId: scope.schoolId, status: "CHECKED_IN", ...branch } }),
        tx.studentPickupRelease.count({ where: { schoolId: scope.schoolId, status: "REQUESTED", ...branch } }),
      ]);
      return { key: "front_office", label: "Front office", href: "/portal/front-office", permission: "visitors.view", status: "AVAILABLE" as const, value: visitors + pickups, subtitle: `${visitors} visitors on site · ${pickups} pickup requests` };
    }).catch(() => ({ key: "front_office", label: "Front office", href: "/portal/front-office", permission: "visitors.view", status: "UNAVAILABLE" as const })),
  ]);
  return cards;
}
