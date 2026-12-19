import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BedDouble, Home, UserCheck } from "lucide-react-native";
import { buildQueryPath, createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  SearchInput,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import { useAppLocale } from "@/localization/i18n";

interface HostelRow { id: string; name: string; code?: string; approvedCapacity?: number; status?: string; }
interface BedRow { id: string; code: string; status: string; }
interface RoomRow { id: string; roomNumber: string; hostelId: string; buildingName?: string; approvedOccupancy: number; status: string; beds?: BedRow[]; }
interface AllocationRow { id: string; studentId: string; hostelId: string; roomId?: string; bedId: string; status: string; effectiveFrom: string; effectiveUntil?: string | null; }
interface LeaveRequestRow { id: string; studentId: string; status: string; reason: string; destination?: string; departureAt: string; returnBy: string; }
interface GatePassRow { id: string; studentId: string; status: string; purpose: string; expectedReturnAt: string; pickupPersonName?: string; }
interface StudentRow { id: string; displayName: string; admissionNumber: string; }

type HostelTab = "OVERVIEW" | "ROOMS" | "RESIDENTS" | "ALLOCATE" | "ATTENDANCE" | "LEAVE" | "GATE";

export function HostelDesk() {
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const queryClient = useQueryClient();
  const permissions = new Set(bootstrap?.capabilities.permissions ?? []);
  const canAssign = permissions.has("hostel.assign_beds");
  const canMarkAttendance = permissions.has("hostel.mark_attendance");
  const canManageResidents = permissions.has("hostel.manage_residents");
  const academicSessionId = bootstrap?.academicSession.currentSession?.id ?? bootstrap?.academicSession.availableSessions[0]?.id;

  const [tab, setTab] = useState<HostelTab>("OVERVIEW");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [hostelFilter, setHostelFilter] = useState("");
  const [allocationId, setAllocationId] = useState("");
  const [attendanceStatus, setAttendanceStatus] = useState<"PRESENT" | "ABSENT" | "ON_LEAVE">("PRESENT");
  const [allocStudentId, setAllocStudentId] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [allocBedId, setAllocBedId] = useState("");
  const [allocFrom, setAllocFrom] = useState(new Date().toISOString().slice(0, 10));
  const [gatePassId, setGatePassId] = useState("");
  const [gatePickupName, setGatePickupName] = useState("");

  const hostelsQ = useQuery({
    queryKey: ["ops-hostels", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ hostels: HostelRow[] }>("/api/v1/school/hostel/hostels", { signal }),
    enabled: tab === "OVERVIEW" || tab === "ROOMS" || tab === "RESIDENTS" || tab === "ALLOCATE",
  });
  const roomsQ = useQuery({
    queryKey: ["ops-hostel-rooms", bootstrap?.school.id, hostelFilter, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ rooms: RoomRow[] }>(buildQueryPath("/api/v1/school/hostel/rooms", { hostelId: hostelFilter || undefined }), { signal }),
    enabled: tab === "OVERVIEW" || tab === "ROOMS" || tab === "ALLOCATE",
  });
  const studentsQ = useQuery({
    queryKey: ["ops-hostel-students", bootstrap?.school.id, academicSessionId, studentSearch, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ students: StudentRow[] }>(
      buildQueryPath("/api/v1/school/operations/eligible-students", {
        purpose: "hostel", academicSessionId, search: studentSearch.trim() || undefined,
      }), { signal },
    ),
    enabled: tab === "ALLOCATE" && canAssign && Boolean(academicSessionId),
  });
  const gatePassesQ = useQuery({
    queryKey: ["ops-hostel-gate-passes", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ passes: GatePassRow[] }>("/api/v1/school/hostel/gate-passes?limit=50", { signal }),
    enabled: tab === "GATE" && canManageResidents,
  });
  const allocationsQ = useQuery({
    queryKey: ["ops-hostel-allocations", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ allocations: AllocationRow[] }>("/api/v1/school/hostel/allocations?limit=100", { signal }),
    enabled: tab === "OVERVIEW" || tab === "RESIDENTS" || tab === "ATTENDANCE" || tab === "LEAVE",
  });
  const leaveQ = useQuery({
    queryKey: ["ops-hostel-leave", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ requests: LeaveRequestRow[] }>("/api/v1/school/hostel/leave-requests?limit=50", { signal }),
    enabled: tab === "LEAVE" && canManageResidents,
  });

  const hostels = hostelsQ.data?.hostels ?? [];
  const rooms = roomsQ.data?.rooms ?? [];
  const allocations = allocationsQ.data?.allocations ?? [];
  const activeAllocations = allocations.filter((a) => a.status === "ACTIVE");
  const occupiedBeds = rooms.reduce((sum, room) => sum + (room.beds ?? []).filter((b) => b.status === "OCCUPIED").length, 0);
  const totalBeds = rooms.reduce((sum, room) => sum + (room.beds?.length ?? room.approvedOccupancy ?? 0), 0);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["ops-hostel-allocations"] });
    void queryClient.invalidateQueries({ queryKey: ["ops-hostel-rooms"] });
    void queryClient.invalidateQueries({ queryKey: ["ops-hostel-leave"] });
    void queryClient.invalidateQueries({ queryKey: ["ops-hostels"] });
    void queryClient.invalidateQueries({ queryKey: ["ops-hostel-gate-passes"] });
  };

  const checkoutM = useMutation({
    mutationFn: (id: string) => mobileApi.post(`/api/v1/school/hostel/allocations/${encodeURIComponent(id)}/complete`, {}),
    onSuccess: () => { setToast({ text: "Resident checked out.", tone: "success" }); refresh(); },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const attendanceM = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/hostel/attendance", {
        allocationId,
        attendanceAt: new Date().toISOString().slice(0, 10),
        status: attendanceStatus,
      }),
    onSuccess: () => { setToast({ text: "Hostel attendance recorded.", tone: "success" }); setAllocationId(""); },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const decisionM = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "APPROVED" | "REJECTED" }) =>
      mobileApi.post(`/api/v1/school/hostel/leave-requests/${encodeURIComponent(id)}/decision`, {
        decision,
        ...(decision === "REJECTED" ? { reason: "Not approved from mobile hostel desk" } : {}),
      }),
    onSuccess: () => { setToast({ text: "Leave decision recorded.", tone: "success" }); refresh(); },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const allocateM = useMutation({
    mutationFn: () => {
      const sessionId = bootstrap?.academicSession.currentSession?.id ?? bootstrap?.academicSession.availableSessions[0]?.id;
      if (!sessionId) throw new Error("No active academic session is available.");
      return mobileApi.post("/api/v1/school/hostel/allocations", {
        studentId: allocStudentId,
        bedId: allocBedId,
        academicSessionId: sessionId,
        effectiveFrom: allocFrom,
        idempotencyKey: createIdempotencyKey("hostel-alloc"),
      });
    },
    onSuccess: () => {
      setToast({ text: "Bed allocated.", tone: "success" });
      setAllocStudentId("");
      setAllocBedId("");
      refresh();
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const releaseGatePassM = useMutation({
    mutationFn: () =>
      mobileApi.post(`/api/v1/school/hostel/gate-passes/${encodeURIComponent(gatePassId)}/release`, {
        verifiedPickupPersonName: gatePickupName.trim(),
        pickupIdentityConfirmed: true,
      }),
    onSuccess: () => {
      setToast({ text: "Gate pass released.", tone: "success" });
      setGatePassId("");
      setGatePickupName("");
      refresh();
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const returnGatePassM = useMutation({
    mutationFn: (passId: string) =>
      mobileApi.post(`/api/v1/school/hostel/gate-passes/${encodeURIComponent(passId)}/return`, {}),
    onSuccess: () => { setToast({ text: "Gate pass returned.", tone: "success" }); refresh(); },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const students = studentsQ.data?.students ?? [];
  const vacantBedOptions = rooms.flatMap((room) => (room.beds ?? []).filter((bed) => bed.status === "AVAILABLE").map((bed) => ({
    label: `${room.buildingName ?? "Block"} · Room ${room.roomNumber} · ${bed.code}`,
    value: bed.id,
  })));
  const tabs: Array<{ key: HostelTab; label: string }> = [
    { key: "OVERVIEW", label: "Overview" },
    { key: "ROOMS", label: "Rooms" },
    { key: "RESIDENTS", label: "Residents" },
    ...(canAssign ? [{ key: "ALLOCATE" as const, label: "Allocate" }] : []),
    { key: "ATTENDANCE", label: "Attendance" },
    ...(canManageResidents ? [{ key: "LEAVE" as const, label: "Leave" }, { key: "GATE" as const, label: "Gate passes" }] : []),
  ];
  const allocationOptions = activeAllocations.map((a) => ({
    label: `Student ${a.studentId.slice(0, 8)} · bed ${a.bedId.slice(0, 8)}`,
    value: a.id,
  }));

  return (
    <View style={{ gap: spacing.md }}>
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {tabs.map((item) => <FilterChip key={item.key} label={item.label} selected={tab === item.key} onPress={() => setTab(item.key)} />)}
      </ScrollView>

      {tab === "OVERVIEW" ? (
        hostelsQ.isError || roomsQ.isError || allocationsQ.isError ? (
          <ApiQueryErrorState error={hostelsQ.error ?? roomsQ.error ?? allocationsQ.error} onRetry={() => { void hostelsQ.refetch(); void roomsQ.refetch(); void allocationsQ.refetch(); }} />
        ) : hostelsQ.isLoading || roomsQ.isLoading ? <ListSkeleton rows={3} /> : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile label="Hostels" value={hostels.length} hint="Configured blocks" tone="accent" />
            <MetricTile label="Rooms" value={rooms.length} hint={`${totalBeds} beds`} tone="primary" />
            <MetricTile label="Occupied beds" value={occupiedBeds} hint={`${Math.max(0, totalBeds - occupiedBeds)} available`} tone="success" />
            <MetricTile label="Active residents" value={activeAllocations.length} hint="Current allocations" tone="primary" />
          </View>
        )
      ) : null}

      {tab === "ROOMS" ? (
        roomsQ.isError || hostelsQ.isError ? (
          <ApiQueryErrorState error={roomsQ.error ?? hostelsQ.error} onRetry={() => { void roomsQ.refetch(); void hostelsQ.refetch(); }} />
        ) : (
          <View style={{ gap: spacing.sm }}>
            <SelectInput label="Hostel" value={hostelFilter} options={[{ label: "All hostels", value: "" }, ...hostels.map((h) => ({ label: h.name, value: h.id }))]} onSelect={setHostelFilter} />
            {roomsQ.isLoading ? <ListSkeleton rows={3} /> : rooms.length === 0 ? <EmptyState title="No hostel rooms found" /> : (
              <SurfaceGroup>
                {rooms.map((room, idx, arr) => {
                  const beds = room.beds ?? [];
                  const occupied = beds.filter((b) => b.status === "OCCUPIED").length;
                  return (
                    <ListRow
                      key={room.id}
                      title={`${room.buildingName ? `${room.buildingName} · ` : ""}Room ${room.roomNumber}`}
                      subtitle={`${occupied}/${beds.length || room.approvedOccupancy} beds occupied • ${beds.map((b) => b.code).join(", ") || "No bed rows"}`}
                      leading={<BedDouble size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                      trailing={<StatusIndicator label={room.status} tone={room.status === "ACTIVE" ? "success" : "neutral"} showIcon={false} />}
                      showDivider={idx < arr.length - 1}
                    />
                  );
                })}
              </SurfaceGroup>
            )}
          </View>
        )
      ) : null}

      {tab === "RESIDENTS" ? (
        allocationsQ.isLoading ? <ListSkeleton rows={3} /> : allocationsQ.isError ? (
          <ApiQueryErrorState error={allocationsQ.error} onRetry={() => void allocationsQ.refetch()} />
        ) : activeAllocations.length === 0 ? <EmptyState title="No active resident allocations" /> : (
          <SurfaceGroup>
            {activeAllocations.map((allocation, idx, arr) => (
              <ListRow
                key={allocation.id}
                title={`Student ${allocation.studentId.slice(0, 8)}`}
                subtitle={`${hostels.find((h) => h.id === allocation.hostelId)?.name ?? "Hostel"} • bed ${allocation.bedId.slice(0, 8)} • from ${allocation.effectiveFrom.slice(0, 10)}`}
                leading={<UserCheck size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={canAssign ? (
                  <AppButton label="Checkout" compact variant="outline" loading={checkoutM.isPending} disabled={checkoutM.isPending} onPress={() => checkoutM.mutate(allocation.id)} />
                ) : undefined}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}

      {tab === "ALLOCATE" && canAssign ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="New allocation" />
          <SelectInput label="Hostel" value={hostelFilter} options={[{ label: "All hostels", value: "" }, ...hostels.map((h) => ({ label: h.name, value: h.id }))]} onSelect={setHostelFilter} />
          <SearchInput value={studentSearch} onChangeText={(value) => {
            setStudentSearch(value);
            setAllocStudentId("");
          }} placeholder={t("Search by name or admission number")} />
          {studentsQ.isLoading ? <ListSkeleton rows={2} /> : studentsQ.isError ? (
            <ApiQueryErrorState error={studentsQ.error} onRetry={() => void studentsQ.refetch()} />
          ) : (
            <SelectInput label={t("Student")} value={allocStudentId}
              options={students.map((student) => ({ label: `${student.displayName} · ${student.admissionNumber}`, value: student.id }))}
              onSelect={setAllocStudentId} />
          )}
          <SelectInput label="Vacant bed" value={allocBedId} options={vacantBedOptions} onSelect={setAllocBedId} />
          <TextInputField label="Effective from (YYYY-MM-DD)" value={allocFrom} onChangeText={setAllocFrom} maxLength={10} />
          <AppButton label="Allocate bed" loading={allocateM.isPending} disabled={!allocStudentId || !allocBedId || allocFrom.length !== 10 || allocateM.isPending} onPress={() => { setToast(null); allocateM.mutate(); }} />
          {allocateM.isError ? <ApiQueryErrorState error={allocateM.error} /> : null}
        </View>
      ) : null}

      {tab === "GATE" && canManageResidents ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Release gate pass" />
          {(gatePassesQ.data?.passes ?? []).filter((p) => p.status === "APPROVED").length > 0 ? (
            <>
              <SelectInput
                label="Approved pass"
                value={gatePassId}
                options={(gatePassesQ.data?.passes ?? []).filter((p) => p.status === "APPROVED").map((p) => ({ label: `Student ${p.studentId.slice(0, 8)} · ${p.purpose}`, value: p.id }))}
                onSelect={setGatePassId}
              />
              <TextInputField label="Verified pickup person name" value={gatePickupName} onChangeText={setGatePickupName} maxLength={120} />
              <AppButton label="Release" loading={releaseGatePassM.isPending} disabled={!gatePassId || gatePickupName.trim().length < 2 || releaseGatePassM.isPending} onPress={() => { setToast(null); releaseGatePassM.mutate(); }} />
            </>
          ) : null}
          {gatePassesQ.isLoading ? <ListSkeleton rows={3} /> : gatePassesQ.isError ? (
            <ApiQueryErrorState error={gatePassesQ.error} onRetry={() => void gatePassesQ.refetch()} />
          ) : (gatePassesQ.data?.passes ?? []).length === 0 ? <EmptyState title="No gate passes found" /> : (
            <SurfaceGroup>
              {(gatePassesQ.data?.passes ?? []).map((pass, idx, arr) => (
                <ListRow
                  key={pass.id}
                  title={`Student ${pass.studentId.slice(0, 8)} · ${pass.status}`}
                  subtitle={`${pass.purpose} • expected return ${pass.expectedReturnAt.slice(0, 16).replace("T", " ")}`}
                  trailing={pass.status === "RELEASED" ? (
                    <AppButton label="Mark returned" compact variant="outline" loading={returnGatePassM.isPending} disabled={returnGatePassM.isPending} onPress={() => returnGatePassM.mutate(pass.id)} />
                  ) : <StatusIndicator label={pass.status} tone={pass.status === "APPROVED" ? "warning" : pass.status === "RETURNED" ? "success" : "neutral"} showIcon={false} />}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "ATTENDANCE" ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Hostel roll call" />
          {!canMarkAttendance ? <EmptyState title="Hostel attendance requires roll-call permission" /> : (
            <>
              <SelectInput label="Resident" value={allocationId} options={allocationOptions} onSelect={setAllocationId} />
              <SelectInput label="Status" value={attendanceStatus} options={[{ label: "Present", value: "PRESENT" }, { label: "Absent", value: "ABSENT" }, { label: "On leave", value: "ON_LEAVE" }]} onSelect={(value) => setAttendanceStatus(value as typeof attendanceStatus)} />
              <AppButton label="Record attendance" loading={attendanceM.isPending} disabled={!allocationId || attendanceM.isPending} onPress={() => { setToast(null); attendanceM.mutate(); }} />
            </>
          )}
        </View>
      ) : null}

      {tab === "LEAVE" && canManageResidents ? (
        leaveQ.isLoading ? <ListSkeleton rows={3} /> : leaveQ.isError ? (
          <ApiQueryErrorState error={leaveQ.error} onRetry={() => void leaveQ.refetch()} />
        ) : (leaveQ.data?.requests ?? []).length === 0 ? <EmptyState title="No hostel leave requests" /> : (
          <SurfaceGroup>
            {(leaveQ.data?.requests ?? []).map((request, idx, arr) => (
              <ListRow
                key={request.id}
                title={`Student ${request.studentId.slice(0, 8)} · ${request.status}`}
                subtitle={`${request.destination ?? ""} • ${request.departureAt.slice(0, 10)} to ${request.returnBy.slice(0, 10)} • ${request.reason}`}
                leading={<Home size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={request.status === "PENDING" ? (
                  <View style={{ flexDirection: "row", gap: 4 }}>
                    <AppButton label="Approve" compact loading={decisionM.isPending} disabled={decisionM.isPending} onPress={() => decisionM.mutate({ id: request.id, decision: "APPROVED" })} />
                    <AppButton label="Reject" compact variant="outline" loading={decisionM.isPending} disabled={decisionM.isPending} onPress={() => decisionM.mutate({ id: request.id, decision: "REJECTED" })} />
                  </View>
                ) : undefined}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}
    </View>
  );
}
