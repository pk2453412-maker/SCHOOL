import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BedDouble, Home, ClipboardCheck, Inbox, MoreHorizontal } from "lucide-react-native";
import { createIdempotencyKey, buildQueryPath } from "@arclivo/api-client";
import {
  computeNightRollCallSummary,
  hostelModules,
  hostelLabel,
  hostelRecordPermissions,
  nextHostelRecordStatus,
  type HostelRecordKind,
  type HostelWorkspaceData,
  type HostelIntegrations,
} from "@arclivo/operations/hostel";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { RoleWorkspaceShell } from "@/components/workspace/RoleWorkspaceShell";
import { TARGET_12_ROLE_REGISTRY } from "@/features/workspace/role-registry";
import {
  AppText,
  AppButton,
  TextInputField,
  SelectInput,
  SearchInput,
  SectionHeader,
  SurfaceGroup,
  ListRow,
  ListSkeleton,
  ApiQueryErrorState,
  EmptyState,
  BottomSheet,
  ConfirmationDialog,
  FilterChip,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { useAppLocale } from "@/localization/i18n";
import { saveHostelDraft } from "./hostel-offline";
import { HostelOfflinePanel } from "./HostelOfflinePanel";
import { canQueueHostelDraft } from "@arclivo/operations/hostel";
import { HostelAttachments } from "./HostelAttachments";
import { HostelScanner } from "./HostelScanner";

export type HostelTab = "home" | "hostel" | "attendance" | "requests" | "more";
const base = "/api/v1/school/hostel/workspace";
const today = () => new Date().toISOString().slice(0, 10);
const tabs: { id: HostelTab; route: string; icon: typeof Home }[] = [
  { id: "home", route: "/(roles)/hostel", icon: Home },
  { id: "hostel", route: "/(roles)/hostel-rooms", icon: BedDouble },
  { id: "attendance", route: "/(roles)/hostel-attendance", icon: ClipboardCheck },
  { id: "requests", route: "/(roles)/hostel-requests", icon: Inbox },
  { id: "more", route: "/(roles)/hostel-more", icon: MoreHorizontal },
];

export function HostelWorkspace({ tab = "home" }: { tab?: HostelTab }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ hostelId?: string; bedStatus?: string; section?: string }>();
  const { colors, spacing, radius } = useAppTheme();
  const { language } = useAppLocale();
  const tr = (en: string, hi: string) => (language === "hi" ? hi : en);
  const label = (key: string) => hostelLabel(key, language);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const preferences = usePreferencesStore();
  const qc = useQueryClient();
  const [draftRevision, setDraftRevision] = useState(0);
  const draftScope = [
    bootstrap?.school.id,
    bootstrap?.user.id,
    bootstrap?.branch.currentBranch?.id,
  ].join(":");
  const [hostelId, setHostel] = useState(params.hostelId ?? "");
  const [search, setSearch] = useState("");
  const [date, setDate] = useState(today());
  const [dateInput, setDateInput] = useState(date);
  const [session, setSession] = useState("MORNING");
  const [section, setSection] = useState(params.section ?? "");
  const [bedStatusFilter, setBedStatusFilter] = useState(params.bedStatus ?? "");
  const [kind, setKind] = useState<HostelRecordKind | "">("");
  const [cursor, setCursor] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [buildingFilter, setBuildingFilter] = useState("");
  const [floorFilter, setFloorFilter] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [form, setForm] = useState<null | { action: string; id?: string; kind?: HostelRecordKind }>(
    null,
  );
  const [fields, setFields] = useState<Record<string, string>>({});
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<HostelWorkspaceData["records"][number] | null>(null);
  const [decision, setDecision] = useState("");
  const [confirm, setConfirm] = useState<{ path: string; body: unknown; patch?: boolean } | null>(
    null,
  );
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);
  const query = useQuery({
    queryKey: [
      "hostel-workspace",
      bootstrap?.school.id,
      bootstrap?.branch.currentBranch?.id,
      epoch,
      hostelId,
      date,
      session,
      kind,
      cursor,
      statusFilter,
    ],
    queryFn: ({ signal }) =>
      mobileApi.get<HostelWorkspaceData>(
        buildQueryPath(base, {
          hostelId: hostelId || undefined,
          date,
          session,
          kind: kind || undefined,
          cursor: cursor || undefined,
          status: statusFilter || undefined,
        }),
        { signal },
      ),
    enabled: !!bootstrap,
    staleTime: 15000,
  });
  const data = query.data;
  const activeHostel = hostelId || data?.hostels[0]?.id || "";
  const can = (key: string) => data?.permissions.includes(key) ?? false;
  const mutation = useMutation({
    mutationFn: (input: { path: string; body: unknown; patch?: boolean }) =>
      input.patch
        ? mobileApi.patch(input.path, input.body)
        : mobileApi.post(input.path, input.body),
    onSuccess: async () => {
      setConfirm(null);
      setForm(null);
      setSelected(null);
      setToast({
        message: tr("Saved. Records refreshed.", "सहेजा गया। रिकॉर्ड अपडेट हो गए।"),
        tone: "success",
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["hostel-workspace"] }),
        qc.invalidateQueries({ queryKey: ["hostel-integrations"] }),
      ]);
    },
    onError: (e) => {
      setConfirm(null);
      setToast({ message: toConciseErrorMessage(e), tone: "error" });
    },
  });
  const open = (action: string, id?: string, recordKind?: HostelRecordKind) => {
    setFields({
      date: today(),
      effectiveFrom: today(),
      meal: "BREAKFAST",
      priority: "NORMAL",
      status: "ACTIVE",
    });
    setChecks({});
    setForm({ action, id, kind: recordKind });
  };
  const change = (name: string, value: string) => setFields((prev) => ({ ...prev, [name]: value }));
  const field = (name: string, en: string, hi: string, multi = false) => (
    <TextInputField
      key={name}
      label={tr(en, hi)}
      value={fields[name] ?? ""}
      onChangeText={(v) => change(name, v)}
      multiline={multi}
    />
  );
  const select = (
    name: string,
    en: string,
    hi: string,
    options: { value: string; label: string }[],
  ) => (
    <SelectInput
      key={name}
      label={tr(en, hi)}
      value={fields[name] ?? ""}
      options={options}
      onSelect={(v) => change(name, v)}
    />
  );
  const check = (name: string, en: string, hi: string) => (
    <Pressable
      key={name}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!checks[name] }}
      onPress={() => setChecks((p) => ({ ...p, [name]: !p[name] }))}
      style={{
        padding: 14,
        borderWidth: 1,
        borderColor: checks[name] ? colors.accent : colors.border,
        borderRadius: radius.md,
      }}
    >
      <AppText>
        {checks[name] ? "☑ " : "☐ "}
        {tr(en, hi)}
      </AppText>
    </Pressable>
  );
  const residents = (data?.allocations ?? []).filter((a) => a.hostelId === activeHostel);
  const nameOf = (studentId: string) => {
    const a = data?.allocations.find((r) => r.studentId === studentId);
    return a?.student
      ? `${a.student.firstName} ${a.student.lastName} · ${a.student.admissionNumber}`
      : tr("Resident", "निवासी");
  };
  const rooms = (data?.rooms ?? []).filter(
    (r) =>
      r.hostelId === activeHostel &&
      (!buildingFilter || r.buildingId === buildingFilter) &&
      (!floorFilter || r.floorId === floorFilter),
  );
  const roomOptions = rooms.map((r) => ({
    value: r.id,
    label: `${r.buildingName} · ${r.floorName ?? ""} · ${r.roomNumber}`,
  }));
  const residentOptions = residents.map((a) => ({ value: a.id, label: nameOf(a.studentId) }));
  const bedOptions = (data?.beds ?? [])
    .filter((b) => b.status === "AVAILABLE" && rooms.some((r) => r.id === b.roomId))
    .map((b) => ({
      value: b.id,
      label: `${rooms.find((r) => r.id === b.roomId)?.roomNumber} · ${b.code}`,
    }));
  const staffOptions = (data?.assignments ?? [])
    .filter((a) => a.hostelId === activeHostel)
    .map((a) => ({
      value: a.userId,
      label:
        a.userId === bootstrap?.user.id
          ? tr("Me", "मैं")
          : `${tr("Assigned staff", "नियुक्त कर्मचारी")} ${a.userId.slice(0, 8)}`,
    }));
  const studentsQ = useQuery({
    queryKey: ["hostel-eligible", bootstrap?.school.id, epoch, search],
    queryFn: ({ signal }) =>
      mobileApi.get<{ students: { id: string; displayName: string; admissionNumber: string }[] }>(
        buildQueryPath("/api/v1/school/operations/eligible-students", {
          purpose: "hostel",
          academicSessionId: bootstrap?.academicSession.currentSession?.id,
          search,
        }),
        { signal },
      ),
    enabled: form?.action === "allocate" && can("hostel.assign_beds"),
  });

  const integrations = useQuery({
    queryKey: ["hostel-integrations", bootstrap?.school.id, epoch, activeHostel, section],
    queryFn: ({ signal }) =>
      mobileApi.get<HostelIntegrations>(
        buildQueryPath(base + "/integrations", { hostelId: activeHostel, section }),
        { signal },
      ),
    enabled:
      tab === "more" &&
      Boolean(activeHostel) &&
      ((section === "fees" && can("hostel.view_fees")) ||
        (section === "inventory" && can("hostel.manage_inventory"))),
  });

  function submitForm() {
    if (!form || !activeHostel) return;
    const idempotencyKey = createIdempotencyKey("hostel");
    const request = (path: string, body: unknown) => setConfirm({ path, body });
    if (form.action === "consent-request") {
      request(base + "/consent-request", {
        allocationId: fields.allocationId,
        guardianRelationshipId: fields.guardianRelationshipId,
        reason: fields.reason,
        destination: fields.destination,
        departureAt: new Date(fields.departureAt ?? "").toISOString(),
        returnBy: new Date(fields.returnBy ?? "").toISOString(),
        idempotencyKey,
      });
    } else if (form.action === "stock-request") {
      request(base + "/integrations", {
        hostelId: activeHostel,
        roomId: fields.roomId || undefined,
        itemId: fields.itemId,
        warehouseId: fields.warehouseId,
        quantity: Number(fields.quantity),
        reason: fields.reason,
        idempotencyKey,
      });
    } else if (form.action === "record") {
      const module = hostelModules.find((m) => m.kind === form.kind);
      const a = residents.find((r) => r.id === fields.allocationId);
      request(base, {
        hostelId: activeHostel,
        kind: form.kind,
        title: fields.title,
        description: fields.description,
        priority: fields.priority,
        category: fields.category || "GENERAL",
        roomId: fields.roomId || a?.roomId || null,
        studentId: a?.studentId ?? null,
        allocationId: a?.id ?? null,
        assignedUserId: fields.assignedUserId || null,
        dueAt: fields.dueAt ? new Date(fields.dueAt).toISOString() : null,
        confidential: checks.confidential ?? false,
        concernsAssignedWarden: checks.concernsAssignedWarden ?? false,
        checklist: fields.checklist
          ? fields.checklist
              .split("\n")
              .filter(Boolean)
              .map((label) => ({ label, checked: false }))
          : [],
        data: {
          ...(["MENU", "MEAL"].includes(module?.kind ?? "")
            ? {
                date: fields.date,
                meal: fields.meal,
                ...(fields.count ? { count: Number(fields.count) } : {}),
                ...(fields.wastageKg ? { wastageKg: Number(fields.wastageKg) } : {}),
                servingTime: fields.servingTime,
                allergens: fields.allergens,
              }
            : {}),
          ...(form.kind === "VISITOR" ? { contact: fields.contact } : {}),
          ...(form.kind === "DUTY" ? { date: fields.date, shift: fields.shift || "MORNING" } : {}),
        },
        idempotencyKey,
      });
    } else if (form.action === "building")
      request(`${base}/building`, { hostelId: activeHostel, name: fields.name, code: fields.code });
    else if (form.action === "floor")
      request(`${base}/floor`, {
        hostelId: activeHostel,
        buildingId: fields.buildingId,
        name: fields.name,
        sortOrder: Number(fields.sortOrder || 0),
      });
    else if (form.action === "room")
      request("/api/v1/school/hostel/rooms", {
        hostelId: activeHostel,
        buildingId: fields.buildingId,
        floorId: fields.floorId || undefined,
        code: fields.code,
        capacity: Number(fields.capacity),
        bedCodes: (fields.bedCodes ?? "")
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
      });
    else if (form.action === "add-bed") request(base + "/add-bed", { roomId: form.id, code: fields.code });
    else if (form.action === "bed-status")
      request(`${base}/bed-status`, {
        bedId: form.id,
        status: fields.bedStatus,
        reason: fields.reason,
      });
    else if (form.action.endsWith("-update"))
      request(`${base}/${form.action}`, {
        id: form.id,
        status: fields.status,
        reason: fields.reason,
        ...(fields.name ? { name: fields.name } : {}),
      });
    else if (form.action === "allocate")
      request("/api/v1/school/hostel/allocations", {
        studentId: fields.studentId,
        bedId: fields.bedId,
        academicSessionId: bootstrap?.academicSession.currentSession?.id,
        effectiveFrom: fields.effectiveFrom,
        ...(fields.effectiveUntil ? { effectiveUntil: fields.effectiveUntil } : {}),
        idempotencyKey,
      });
    else if (form.action === "check-in")
      request(`${base}/check-in`, {
        allocationId: form.id,
        documentsVerified: !!checks.documentsVerified,
        roomConditionOk: !!checks.roomConditionOk,
        guardianAccompanying: fields.guardian,
        issuedItems: [],
        remarks: fields.remarks,
        idempotencyKey,
      });
    else if (form.action === "transfer")
      request(`${base}/transfer`, {
        allocationId: form.id,
        targetBedId: fields.bedId,
        category: checks.temporary ? "TEMPORARY_ACCOMMODATION" : "ROOM_CHANGE",
        isTemporary: !!checks.temporary,
        effectiveDate: today(),
        expectedReturnDate: fields.expectedReturnDate || null,
        reason: fields.reason,
        idempotencyKey,
      });
    else if (form.action === "checkout")
      request(`${base}/checkout`, {
        allocationId: form.id,
        category: "HOSTEL_WITHDRAWAL",
        roomInspected: !!checks.roomInspected,
        bedConditionOk: !!checks.bedConditionOk,
        keysReturned: !!checks.keysReturned,
        itemsReturned: !!checks.itemsReturned,
        messCleared: !!checks.messCleared,
        accountsCleared: false,
        remarks: fields.remarks,
        idempotencyKey,
      });
    else if (form.action === "leave-decision")
      request(`/api/v1/school/hostel/leave-requests/${form.id}/decision`, {
        decision: fields.decision,
        reason: fields.reason,
      });
    else if (form.action === "issue-pass") {
      const leave = data?.leaves.find((l) => l.id === form.id);
      request("/api/v1/school/hostel/gate-passes", {
        leaveRequestId: form.id,
        studentId: leave?.studentId,
        guardianAuthorizationId: leave?.guardianRelationshipId,
        pickupPersonName: fields.guardian,
        purpose: fields.reason,
        expectedReturnAt: leave?.returnBy,
        idempotencyKey,
      });
    } else if (form.action === "release")
      request(`/api/v1/school/hostel/gate-passes/${form.id}/release`, {
        verifiedPickupPersonName: fields.guardian,
        pickupIdentityConfirmed: !!checks.identity,
      });
  }

  const footer = (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderColor: colors.border,
      }}
    >
      {tabs.map((t) => (
        <Pressable
          key={t.id}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === t.id }}
          accessibilityLabel={label(t.id)}
          onPress={() => router.replace({ pathname: t.route, params: activeHostel ? { hostelId: activeHostel } : {} } as never)}
          style={{
            flex: 1,
            minHeight: 64,
            padding: 6,
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
          }}
        >
          <t.icon size={20} color={tab === t.id ? colors.accent : colors.textSecondary} />
          <AppText variant="micro" color={tab === t.id ? colors.accent : colors.textSecondary}>
            {label(t.id)}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
  const go = (id: HostelTab, filters?: { bedStatus?: string; section?: string }) => router.push({
    pathname: tabs.find(tab => tab.id === id)!.route,
    params: { ...(activeHostel ? { hostelId: activeHostel } : {}), ...filters },
  } as never);
  const actionButton = (en: string, hi: string, onPress: () => void) => (
    <AppButton label={tr(en, hi)} onPress={onPress} disabled={mutation.isPending} />
  );
  const menu = hostelModules.filter((m) => m.group === tab && can(hostelRecordPermissions[m.kind]));
  const filteredResidents = residents.filter(
    (a) =>
      (!roomFilter || a.roomId === roomFilter) &&
      nameOf(a.studentId).toLowerCase().includes(search.toLowerCase()),
  );
  const now = Date.now();
  const activeLeaves = new Set(
    (data?.leaves ?? [])
      .filter(
        (leave) =>
          leave.status === "APPROVED" &&
          leave.guardianAuthorizedAt &&
          Date.parse(leave.departureAt) <= now &&
          Date.parse(leave.returnBy) > now,
      )
      .map((leave) => leave.allocationId),
  );
  const activeOutpasses = new Set(
    (data?.passes ?? [])
      .filter((pass) => pass.status === "RELEASED")
      .flatMap((pass) =>
        (data?.leaves ?? [])
          .filter((leave) => leave.id === pass.leaveRequestId)
          .map((leave) => leave.allocationId),
      ),
  );
  const rollCall = computeNightRollCallSummary({
    rooms: rooms
      .filter((room) => !roomFilter || room.id === roomFilter)
      .map((room) => ({
        id: room.id,
        residentAllocationIds: residents
          .filter((allocation) => allocation.roomId === room.id)
          .map((allocation) => allocation.id),
      })),
    attendanceByAllocationId: Object.fromEntries(
      (data?.observations ?? [])
        .filter((observation) => observation.session === session)
        .map((observation) => [observation.allocationId, observation.status]),
    ),
    activeLeaveAllocationIds: date === today() ? activeLeaves : new Set<string>(),
    activeOutpassAllocationIds: date === today() ? activeOutpasses : new Set<string>(),
  });
  const visibleRecords = (data?.records ?? []).filter((r) => !kind || r.kind === kind);

  return (
    <RoleWorkspaceShell
      spec={TARGET_12_ROLE_REGISTRY.HOSTEL_WARDEN}
      footer={footer}
      showEmployeeServices={false}
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <View style={{ gap: spacing.md }}>
        <View
          style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
        >
          <AppText variant="sectionTitle">{label(tab)}</AppText>
          <AppButton
            label={language === "hi" ? "English" : "हिन्दी"}
            onPress={() => preferences.setLanguage(language === "hi" ? "en" : "hi")}
          />
        </View>
        <AppText tone="secondary">
          {bootstrap?.academicSession.currentSession?.name} ·{" "}
          {new Date().toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN")}
        </AppText>
        {bootstrap?.capabilities.mobilePolicy.offlineDraftsEnabled && (
          <HostelOfflinePanel
            scope={draftScope}
            revision={draftRevision}
            onSynced={() => void query.refetch()}
          />
        )}
        {toast ? <Toast {...toast} onDismiss={() => setToast(null)} /> : null}
        {query.isLoading ? (
          <ListSkeleton rows={5} />
        ) : query.isError ? (
          <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : data ? (
          <>
            <SelectInput
              label={tr("Assigned hostel", "नियुक्त छात्रावास")}
              value={activeHostel}
              options={data.hostels.map((h) => ({ label: h.name, value: h.id }))}
              onSelect={(v) => {
                setHostel(v);
                setBuildingFilter("");
                setFloorFilter("");
                setRoomFilter("");
                setCursor("");
              }}
            />
            {!data.hostels.length ? (
              <EmptyState
                title={tr("No hostel assignment", "छात्रावास नियुक्ति नहीं है")}
                description={tr(
                  "Ask the school administrator to assign your hostel, building or floor.",
                  "स्कूल व्यवस्थापक से छात्रावास, भवन या मंजिल की नियुक्ति करवाएँ।",
                )}
              />
            ) : null}
            {tab === "home" && (
              <>
                <View
                  style={{
                    backgroundColor: colors.accent,
                    borderRadius: radius.lg,
                    padding: 20,
                    gap: 8,
                  }}
                >
                  <AppText color={colors.accentForeground} variant="sectionTitle">
                    {tr("Resident overview", "निवासी अवलोकन")}
                  </AppText>
                  <AppText color={colors.accentForeground} style={{ fontSize: 36, fontWeight: "700" }}>
                    {data.occupancy.percentage}%
                  </AppText>
                  <AppText color={colors.accentForeground}>
                    {tr("Occupied beds / all registered beds", "आवंटित बिस्तर / सभी पंजीकृत बिस्तर")}
                  </AppText>
                  <View style={{ height: 8, backgroundColor: "#ffffff55", borderRadius: 4 }}>
                    <View
                      style={{
                        width: `${data.occupancy.percentage}%`,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: colors.accentForeground,
                      }}
                    />
                  </View>
                </View>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                  {[
                    ["OCCUPIED", data.occupancy.occupied],
                    ["AVAILABLE", data.occupancy.available],
                    ["RESERVED", data.occupancy.reserved],
                    ["MAINTENANCE", data.occupancy.unavailable],
                    ["INACTIVE", data.occupancy.inactive],
                  ].map(([key, value]) => (
                    <Pressable
                      key={String(key)}
                      onPress={() => go("hostel", { bedStatus: String(key) })}
                      accessibilityRole="button"
                      style={{
                        flexBasis: "46%",
                        flexGrow: 1,
                        padding: 18,
                        backgroundColor: colors.surface,
                        borderRadius: radius.md,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <AppText variant="sectionTitle">{value}</AppText>
                      <AppText>{label(String(key))}</AppText>
                    </Pressable>
                  ))}
                </View>
                <SectionHeader title={tr("Today's responsibilities", "आज की जिम्मेदारियाँ")} />
                <SurfaceGroup>
                  <ListRow
                    title={tr("Pending attendance", "उपस्थिति बाकी")}
                    subtitle={String(
                      residents.filter(
                        (a) =>
                          !data.observations.some(
                            (o) => o.allocationId === a.id && o.session === session,
                          ),
                      ).length,
                    )}
                    onPress={() => go("attendance")}
                    showChevron
                  />
                  <ListRow
                    title={tr("Leave & outpass review", "छुट्टी और बाहर जाने की अनुमति")}
                    subtitle={String(data.leaves.filter((l) => l.status === "PENDING").length)}
                    onPress={() => go("requests")}
                    showChevron
                  />
                  <ListRow
                    title={tr("Overdue student returns", "विद्यार्थी वापसी में देरी")}
                    subtitle={String(
                      data.passes.filter(
                        (p) => p.status === "RELEASED" && new Date(p.validUntil) < new Date(),
                      ).length,
                    )}
                    onPress={() => go("requests")}
                    showChevron
                  />
                  <ListRow
                    title={tr("Expected check-ins", "अपेक्षित प्रवेश")}
                    subtitle={String(residents.filter((a) => !a.checkedIn).length)}
                    onPress={() => go("hostel")}
                    showChevron
                  />
                </SurfaceGroup>
                {actionButton("Take attendance", "उपस्थिति लें", () => go("attendance"))}
                {actionButton("Emergency & welfare", "आपातकाल और कल्याण", () => go("more"))}
              </>
            )}
            {tab === "hostel" && (
              <>
                <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
                  {["rooms", "buildings", "floors", "students", "transfers"].map((k) => (
                    <FilterChip
                      key={k}
                      label={tr(
                        {
                          rooms: "Rooms & beds",
                          buildings: "Buildings",
                          floors: "Floors",
                          students: "Students",
                          transfers: "Transfers",
                        }[k]!,
                        {
                          rooms: "कमरे और बिस्तर",
                          buildings: "भवन",
                          floors: "मंजिलें",
                          students: "विद्यार्थी",
                          transfers: "स्थानांतरण",
                        }[k]!,
                      )}
                      selected={(section || "rooms") === k}
                      onPress={() => {
                        setSection(k);
                        setKind(k === "transfers" ? "TRANSFER" : "");
                      }}
                    />
                  ))}
                </ScrollView>
                <SelectInput
                  label={tr("Building", "भवन")}
                  value={buildingFilter}
                  options={[
                    { value: "", label: tr("All buildings", "सभी भवन") },
                    ...data.buildings
                      .filter((b) => b.hostelId === activeHostel)
                      .map((b) => ({ value: b.id, label: b.name })),
                  ]}
                  onSelect={(v) => {
                    setBuildingFilter(v);
                    setFloorFilter("");
                  }}
                />
                <SelectInput
                  label={tr("Floor", "मंजिल")}
                  value={floorFilter}
                  options={[
                    { value: "", label: tr("All floors", "सभी मंजिलें") },
                    ...data.floors
                      .filter(
                        (f) =>
                          f.hostelId === activeHostel &&
                          (!buildingFilter || f.buildingId === buildingFilter),
                      )
                      .map((f) => ({ value: f.id, label: f.name })),
                  ]}
                  onSelect={setFloorFilter}
                />
                {section === "buildings" || section === "floors" ? (
                  <>
                    {(section === "buildings" ? data.buildings : data.floors)
                      .filter((r) => r.hostelId === activeHostel)
                      .map((r) => (
                        <SurfaceGroup key={r.id}>
                          <ListRow
                            title={r.name}
                            subtitle={label(r.status)}
                            onPress={
                              can("hostel.manage_rooms")
                                ? () =>
                                    open(
                                      section === "buildings" ? "building-update" : "floor-update",
                                      r.id,
                                    )
                                : undefined
                            }
                            showChevron
                          />
                        </SurfaceGroup>
                      ))}
                    {can("hostel.manage_rooms") &&
                      actionButton("Add", "जोड़ें", () =>
                        open(section === "buildings" ? "building" : "floor"),
                      )}
                  </>
                ) : section === "students" ? (
                  <>
                    <SearchInput
                      value={search}
                      onChangeText={setSearch}
                      placeholder={tr("Name or admission number", "नाम या प्रवेश संख्या")}
                    />
                    {can("hostel.assign_beds") &&
                      actionButton("Allocate student", "विद्यार्थी आवंटित करें", () => open("allocate"))}
                    {filteredResidents.map((a) => (
                      <SurfaceGroup key={a.id}>
                        <View style={{ padding: 16, gap: 10 }}>
                          <AppText variant="bodyMedium">{nameOf(a.studentId)}</AppText>
                          <AppText>
                            {data.rooms.find((r) => r.id === a.roomId)?.roomNumber} ·{" "}
                            {data.beds.find((b) => b.id === a.bedId)?.code} ·{" "}
                            {a.checkedIn
                              ? tr("Checked in", "प्रवेश दर्ज")
                              : tr("Awaiting arrival", "आगमन बाकी")}
                          </AppText>
                          {can("hostel.manage_residents") &&
                            !a.checkedIn &&
                            actionButton("Confirm check-in", "प्रवेश की पुष्टि", () =>
                              open("check-in", a.id),
                            )}
                          {can("hostel.assign_beds") &&
                            actionButton("Transfer room / bed", "कमरा / बिस्तर बदलें", () =>
                              open("transfer", a.id),
                            )}
                          {can("hostel.manage_residents") &&
                            actionButton("Final clearance", "अंतिम निकासी", () =>
                              open("checkout", a.id),
                            )}
                        </View>
                      </SurfaceGroup>
                    ))}
                  </>
                ) : section === "transfers" ? (
                  <>
                    {visibleRecords.map((r) => (
                      <SurfaceGroup key={r.id}>
                        <ListRow title={r.title} subtitle={r.createdAt} />
                        {r.payload.request?.isTemporary &&
                          r.status === "COMPLETED" &&
                          actionButton("Return to permanent bed", "स्थायी बिस्तर पर वापसी", () =>
                            setConfirm({
                              path: `${base}/transfer-return`,
                              body: {
                                recordId: r.id,
                                idempotencyKey: createIdempotencyKey("hostel-return"),
                              },
                            }),
                          )}
                      </SurfaceGroup>
                    ))}
                  </>
                ) : (
                  <>
                    {can("hostel.manage_rooms") &&
                      actionButton("Create room & beds", "कमरा और बिस्तर बनाएँ", () => open("room"))}
                    <SelectInput label={tr("Bed status", "बिस्तर स्थिति")} value={bedStatusFilter} onSelect={setBedStatusFilter} options={[
                      { value: "", label: tr("All beds", "सभी बिस्तर") },
                      ...["AVAILABLE", "OCCUPIED", "RESERVED", "MAINTENANCE", "INACTIVE"].map(value => ({value, label: label(value)})),
                    ]} />
                    {rooms.filter(room => !bedStatusFilter || data.beds.some(bed => bed.roomId === room.id && bed.status === bedStatusFilter)).map((r) => (
                      <SurfaceGroup key={r.id}>
                        <View style={{ padding: 16, gap: 12 }}>
                          <SectionHeader
                            title={`${tr("Room", "कमरा")} ${r.roomNumber}`}
                            actionLabel={can("hostel.manage_rooms") ? tr("Edit", "बदलें") : undefined}
                            onActionPress={() => open("room-update", r.id)}
                          />
                          {can("hostel.manage_rooms") && actionButton("Add bed", "बिस्तर जोड़ें", () => open("add-bed", r.id))}
                          <AppText tone="secondary">
                            {r.buildingName} · {r.floorName} · {r.approvedOccupancy}{" "}
                            {tr("beds", "बिस्तर")}
                          </AppText>
                          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                            {data.beds
                              .filter((b) => b.roomId === r.id && (!bedStatusFilter || b.status === bedStatusFilter))
                              .map((b) => (
                                <Pressable
                                  key={b.id}
                                  accessibilityRole="button"
                                  accessibilityLabel={`${b.code}: ${label(b.status)}`}
                                  onPress={() =>
                                    can("hostel.manage_rooms")
                                      ? open("bed-status", b.id)
                                      : setToast({ message: label(b.status), tone: "success" })
                                  }
                                  style={{
                                    width: "46%",
                                    padding: 12,
                                    borderRadius: radius.md,
                                    borderWidth: 1,
                                    borderColor:
                                      b.status === "AVAILABLE"
                                        ? "#15803d"
                                        : b.status === "OCCUPIED"
                                          ? "#2563eb"
                                          : b.status === "RESERVED"
                                            ? "#c2410c"
                                            : b.status === "INACTIVE" ? colors.border : "#b91c1c",
                                    gap: 4,
                                  }}
                                >
                                  <BedDouble size={20} color={colors.textPrimary} />
                                  <AppText>{b.code}</AppText>
                                  <AppText variant="micro">{label(b.status)}</AppText>
                                </Pressable>
                              ))}
                          </View>
                        </View>
                      </SurfaceGroup>
                    ))}
                  </>
                )}
              </>
            )}
            {tab === "attendance" && (
              <>
                <TextInputField
                  label={tr("Attendance date (YYYY-MM-DD)", "उपस्थिति दिनांक (YYYY-MM-DD)")}
                  value={dateInput}
                  onChangeText={setDateInput}
                  onEndEditing={() => {
                    if (
                      /^\d{4}-\d{2}-\d{2}$/.test(dateInput) &&
                      Number.isFinite(Date.parse(dateInput)) &&
                      new Date(dateInput).toISOString().slice(0, 10) === dateInput
                    )
                      setDate(dateInput);
                    else setDateInput(date);
                  }}
                />
                <SelectInput
                  label={tr("Session", "उपस्थिति सत्र")}
                  value={session}
                  onSelect={setSession}
                  options={["MORNING", "AFTERNOON", "EVENING", "NIGHT", "STUDY", "SPECIAL"].map(
                    (s) => ({ value: s, label: label(s) }),
                  )}
                />
                <SelectInput
                  label={tr("Room", "कमरा")}
                  value={roomFilter}
                  onSelect={setRoomFilter}
                  options={[{ value: "", label: tr("All rooms", "सभी कमरे") }, ...roomOptions]}
                />
                <SurfaceGroup>
                  <View style={{ padding: 14, gap: 5 }}>
                    <AppText variant="bodyMedium">
                      {session === "NIGHT"
                        ? tr("Night roll call", "रात्रि हाज़िरी")
                        : tr("Session summary", "सत्र का सार")}
                    </AppText>
                    <AppText>
                      {tr("Present", "उपस्थित")} · {rollCall.confirmedPresent} /{" "}
                      {rollCall.totalExpected}
                    </AppText>
                    <AppText>
                      {tr("Unresolved absence", "अनसुलझी अनुपस्थिति")} · {rollCall.unresolvedAbsence}
                    </AppText>
                    <AppText>
                      {tr("Approved leave", "स्वीकृत छुट्टी")} · {rollCall.approvedLeave}
                    </AppText>
                    <AppText>
                      {tr("Active outpasses", "सक्रिय बाहर जाने की अनुमति")} · {rollCall.activeOutpass}
                    </AppText>
                    <AppText>
                      {tr("Pending observations", "लंबित उपस्थिति")} · {rollCall.pendingVerification}
                    </AppText>
                    <AppText>
                      {tr("Rooms remaining", "बाकी कमरे")} · {rollCall.roomsRemaining}
                    </AppText>
                  </View>
                </SurfaceGroup>
                {can("hostel.mark_attendance") && (
                  <HostelScanner
                    hostelId={activeHostel}
                    onResident={(allocationId) => {
                      const a = residents.find((a) => a.id === allocationId);
                      if (a) {
                        setRoomFilter(a.roomId);
                        setSearch(nameOf(a.studentId));
                      }
                    }}
                  />
                )}
                <SearchInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={tr("Find resident", "निवासी खोजें")}
                />
                {filteredResidents.map((a) => {
                  const obs = data.observations.find(
                    (o) => o.allocationId === a.id && o.session === session,
                  );
                  return (
                    <SurfaceGroup key={a.id}>
                      <View style={{ padding: 16, gap: 8 }}>
                        <AppText variant="bodyMedium">{nameOf(a.studentId)}</AppText>
                        <AppText>{label(obs?.status ?? "UNKNOWN")}</AppText>
                        {can("hostel.mark_attendance") && !obs?.locked && (
                          <SelectInput
                            label={tr("Record observation", "उपस्थिति दर्ज करें")}
                            value={obs?.status ?? ""}
                            options={[
                              "PRESENT",
                              "ABSENT",
                              "ON_LEAVE",
                              "OUTPASS_ACTIVE",
                              "UNKNOWN",
                            ].map((s) => ({ value: s, label: label(s) }))}
                            onSelect={(status) =>
                              setConfirm({
                                path: `${base}/attendance`,
                                body: {
                                  hostelId: activeHostel,
                                  date,
                                  session,
                                  observations: [
                                    {
                                      allocationId: a.id,
                                      status,
                                      expectedVersion: obs?.version ?? 0,
                                      remarks: "",
                                    },
                                  ],
                                  idempotencyKey: createIdempotencyKey("hostel-attendance"),
                                },
                              })
                            }
                          />
                        )}
                      </View>
                    </SurfaceGroup>
                  );
                })}
              </>
            )}
            {tab === "requests" && !kind && (
              <>
                <SectionHeader
                  title={tr("Parent consent & school approval", "अभिभावक सहमति और स्कूल स्वीकृति")}
                />
                {can("hostel.manage_residents") &&
                  actionButton("Request guardian consent", "अभिभावक की सहमति माँगें", () =>
                    open("consent-request"),
                  )}
                {data.leaves.map((l) => (
                  <SurfaceGroup key={l.id}>
                    <View style={{ padding: 16, gap: 8 }}>
                      <AppText variant="bodyMedium">{nameOf(l.studentId)}</AppText>
                      <AppText>
                        {l.reason} · {l.destination}
                      </AppText>
                      <AppText>
                        {l.departureAt} → {l.returnBy}
                      </AppText>
                      <AppText>
                        {label(l.status)} ·{" "}
                        {l.guardianAuthorizedAt
                          ? tr("Guardian consent recorded", "अभिभावक सहमति दर्ज")
                          : tr("Parent consent pending", "अभिभावक सहमति बाकी")}
                      </AppText>
                      {l.status === "PENDING" &&
                        can("hostel.manage_residents") &&
                        actionButton("Review leave", "छुट्टी की समीक्षा", () =>
                          open("leave-decision", l.id),
                        )}
                      {l.status === "APPROVED" &&
                        can("hostel.manage_residents") &&
                        !data.passes.some((p) => p.leaveRequestId === l.id) &&
                        actionButton(
                          "Issue authorized outpass",
                          "स्वीकृत बाहर जाने की अनुमति जारी करें",
                          () => open("issue-pass", l.id),
                        )}
                    </View>
                  </SurfaceGroup>
                ))}
                <SectionHeader title={tr("Student movement register", "विद्यार्थी आवागमन रजिस्टर")} />
                {data.passes.map((p) => (
                  <SurfaceGroup key={p.id}>
                    <View style={{ padding: 16, gap: 8 }}>
                      <AppText>
                        {p.passNumber} · {p.pickupPersonName}
                      </AppText>
                      <AppText>
                        {p.status} · {p.validUntil}
                      </AppText>
                      {p.status === "APPROVED" &&
                        can("hostel.manage_residents") &&
                        actionButton(
                          "Verify guardian & departure",
                          "अभिभावक सत्यापन और प्रस्थान",
                          () => open("release", p.id),
                        )}
                      {p.status === "RELEASED" &&
                        can("hostel.manage_residents") &&
                        actionButton("Confirm physical return", "वास्तविक वापसी की पुष्टि", () =>
                          setConfirm({
                            path: `/api/v1/school/hostel/gate-passes/${p.id}/return`,
                            body: {},
                          }),
                        )}
                    </View>
                  </SurfaceGroup>
                ))}
              </>
            )}
            {(tab === "requests" || tab === "more") && (
              <>
                {!kind ? (
                  <SurfaceGroup>
                    {menu.map((m) => (
                      <ListRow
                        key={m.kind}
                        title={language === "hi" ? m.hi : m.en}
                        onPress={() => {
                          setKind(m.kind);
                          setCursor("");
                        }}
                        showChevron
                      />
                    ))}
                  </SurfaceGroup>
                ) : (
                  <>
                    {actionButton("Back to modules", "विभागों पर वापस जाएँ", () => {
                      setKind("");
                      setCursor("");
                      setStatusFilter("");
                    })}
                    <SectionHeader
                      title={
                        hostelModules.find((m) => m.kind === kind)?.[
                          language === "hi" ? "hi" : "en"
                        ] ?? kind
                      }
                    />
                    {actionButton("Create record", "नया रिकॉर्ड", () =>
                      open("record", undefined, kind),
                    )}
                    <SelectInput
                      label={tr("Status filter", "स्थिति फ़िल्टर")}
                      value={statusFilter}
                      onSelect={(v) => {
                        setStatusFilter(v);
                        setCursor("");
                      }}
                      options={[
                        { value: "", label: tr("All", "सभी") },
                        ...[
                          "SUBMITTED",
                          "ASSIGNED",
                          "IN_PROGRESS",
                          "COMPLETED",
                          "RESOLVED",
                          "PUBLISHED",
                        ].map((s) => ({ value: s, label: label(s) })),
                      ]}
                    />
                    {visibleRecords.length ? (
                      visibleRecords.map((r) => (
                        <SurfaceGroup key={r.id}>
                          <ListRow
                            title={r.title}
                            subtitle={`${label(r.status)} · ${label(r.priority)}${r.dueAt ? " · " + r.dueAt : ""}`}
                            onPress={() => {
                              setSelected(r);
                              setDecision("");
                              setFields({});
                            }}
                            showChevron
                          />
                        </SurfaceGroup>
                      ))
                    ) : (
                      <EmptyState
                        title={tr("No records", "कोई रिकॉर्ड नहीं")}
                        description={tr(
                          "Saved records will appear here.",
                          "सहेजे गए रिकॉर्ड यहाँ दिखाई देंगे।",
                        )}
                      />
                    )}
                    <AppText tone="secondary">
                      {tr("Matching records", "मिलते रिकॉर्ड")}: {data.totalRecords}
                    </AppText>
                    {data.nextCursor &&
                      actionButton("Next page", "अगला पृष्ठ", () => setCursor(data.nextCursor!))}
                    {cursor && actionButton("First page", "पहला पृष्ठ", () => setCursor(""))}
                  </>
                )}
                {tab === "more" && !kind && (
                  <SurfaceGroup>
                    <ListRow
                      title={tr("Reports & analytics", "रिपोर्ट और विश्लेषण")}
                      showChevron
                      onPress={() => setSection(section === "reports" ? "" : "reports")}
                    />
                    {can("hostel.manage_inventory") && (
                      <ListRow
                        title={tr("Central inventory", "केंद्रीय भंडार")}
                        showChevron
                        onPress={() => setSection("inventory")}
                      />
                    )}
                    {can("hostel.view_fees") && (
                      <ListRow
                        title={tr("Hostel fees", "छात्रावास शुल्क")}
                        showChevron
                        onPress={() => setSection("fees")}
                      />
                    )}
                    <ListRow
                      title={tr("My Workspace", "मेरा कार्यस्थल")}
                      showChevron
                      onPress={() => router.push("/(roles)/my-workspace" as never)}
                    />
                    <ListRow
                      title={tr("Notifications", "सूचनाएँ")}
                      showChevron
                      onPress={() => router.push("/(shared)/notifications" as never)}
                    />
                    <ListRow
                      title={tr("Settings", "सेटिंग्स")}
                      showChevron
                      onPress={() => router.push("/(shared)/settings" as never)}
                    />
                    <ListRow
                      title={tr("Change theme", "थीम बदलें")}
                      subtitle={preferences.themeMode}
                      onPress={() =>
                        preferences.setThemeMode(
                          preferences.themeMode === "dark" ? "light" : "dark",
                        )
                      }
                    />
                  </SurfaceGroup>
                )}
                {tab === "more" && !kind && (section === "fees" || section === "inventory") && (
                  <View style={{ gap: spacing.sm }}>
                    <SectionHeader
                      title={
                        section === "fees"
                          ? tr("Hostel and mess fees", "छात्रावास और भोजनालय शुल्क")
                          : tr("Central stock requests", "केंद्रीय भंडार अनुरोध")
                      }
                    />
                    {integrations.isLoading && <ListSkeleton rows={3} />}
                    {integrations.isError && (
                      <ApiQueryErrorState
                        error={integrations.error}
                        onRetry={() => void integrations.refetch()}
                      />
                    )}
                    {integrations.data && section === "fees" && (
                      <SurfaceGroup>
                        {integrations.data.fees.length === 0 ? (
                          <ListRow
                            title={tr(
                              "No hostel or mess fee lines found",
                              "छात्रावास या भोजनालय शुल्क नहीं मिला",
                            )}
                          />
                        ) : (
                          integrations.data.fees.map((fee) => (
                            <ListRow
                              key={fee.id}
                              title={nameOf(fee.studentId) + " · " + fee.category}
                              subtitle={
                                fee.invoiceNumber +
                                " · " +
                                fee.currency +
                                " " +
                                (Number(fee.amountMinor) / 100).toFixed(2) +
                                " · " +
                                fee.invoiceStatus +
                                " · " +
                                fee.dueDate.slice(0, 10)
                              }
                            />
                          ))
                        )}
                      </SurfaceGroup>
                    )}
                    {integrations.data && section === "inventory" && (
                      <>
                        {actionButton("Request central stock", "केंद्रीय भंडार से सामान माँगें", () =>
                          open("stock-request"),
                        )}
                        <SurfaceGroup>
                          {integrations.data.requests.map((request) => (
                            <ListRow
                              key={request.id}
                              title={request.reason}
                              subtitle={label(request.status)}
                            />
                          ))}
                        </SurfaceGroup>
                      </>
                    )}
                  </View>
                )}
                {tab === "more" && section === "reports" && (
                  <SurfaceGroup>
                    <View style={{ padding: 16, gap: 12 }}>
                      <SectionHeader title={tr("Occupancy report", "आवंटन रिपोर्ट")} />
                      {data.rooms.map((r) => (
                        <ListRow
                          key={r.id}
                          title={`${r.buildingName} · ${r.roomNumber}`}
                          subtitle={`${data.beds.filter((b) => b.roomId === r.id && b.status === "OCCUPIED").length} / ${data.beds.filter((b) => b.roomId === r.id).length}`}
                        />
                      ))}
                      <AppText>
                        {tr(
                          "Occupancy = occupied beds divided by all registered beds. Reserved beds are counted separately.",
                          "आवंटन प्रतिशत = आवंटित बिस्तर / सभी पंजीकृत बिस्तर। आरक्षित बिस्तर अलग गिने जाते हैं।",
                        )}
                      </AppText>
                    </View>
                  </SurfaceGroup>
                )}
              </>
            )}
          </>
        ) : null}
      </View>
      <BottomSheet
        visible={!!form}
        title={tr("Hostel workflow", "छात्रावास कार्य")}
        onClose={() => setForm(null)}
      >
        {form?.action === "record" && (
          <>
            {field("title", "Title / visitor name", "शीर्षक / आगंतुक का नाम")}
            {field(
              "description",
              "Description / purpose / food items",
              "विवरण / उद्देश्य / भोजन सामग्री",
              true,
            )}
            {field("category", "Category", "श्रेणी")}
            {select(
              "priority",
              "Priority",
              "प्राथमिकता",
              ["LOW", "NORMAL", "HIGH", "URGENT"].map((s) => ({ value: s, label: label(s) })),
            )}
            {hostelModules.find((m) => m.kind === form.kind)?.student &&
              select("allocationId", "Resident", "निवासी", residentOptions)}
            {hostelModules.find((m) => m.kind === form.kind)?.room &&
              select("roomId", "Room", "कमरा", roomOptions)}
            {field(
              "dueAt",
              "Follow-up / expected checkout (ISO date & time)",
              "अनुवर्ती / अपेक्षित निकास (ISO दिनांक और समय)",
            )}
            {["DUTY", "HANDOVER", "ACTIVITY"].includes(form.kind ?? "") &&
              select(
                "assignedUserId",
                "Assigned / receiving staff",
                "नियुक्त / प्राप्त करने वाला कर्मचारी",
                staffOptions,
              )}
            {["MENU", "MEAL"].includes(form.kind ?? "") && (
              <>
                {field("date", "Date (YYYY-MM-DD)", "दिनांक (YYYY-MM-DD)")}
                {select(
                  "meal",
                  "Meal",
                  "भोजन",
                  ["BREAKFAST", "LUNCH", "EVENING_SNACK", "DINNER", "SPECIAL"].map((s) => ({
                    value: s,
                    label: label(s),
                  })),
                )}
                {form.kind === "MENU" ? (
                  <>
                    {field("servingTime", "Serving time", "भोजन का समय")}
                    {field("allergens", "Approved allergen information", "स्वीकृत एलर्जी जानकारी")}
                  </>
                ) : (
                  <>
                    {field("count", "Meals actually served", "वास्तव में परोसे गए भोजन")}
                    {field("wastageKg", "Recorded wastage (kg)", "दर्ज भोजन अपशिष्ट (किलो)")}
                  </>
                )}
              </>
            )}
            {form.kind === "VISITOR" && field("contact", "Visitor contact", "आगंतुक संपर्क")}
            {form.kind === "DUTY" && (
              <>
                {field("date", "Duty date", "ड्यूटी दिनांक")}
                {select(
                  "shift",
                  "Shift",
                  "पाली",
                  ["MORNING", "EVENING", "NIGHT", "WEEKEND"].map((s) => ({
                    value: s,
                    label: label(s),
                  })),
                )}
              </>
            )}
            {["INSPECTION", "HOUSEKEEPING"].includes(form.kind ?? "") &&
              field("checklist", "Checklist (one item per line)", "जाँच सूची (हर पंक्ति में एक)", true)}
            {form.kind === "COMPLAINT" && (
              <>
                {check("confidential", "Confidential complaint", "गोपनीय शिकायत")}
                {check(
                  "concernsAssignedWarden",
                  "Requires independent review of assigned staff",
                  "नियुक्त कर्मचारी की स्वतंत्र समीक्षा चाहिए",
                )}
              </>
            )}
            {form.kind === "EMERGENCY" && (
              <AppText>
                {tr(
                  "Submitting records an alert. Delivery or dispatch is not confirmed. Follow your school's emergency procedure.",
                  "जमा करने से सूचना दर्ज होगी। पहुँचने या सहायता भेजने की पुष्टि नहीं है। स्कूल की आपातकाल प्रक्रिया का पालन करें।",
                )}
              </AppText>
            )}
          </>
        )}
        {form?.action === "consent-request" && (
          <>
            {select("allocationId", "Resident", "निवासी", residentOptions)}
            {select(
              "guardianRelationshipId",
              "Verified pickup guardian",
              "सत्यापित अभिभावक",
              (data?.guardians ?? [])
                .filter(
                  (guardian) =>
                    guardian.studentId ===
                    residents.find((a) => a.id === fields.allocationId)?.studentId,
                )
                .map((guardian) => ({ value: guardian.id, label: guardian.name })),
            )}
            {field("destination", "Destination", "गंतव्य")}
            {field("reason", "Reason", "कारण")}
            {field("departureAt", "Departure date and time (ISO)", "प्रस्थान दिनांक और समय (ISO)")}
            {field(
              "returnBy",
              "Expected return date and time (ISO)",
              "अपेक्षित वापसी दिनांक और समय (ISO)",
            )}
          </>
        )}
        {form?.action === "stock-request" && (
          <>
            {select("roomId", "Room (optional)", "कमरा (वैकल्पिक)", roomOptions)}
            {select(
              "itemId",
              "Item",
              "सामान",
              (integrations.data?.items ?? []).map((item) => ({
                value: item.id,
                label: item.name + " · " + item.unitCode,
              })),
            )}
            {select(
              "warehouseId",
              "Warehouse",
              "भंडार",
              (integrations.data?.warehouses ?? []).map((warehouse) => ({
                value: warehouse.id,
                label: warehouse.name,
              })),
            )}
            {field("quantity", "Quantity", "मात्रा")}
            {field("reason", "Reason", "कारण")}
          </>
        )}
        {form?.action === "building" && (
          <>
            {field("name", "Building name", "भवन का नाम")}
            {field("code", "Code", "कोड")}
          </>
        )}
        {form?.action === "floor" && (
          <>
            {select(
              "buildingId",
              "Building",
              "भवन",
              (data?.buildings ?? [])
                .filter((b) => b.hostelId === activeHostel)
                .map((b) => ({ value: b.id, label: b.name })),
            )}
            {field("name", "Floor name", "मंजिल का नाम")}
            {field("sortOrder", "Floor number", "मंजिल संख्या")}
          </>
        )}
        {form?.action === "room" && (
          <>
            {select(
              "buildingId",
              "Building",
              "भवन",
              (data?.buildings ?? [])
                .filter((b) => b.hostelId === activeHostel)
                .map((b) => ({ value: b.id, label: b.name })),
            )}
            {select(
              "floorId",
              "Floor",
              "मंजिल",
              (data?.floors ?? [])
                .filter((f) => f.buildingId === fields.buildingId)
                .map((f) => ({ value: f.id, label: f.name })),
            )}
            {field("code", "Room number", "कमरा संख्या")}
            {field("capacity", "Approved capacity", "स्वीकृत क्षमता")}
            {field("bedCodes", "Bed codes separated by commas", "अल्पविराम से अलग बिस्तर कोड")}
          </>
        )}
        {form?.action === "add-bed" && field("code", "Bed code", "बिस्तर कोड")}
        {form?.action === "bed-status" && (
          <>
            {select(
              "bedStatus",
              "Bed status",
              "बिस्तर स्थिति",
              ["AVAILABLE", "RESERVED", "MAINTENANCE", "INACTIVE"].map((s) => ({
                value: s,
                label: label(s),
              })),
            )}
            {field("reason", "Reason", "कारण")}
          </>
        )}
        {form?.action.endsWith("-update") && (
          <>
            {field("name", "Name (optional)", "नाम (वैकल्पिक)")}
            {select(
              "status",
              "Status",
              "स्थिति",
              ["ACTIVE", "MAINTENANCE", "INACTIVE"].map((s) => ({ value: s, label: label(s) })),
            )}
            {field("reason", "Reason", "कारण")}
          </>
        )}
        {form?.action === "allocate" && (
          <>
            <SearchInput
              value={search}
              onChangeText={setSearch}
              placeholder={tr("Search eligible student", "पात्र विद्यार्थी खोजें")}
            />
            {studentsQ.isError && (
              <ApiQueryErrorState
                error={studentsQ.error}
                onRetry={() => void studentsQ.refetch()}
              />
            )}
            {select(
              "studentId",
              "Student",
              "विद्यार्थी",
              (studentsQ.data?.students ?? []).map((s) => ({
                value: s.id,
                label: `${s.displayName} · ${s.admissionNumber}`,
              })),
            )}
            {select("bedId", "Available bed", "उपलब्ध बिस्तर", bedOptions)}
            {field("effectiveFrom", "Start date", "शुरुआती दिनांक")}
            {field("effectiveUntil", "End date (optional)", "अंतिम दिनांक (वैकल्पिक)")}
          </>
        )}
        {form?.action === "check-in" && (
          <>
            {field("guardian", "Accompanying guardian", "साथ आए अभिभावक")}
            {check(
              "documentsVerified",
              "Student identity and documents verified",
              "विद्यार्थी पहचान और दस्तावेज सत्यापित",
            )}
            {check(
              "roomConditionOk",
              "Room condition and physical arrival confirmed",
              "कमरे की स्थिति और वास्तविक आगमन की पुष्टि",
            )}
            {field("remarks", "Acknowledgement remarks", "स्वीकृति टिप्पणी")}
          </>
        )}
        {form?.action === "transfer" && (
          <>
            {select("bedId", "Target available bed", "लक्षित उपलब्ध बिस्तर", bedOptions)}
            {field("reason", "Transfer reason", "स्थानांतरण कारण")}
            {check("temporary", "Temporary accommodation", "अस्थायी आवास")}
            {checks.temporary &&
              field("expectedReturnDate", "Expected return date", "अपेक्षित वापसी दिनांक")}
          </>
        )}
        {form?.action === "checkout" && (
          <>
            {check(
              "roomInspected",
              "Room inspected and physical departure authorized",
              "कमरे का निरीक्षण और वास्तविक प्रस्थान स्वीकृत",
            )}
            {check("bedConditionOk", "Bed condition cleared", "बिस्तर की स्थिति स्वीकृत")}
            {check("keysReturned", "Keys returned", "चाबियाँ वापस मिलीं")}
            {check("itemsReturned", "Issued inventory returned", "जारी सामान वापस मिला")}
            {check("messCleared", "Mess clearance completed", "भोजनालय निकासी पूर्ण")}
            {field("remarks", "Clearance and guardian acknowledgement", "निकासी और अभिभावक स्वीकृति")}
          </>
        )}
        {form?.action === "leave-decision" && (
          <>
            {select(
              "decision",
              "School decision",
              "स्कूल का निर्णय",
              ["APPROVED", "REJECTED"].map((s) => ({ value: s, label: label(s) })),
            )}
            {field("reason", "Decision reason", "निर्णय कारण")}
          </>
        )}
        {form?.action === "issue-pass" && (
          <>
            {field("guardian", "Authorized guardian full name", "अधिकृत अभिभावक का पूरा नाम")}
            {field("reason", "Purpose", "उद्देश्य")}
          </>
        )}
        {form?.action === "release" && (
          <>
            {field("guardian", "Verified collecting person name", "सत्यापित लेने वाले का नाम")}
            {check(
              "identity",
              "I verified approved identity evidence and confirm physical handover",
              "मैंने स्वीकृत पहचान प्रमाण और वास्तविक सुपुर्दगी सत्यापित की",
            )}
          </>
        )}
        {actionButton("Review & save", "समीक्षा करें और सहेजें", () => {
          try {
            submitForm();
          } catch {
            setToast({
              message: tr(
                "Check the date, time and required fields.",
                "दिनांक, समय और आवश्यक जानकारी जाँचें।",
              ),
              tone: "error",
            });
          }
        })}
      </BottomSheet>
      <BottomSheet
        visible={!!selected}
        title={selected?.title ?? ""}
        onClose={() => setSelected(null)}
      >
        {selected && <HostelAttachments key={selected.id} recordId={selected.id} />}
        <AppText>{selected?.payload.request?.description}</AppText>
        <AppText>{label(selected?.status ?? "")}</AppText>
        {data?.events
          .filter((e) => e.recordId === selected?.id)
          .map((e) => (
            <ListRow
              key={e.id}
              title={label(e.action)}
              subtitle={`${e.payload.remarks ?? ""} · ${e.createdAt}`}
            />
          ))}
        <SelectInput
          label={tr("Action", "कार्रवाई")}
          value={decision}
          onSelect={setDecision}
          options={[
            "ACKNOWLEDGE",
            "ASSIGN",
            "START",
            "COMPLETE",
            "RESOLVE",
            "CLOSE",
            "REOPEN",
            "APPROVE",
            "REJECT",
            "PUBLISH",
            "CHECK_IN",
            "CHECK_OUT",
            "ESCALATE",
            "FOLLOW_UP",
            "CLEAR_ROOM",
          ]
            .filter((action) => {
              try {
                if (!selected) return false;
                nextHostelRecordStatus(
                  selected.kind,
                  selected.status,
                  action as Parameters<typeof nextHostelRecordStatus>[2],
                );
                return true;
              } catch {
                return false;
              }
            })
            .map((action) => ({ value: action, label: label(action) }))}
        />
        {decision === "ASSIGN" &&
          select("assignedUserId", "Assign employee", "कर्मचारी नियुक्त करें", staffOptions)}
        {field("remarks", "Action / resolution remarks", "कार्रवाई / समाधान टिप्पणी", true)}
        {decision === "CHECK_IN" &&
          check("visitorIdentity", "Visitor identity verified", "आगंतुक पहचान सत्यापित")}
        {actionButton(
          "Confirm action",
          "कार्रवाई की पुष्टि",
          () =>
            selected &&
            setConfirm({
              path: base,
              patch: true,
              body: {
                id: selected.id,
                expectedVersion: selected.version,
                action: decision,
                remarks: fields.remarks,
                assignedUserId: fields.assignedUserId || undefined,
                identityVerified: !!checks.visitorIdentity,
                idempotencyKey: createIdempotencyKey("hostel-action"),
              },
            }),
        )}
      </BottomSheet>
      {confirm &&
        !confirm.patch &&
        bootstrap?.capabilities.mobilePolicy.offlineDraftsEnabled &&
        (confirm.path.endsWith("/workspace/attendance") ||
          (confirm.path === base &&
            canQueueHostelDraft(String((confirm.body as Record<string, unknown>).kind)))) && (
          <BottomSheet
            visible
            title={tr("Save securely for later", "बाद के लिए सुरक्षित सहेजें")}
            onClose={() => setConfirm(null)}
          >
            <AppText>
              {tr(
                "Save an offline observation, or submit online. Offline drafts never authorize departure.",
                "ऑफलाइन अवलोकन सहेजें, या ऑनलाइन जमा करें। ऑफलाइन मसौदे प्रस्थान की अनुमति नहीं देते।",
              )}
            </AppText>
            <AppButton
              label={tr("Submit online", "ऑनलाइन जमा करें")}
              disabled={mutation.isPending}
              onPress={() => mutation.mutate(confirm)}
            />
            <AppButton
              label={tr("Save offline draft", "ऑफलाइन मसौदा सहेजें")}
              onPress={() => {
                void saveHostelDraft({
                  scope: draftScope,
                  path: confirm.path,
                  body: confirm.body as Record<string, unknown>,
                  savedAt: new Date().toISOString(),
                })
                  .then(() => {
                    setConfirm(null);
                    setForm(null);
                    setDraftRevision((v) => v + 1);
                  })
                  .catch((e) => setToast({ message: toConciseErrorMessage(e), tone: "error" }));
              }}
            />
          </BottomSheet>
        )}
      <ConfirmationDialog
        visible={
          !!confirm &&
          !(
            bootstrap?.capabilities.mobilePolicy.offlineDraftsEnabled &&
            (confirm.path.endsWith("/workspace/attendance") ||
              (confirm.path === base &&
                canQueueHostelDraft(String((confirm.body as Record<string, unknown>).kind))))
          )
        }
        title={tr("Confirm hostel action", "छात्रावास कार्रवाई की पुष्टि")}
        message={tr(
          "Confirm the details and physical observations. This action is recorded with your employee identity.",
          "जानकारी और वास्तविक स्थिति की पुष्टि करें। यह कार्रवाई आपकी कर्मचारी पहचान के साथ दर्ज होगी।",
        )}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm && !mutation.isPending) mutation.mutate(confirm);
        }}
      />
    </RoleWorkspaceShell>
  );
}
