import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { buildQueryPath, createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import {
  buildHostelReportCsv,
  computeStudentPresenceState,
  hostelOccupancy,
  type HostelIntegrations,
  type HostelWorkspaceData,
} from "@arclivo/operations/hostel";
import { mobileApi } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";

export const HOSTEL_WORKSPACE_ENDPOINT = MOBILE_ENDPOINTS.hostelWorkspace;
export const HOSTEL_INTEGRATIONS_ENDPOINT = MOBILE_ENDPOINTS.hostelIntegrations;

export interface EligibleStudentItem {
  id: string;
  firstName: string;
  lastName: string;
  preferredDisplayName: string;
  admissionNumber: string;
  gender?: string | null;
  enrollment?: {
    className?: string | null;
    sectionName?: string | null;
    academicSessionId?: string | null;
  } | null;
}

export interface HostelCapabilities {
  canViewHostel: boolean;
  canManageRooms: boolean;
  canAllocate: boolean;
  canTransfer: boolean;
  canMarkAttendance: boolean;
  canApproveLeave: boolean;
  canIssueOutpass: boolean;
  canManageVisitors: boolean;
  canManageMess: boolean;
  canViewFees: boolean;
  canInspectMaintenance: boolean;
  canManageInventory: boolean;
  canManageComplaints: boolean;
  canManageDiscipline: boolean;
  canManageSensitive: boolean;
  canManageEmergency: boolean;
  canManageStaff: boolean;
  canManageNotices: boolean;
  canViewReports: boolean;
  canExportReports: boolean;
}

export function createHostelCapabilities(permissions: string[] | undefined): HostelCapabilities {
  const perms = new Set(permissions ?? []);
  return {
    canViewHostel: perms.has("hostel.view"),
    canManageRooms: perms.has("hostel.manage_rooms"),
    canAllocate: perms.has("hostel.assign_beds") || perms.has("hostel.allocate"),
    canTransfer: perms.has("hostel.assign_beds") || perms.has("hostel.transfer"),
    canMarkAttendance: perms.has("hostel.mark_attendance"),
    canApproveLeave: perms.has("hostel.manage_residents") || perms.has("hostel.approve_leave"),
    canIssueOutpass: perms.has("hostel.manage_residents") || perms.has("hostel.issue_outpass"),
    canManageVisitors: perms.has("hostel.manage_residents") || perms.has("hostel.manage_visitors"),
    canManageMess: perms.has("hostel.manage_mess"),
    canViewFees: perms.has("hostel.view_fees"),
    canInspectMaintenance:
      perms.has("hostel.manage_operations") || perms.has("hostel.inspect_and_maintain"),
    canManageInventory: perms.has("hostel.manage_inventory"),
    canManageComplaints: perms.has("hostel.manage_complaints"),
    canManageDiscipline:
      perms.has("hostel.manage_sensitive") || perms.has("hostel.manage_discipline"),
    canManageSensitive: perms.has("hostel.manage_sensitive"),
    canManageEmergency: perms.has("hostel.manage_residents") || perms.has("hostel.manage_emergency"),
    canManageStaff: perms.has("hostel.manage_operations") || perms.has("hostel.manage_staff"),
    canManageNotices: perms.has("hostel.communicate") || perms.has("hostel.manage_notices"),
    canViewReports: perms.has("hostel.view_reports") || perms.has("hostel.export"),
    canExportReports: perms.has("hostel.export"),
  };
}

export function invalidateHostelQueries(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: ["hostel-ws"] });
  void qc.invalidateQueries({ queryKey: ["hostel-integrations"] });
  void qc.invalidateQueries({ queryKey: ["hostel-eligible-students"] });
}

export function useHostelWorkspace(filters?: {
  hostelId?: string;
  date?: string;
  session?: string;
  section?: string;
  kind?: string;
  search?: string;
  limit?: number;
  cursor?: string;
}) {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const schoolId = bootstrap?.school.id ?? "none";
  const branchId = bootstrap?.branch.currentBranch?.id ?? "all";
  const userId = bootstrap?.user.id ?? "anon";
  const date = filters?.date ?? new Date().toISOString().slice(0, 10);
  const session = filters?.session ?? "MORNING";
  const limit = filters?.limit ?? 80;

  return useQuery({
    queryKey: [
      "hostel-ws",
      schoolId,
      userId,
      branchId,
      epoch,
      filters?.hostelId ?? "",
      date,
      session,
      filters?.section ?? "",
      filters?.kind ?? "",
      filters?.search ?? "",
      limit,
      filters?.cursor ?? "",
    ],
    enabled: Boolean(bootstrap?.school.id),
    queryFn: ({ signal }) =>
      mobileApi.get<HostelWorkspaceData>(
        buildQueryPath(HOSTEL_WORKSPACE_ENDPOINT, {
          hostelId: filters?.hostelId || undefined,
          date,
          session,
          section: filters?.section || undefined,
          kind: filters?.kind || undefined,
          search: filters?.search || undefined,
          limit,
          cursor: filters?.cursor || undefined,
        }),
        { signal },
      ),
  });
}

export function useHostelIntegrations(hostelId?: string, enabled = true) {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const branchId = bootstrap?.branch.currentBranch?.id ?? "all";
  return useQuery({
    queryKey: ["hostel-integrations", bootstrap?.school.id, branchId, epoch, hostelId ?? ""],
    enabled: Boolean(bootstrap?.school.id && hostelId && enabled),
    queryFn: ({ signal }) =>
      mobileApi.get<HostelIntegrations>(
        buildQueryPath(HOSTEL_INTEGRATIONS_ENDPOINT, { hostelId }),
        { signal },
      ),
  });
}

export function useEligibleHostelStudents(search = "", enabled = true) {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  return useQuery({
    queryKey: ["hostel-eligible-students", bootstrap?.school.id, epoch, search],
    enabled: Boolean(bootstrap?.school.id && enabled),
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ students: EligibleStudentItem[] }>(
          buildQueryPath(MOBILE_ENDPOINTS.transportEligibleStudents, {
            module: "HOSTEL",
            search: search.trim() || undefined,
          }),
          { signal },
        )
        .then((res) => res.students ?? []),
  });
}

export function useHostelMutation<TResponse = unknown>(
  path: string,
  method: "POST" | "PATCH" = "POST",
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) => {
      const withKey = payload.idempotencyKey
        ? payload
        : { ...payload, idempotencyKey: createIdempotencyKey("hostel") };
      return method === "PATCH"
        ? mobileApi.patch<TResponse>(path, withKey)
        : mobileApi.post<TResponse>(path, withKey);
    },
    onSuccess: () => invalidateHostelQueries(qc),
  });
}

export function useHostelEndpointMutation<TResponse = unknown>() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: {
      path: string;
      method?: "POST" | "PATCH";
      payload?: Record<string, unknown>;
      skipIdempotencyKey?: boolean;
    }) => {
      const body = req.payload ?? {};
      const finalBody = req.skipIdempotencyKey || body.idempotencyKey
        ? body
        : { ...body, idempotencyKey: createIdempotencyKey("hostel") };
      return req.method === "PATCH"
        ? mobileApi.patch<TResponse>(req.path, finalBody)
        : mobileApi.post<TResponse>(req.path, finalBody);
    },
    onSuccess: () => invalidateHostelQueries(qc),
  });
}

export function useHostelDerived(data: HostelWorkspaceData | undefined, selectedHostelId?: string) {
  return useMemo(() => {
    const activeHostelId = selectedHostelId || data?.hostels[0]?.id || "";
    const activeHostel = data?.hostels.find((h) => h.id === activeHostelId) ?? data?.hostels[0];
    const buildings = (data?.buildings ?? []).filter(
      (b) => !activeHostelId || b.hostelId === activeHostelId,
    );
    const floors = (data?.floors ?? []).filter((f) =>
      buildings.some((b) => b.id === f.buildingId),
    );
    const rooms = (data?.rooms ?? []).filter(
      (r) => !activeHostelId || r.hostelId === activeHostelId,
    );
    const beds = (data?.beds ?? []).filter((b) => rooms.some((r) => r.id === b.roomId));
    const allocations = (data?.allocations ?? []).filter(
      (a) => !activeHostelId || a.hostelId === activeHostelId,
    );
    const occupancy = hostelOccupancy(beds);
    const studentDetailMap = new Map(
      (data?.studentDetails ?? []).map((sd) => [sd.studentId, sd]),
    );
    const observationMap = new Map(
      (data?.observations ?? []).map((o) => [o.allocationId, o]),
    );

    const residents = allocations.map((alloc) => {
      const room = rooms.find((r) => r.id === alloc.roomId);
      const building = buildings.find((b) => b.id === room?.buildingId);
      const floor = floors.find((f) => f.id === room?.floorId);
      const bed = beds.find((b) => b.id === alloc.bedId);
      const detail = studentDetailMap.get(alloc.studentId);
      const obs = observationMap.get(alloc.id);
      const now = new Date();
      const hasApprovedLeave = (data?.leaves ?? []).some(
        (l) =>
          l.allocationId === alloc.id &&
          l.status === "APPROVED" &&
          new Date(l.departureAt) <= now &&
          new Date(l.returnBy) >= now,
      );
      const leaveIdsForStudent = new Set(
        (data?.leaves ?? [])
          .filter((l) => l.studentId === alloc.studentId)
          .map((l) => l.id),
      );
      const activePass = (data?.passes ?? []).find(
        (p) => leaveIdsForStudent.has(p.leaveRequestId) && p.status === "RELEASED",
      );
      const hasOverdueReturn = Boolean(
        activePass && new Date(activePass.validUntil) < now,
      );
      const presence = computeStudentPresenceState({
        observationStatus: obs?.status,
        hasActiveLeave: hasApprovedLeave,
        hasActiveOutpass: Boolean(activePass),
        hasOverdueReturn,
      });

      const fullName =
        detail?.displayName ||
        (alloc.student
          ? `${alloc.student.firstName} ${alloc.student.lastName}`.trim()
          : alloc.studentId);

      return {
        allocation: alloc,
        fullName,
        admissionNumber: detail?.admissionNumber ?? alloc.student?.admissionNumber ?? "-",
        className: detail?.className ?? null,
        sectionName: detail?.sectionName ?? null,
        photoAssetId: detail?.photoAssetId ?? null,
        guardians: detail?.guardians ?? [],
        room,
        building,
        floor,
        bed,
        observation: obs,
        presence,
        activePass,
      };
    });

    return {
      activeHostelId,
      activeHostel,
      buildings,
      floors,
      rooms,
      beds,
      allocations,
      occupancy,
      residents,
      capabilities: createHostelCapabilities(data?.permissions),
    };
  }, [data, selectedHostelId]);
}

export function generateOccupancyCsvReport(data: HostelWorkspaceData): string {
  const headers = ["Hostel", "Building", "Floor", "Room", "Capacity", "Beds", "Occupied", "Status"];
  const rows = data.rooms.map((r) => {
    const h = data.hostels.find((x) => x.id === r.hostelId);
    const b = data.buildings.find((x) => x.id === r.buildingId);
    const f = data.floors.find((x) => x.id === r.floorId);
    const rBeds = data.beds.filter((bed) => bed.roomId === r.id);
    const occ = rBeds.filter((bed) => bed.status === "OCCUPIED").length;
    return [
      h?.name ?? "",
      b?.name ?? "",
      f?.name ?? "",
      r.roomNumber,
      r.approvedOccupancy,
      rBeds.length,
      occ,
      r.status,
    ];
  });
  return buildHostelReportCsv({ headers, rows });
}

export { buildHostelReportCsv };
