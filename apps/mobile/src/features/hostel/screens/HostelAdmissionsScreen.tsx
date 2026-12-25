import React, { useMemo, useState } from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Users } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  Avatar,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  SearchInput,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useNetInfo } from "@react-native-community/netinfo";
import { useAuthStore } from "@/stores/auth.store";
import {
  useEligibleHostelStudents,
  useHostelDerived,
  useHostelIntegrations,
  useHostelMutation,
  useHostelWorkspace,
} from "../hostel-api";
import { useHostelStrings } from "../hostel-locale";
import { StudentPresenceBadge } from "../HostelBadges";
import { HostelShell } from "../HostelShell";

export type AdmissionsScreenMode = "allocate" | "transfers" | "students" | "profile";

export function HostelAdmissionsScreen({ mode = "students" }: { mode?: AdmissionsScreenMode }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ roomId?: string; bedId?: string; studentId?: string }>();
  const { colors, spacing } = useAppTheme();
  const strings = useHostelStrings();
  const isOnline = useNetInfo().isConnected !== false;
  const currentSessionId = useAuthStore((s) => s.bootstrap?.academicSession?.currentSession?.id ?? "");

  const [hostelId, setHostelId] = useState("");
  const [search, setSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState(params.studentId ?? "");
  const [profileTab, setProfileTab] = useState("OVERVIEW");

  // Allocation & Check-In state
  const [allocStudentId, setAllocStudentId] = useState("");
  const [allocBuildingId, setAllocBuildingId] = useState("");
  const [allocRoomId, setAllocRoomId] = useState(params.roomId ?? "");
  const [allocBedId, setAllocBedId] = useState(params.bedId ?? "");
  const [allocFromDate, setAllocFromDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [allocUntilDate, setAllocUntilDate] = useState("");

  // Transfer & Checkout state
  const [transferAllocId, setTransferAllocId] = useState("");
  const [transferTargetRoomId, setTransferTargetRoomId] = useState("");
  const [transferTargetBedId, setTransferTargetBedId] = useState("");
  const [transferKind, setTransferKind] = useState("ROOM_CHANGE");
  const [transferTemporary, setTransferTemporary] = useState(false);
  const [transferReturnDate, setTransferReturnDate] = useState(() =>
    new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
  );
  const [transferReason, setTransferReason] = useState("");
  const [confirmCheckInAlloc, setConfirmCheckInAlloc] = useState<string | null>(null);
  const [checkoutAllocId, setCheckoutAllocId] = useState<string | null>(null);
  const [checkoutChecks, setCheckoutChecks] = useState({
    bedConditionOk: true,
    keysReturned: true,
    itemsReturned: true,
    messCleared: true,
  });
  const [checkoutRemarks, setCheckoutRemarks] = useState("");
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const query = useHostelWorkspace({ hostelId });
  const data = query.data;
  const derived = useHostelDerived(data, hostelId);
  const caps = derived.capabilities;
  const eligibleQ = useEligibleHostelStudents(studentSearch, mode === "allocate");
  const integrationsQ = useHostelIntegrations(derived.activeHostelId, mode === "allocate" || mode === "profile");

  const allocateMut = useHostelMutation("/api/v1/school/hostel/allocations");
  const checkInMut = useHostelMutation("/api/v1/school/hostel/workspace/check-in");
  const checkoutMut = useHostelMutation("/api/v1/school/hostel/workspace/checkout");
  const transferMut = useHostelMutation("/api/v1/school/hostel/workspace/transfer");
  const transferReturnMut = useHostelMutation("/api/v1/school/hostel/workspace/transfer-return");

  const selectedEligibleStudent = useMemo(
    () => (eligibleQ.data ?? []).find((st) => st.id === allocStudentId) ?? null,
    [eligibleQ.data, allocStudentId],
  );

  const availableRooms = useMemo(
    () =>
      derived.rooms.filter(
        (r) =>
          r.status === "ACTIVE" &&
          (!allocBuildingId || r.buildingId === allocBuildingId) &&
          derived.beds.some((b) => b.roomId === r.id && b.status === "AVAILABLE"),
      ),
    [derived.rooms, derived.beds, allocBuildingId],
  );
  const availableBedsForRoom = useMemo(
    () =>
      derived.beds.filter((b) => b.roomId === allocRoomId && b.status === "AVAILABLE"),
    [derived.beds, allocRoomId],
  );
  const transferTargetBeds = useMemo(
    () =>
      derived.beds.filter(
        (b) => (!transferTargetRoomId || b.roomId === transferTargetRoomId) && b.status === "AVAILABLE",
      ),
    [derived.beds, transferTargetRoomId],
  );

  const activeTemporaryTransfers = useMemo(
    () =>
      (data?.records ?? []).filter(
        (r) =>
          r.kind === "TRANSFER" &&
          r.status === "COMPLETED" &&
          Boolean((r.payload as { request?: { isTemporary?: boolean } })?.request?.isTemporary),
      ),
    [data?.records],
  );

  const filteredResidents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return derived.residents;
    return derived.residents.filter((r) => {
      const guardianPhones = r.guardians.map((g) => g.phone ?? "").join(" ");
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.admissionNumber.toLowerCase().includes(q) ||
        (r.room?.roomNumber ?? "").toLowerCase().includes(q) ||
        (r.bed?.code ?? "").toLowerCase().includes(q) ||
        (r.building?.name ?? "").toLowerCase().includes(q) ||
        guardianPhones.includes(q)
      );
    });
  }, [derived.residents, search]);

  const activeResident = useMemo(
    () => derived.residents.find((r) => r.allocation.studentId === selectedStudentId) ?? null,
    [derived.residents, selectedStudentId],
  );

  return (
    <HostelShell
      activeTab="hostel"
      title={
        mode === "allocate"
          ? strings.modules.allocate
          : mode === "transfers"
            ? strings.modules.transfers
            : mode === "profile"
              ? strings.tr("Student Hostel Profile", "विद्यार्थी प्रोफ़ाइल")
              : strings.modules.students
      }
      data={data}
      selectedHostelId={derived.activeHostelId}
      onSelectHostelId={setHostelId}
      showBack
      isOffline={!isOnline}
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <Toast message={toast?.msg ?? null} tone={toast?.tone ?? "info"} onDismiss={() => setToast(null)} />

      {query.isLoading && !data ? (
        <ListSkeleton rows={5} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data ? null : mode === "allocate" ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title={strings.tr("New Student Hostel Allocation", "नया विद्यार्थी छात्रावास आवंटन")} />
          <SearchInput
            value={studentSearch}
            onChangeText={setStudentSearch}
            placeholder={strings.tr("Search eligible student by name or adm #...", "नाम या प्रवेश संख्या से खोजें...")}
          />
          <SurfaceGroup>
            <View style={{ padding: spacing.md, gap: spacing.md }}>
              <SelectInput
                label={strings.tr("Select eligible student", "पात्र विद्यार्थी चुनें")}
                value={allocStudentId}
                options={(eligibleQ.data ?? []).map((st) => ({
                  label: `${st.preferredDisplayName} (${st.admissionNumber})`,
                  subtitle: [st.enrollment?.className, st.enrollment?.sectionName].filter(Boolean).join(" "),
                  value: st.id,
                }))}
                onSelect={setAllocStudentId}
              />
              {derived.buildings.length > 0 ? (
                <SelectInput
                  label={strings.tr("Select building", "भवन चुनें")}
                  value={allocBuildingId}
                  options={derived.buildings.map((b) => ({ label: `${b.name} (${b.code})`, value: b.id }))}
                  onSelect={(b) => {
                    setAllocBuildingId(b);
                    setAllocRoomId("");
                    setAllocBedId("");
                  }}
                />
              ) : null}
              <SelectInput
                label={strings.tr("Select available room", "उपलब्ध कमरा चुनें")}
                value={allocRoomId}
                options={availableRooms.map((r) => ({ label: `Room ${r.roomNumber}`, value: r.id }))}
                onSelect={(r) => {
                  setAllocRoomId(r);
                  setAllocBedId("");
                }}
              />
              <SelectInput
                label={strings.tr("Select available bed", "उपलब्ध बिस्तर चुनें")}
                value={allocBedId}
                options={availableBedsForRoom.map((b) => ({ label: `Bed ${b.code}`, value: b.id }))}
                onSelect={setAllocBedId}
              />
              <TextInputField
                label={strings.tr("Allocation start date (YYYY-MM-DD)", "प्रारंभ तिथि")}
                value={allocFromDate}
                onChangeText={setAllocFromDate}
              />
              <TextInputField
                label={strings.tr("Expected end date (optional YYYY-MM-DD)", "अपेक्षित समाप्ति तिथि")}
                value={allocUntilDate}
                onChangeText={setAllocUntilDate}
              />
              {(integrationsQ.data?.fees ?? []).length > 0 ? (
                <AppText variant="micro" tone="secondary">
                  {strings.tr("Configured hostel fee records", "उपलब्ध छात्रावास शुल्क रिकॉर्ड")}:{" "}
                  {integrationsQ.data!.fees.slice(0, 3).map((f) => f.category).join(", ")}
                </AppText>
              ) : null}
              <AppButton
                label={strings.tr("Confirm Student Allocation", "आवंटन सुरक्षित करें")}
                disabled={!allocStudentId || !allocRoomId || !allocBedId || !caps.canAllocate}
                loading={allocateMut.isPending}
                onPress={() => {
                  const academicSessionId =
                    selectedEligibleStudent?.enrollment?.academicSessionId ||
                    derived.allocations[0]?.academicSessionId ||
                    currentSessionId;
                  if (!academicSessionId) {
                    setToast({
                      msg: strings.tr("Active academic session required for this student.", "सक्रिय शैक्षणिक सत्र आवश्यक है।"),
                      tone: "error",
                    });
                    return;
                  }
                  allocateMut.mutate(
                    {
                      studentId: allocStudentId,
                      bedId: allocBedId,
                      academicSessionId,
                      effectiveFrom: allocFromDate.trim(),
                      ...(allocUntilDate.trim() ? { effectiveUntil: allocUntilDate.trim() } : {}),
                    },
                    {
                      onSuccess: () => {
                        setAllocStudentId("");
                        setAllocBedId("");
                        setToast({
                          msg: strings.tr(
                            "Allocation saved. Complete physical check-in when student arrives.",
                            "आवंटन सुरक्षित हो गया। विद्यार्थी के आने पर भौतिक चेक-इन दर्ज करें।",
                          ),
                          tone: "success",
                        });
                      },
                      onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                    },
                  );
                }}
              />
            </View>
          </SurfaceGroup>

          <SectionHeader title={strings.tr("Pending Physical Check-In", "भौतिक चेक-इन प्रतीक्षित")} />
          <SurfaceGroup>
            {derived.residents.filter((r) => !r.allocation.checkedIn).length === 0 ? (
              <ListRow title={strings.tr("All allocated residents are checked in.", "सभी आवंटित विद्यार्थी चेक-इन हो चुके हैं।")} showDivider={false} />
            ) : (
              derived.residents
                .filter((r) => !r.allocation.checkedIn)
                .map((r, idx, arr) => (
                  <ListRow
                    key={r.allocation.id}
                    title={r.fullName}
                    subtitle={`Room ${r.room?.roomNumber ?? "-"} · Bed ${r.bed?.code ?? "-"}`}
                    trailing={
                      <AppButton
                        compact
                        variant="secondary"
                        label={strings.tr("Check In", "चेक-इन")}
                        onPress={() => setConfirmCheckInAlloc(r.allocation.id)}
                      />
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))
            )}
          </SurfaceGroup>
        </View>
      ) : mode === "transfers" ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title={strings.modules.transfers} />
          <SurfaceGroup>
            <View style={{ padding: spacing.md, gap: spacing.md }}>
              <SelectInput
                label={strings.tr("Select resident", "निवासी चुनें")}
                value={transferAllocId}
                options={derived.residents.map((r) => ({
                  label: `${r.fullName} (Room ${r.room?.roomNumber ?? "-"} · Bed ${r.bed?.code ?? "-"})`,
                  value: r.allocation.id,
                }))}
                onSelect={setTransferAllocId}
              />
              <SelectInput
                label={strings.tr("Transfer type", "स्थानांतरण प्रकार")}
                value={transferKind}
                options={[
                  { label: strings.tr("Bed change", "बिस्तर परिवर्तन"), value: "BED_CHANGE" },
                  { label: strings.tr("Room change", "कमरा परिवर्तन"), value: "ROOM_CHANGE" },
                  { label: strings.tr("Floor change", "मंजिल परिवर्तन"), value: "FLOOR_CHANGE" },
                  { label: strings.tr("Building change", "भवन परिवर्तन"), value: "BUILDING_CHANGE" },
                  { label: strings.tr("Temporary accommodation", "अस्थायी आवास"), value: "TEMPORARY_ACCOMMODATION" },
                  { label: strings.tr("Maintenance transfer", "रखरखाव स्थानांतरण"), value: "MAINTENANCE_TRANSFER" },
                ]}
                onSelect={(v) => {
                  setTransferKind(v);
                  if (v === "TEMPORARY_ACCOMMODATION") setTransferTemporary(true);
                }}
              />
              <FilterChip
                label={
                  transferTemporary
                    ? strings.tr("Temporary transfer (keep permanent bed)", "अस्थायी स्थानांतरण")
                    : strings.tr("Permanent room transfer", "स्थायी स्थानांतरण")
                }
                selected={transferTemporary}
                onPress={() => setTransferTemporary((v) => !v)}
              />
              {transferTemporary ? (
                <TextInputField
                  label={strings.tr("Expected return date (YYYY-MM-DD)", "अपेक्षित वापसी तिथि")}
                  required
                  value={transferReturnDate}
                  onChangeText={setTransferReturnDate}
                />
              ) : null}
              <SelectInput
                label={strings.tr("Target room", "नया कमरा")}
                value={transferTargetRoomId}
                options={availableRooms.map((r) => ({ label: `Room ${r.roomNumber}`, value: r.id }))}
                onSelect={(r) => {
                  setTransferTargetRoomId(r);
                  setTransferTargetBedId("");
                }}
              />
              <SelectInput
                label={strings.tr("Target available bed", "नया उपलब्ध बिस्तर")}
                value={transferTargetBedId}
                options={transferTargetBeds.map((b) => ({ label: `Bed ${b.code}`, value: b.id }))}
                onSelect={setTransferTargetBedId}
              />
              <TextInputField
                label={strings.tr("Transfer reason", "स्थानांतरण का कारण")}
                required
                value={transferReason}
                onChangeText={setTransferReason}
              />
              <AppButton
                label={strings.tr("Execute Transfer", "स्थानांतरण लागू करें")}
                disabled={!transferAllocId || !transferTargetBedId || transferReason.trim().length < 3 || !caps.canTransfer}
                loading={transferMut.isPending}
                onPress={() => {
                  transferMut.mutate(
                    {
                      allocationId: transferAllocId,
                      targetBedId: transferTargetBedId,
                      category: transferKind,
                      isTemporary: transferTemporary,
                      effectiveDate: new Date().toISOString().slice(0, 10),
                      expectedReturnDate: transferTemporary ? transferReturnDate.trim() : null,
                      reason: `${transferKind}: ${transferReason.trim()}`,
                    },
                    {
                      onSuccess: () => {
                        setTransferAllocId("");
                        setTransferTargetBedId("");
                        setTransferReason("");
                        setToast({ msg: strings.tr("Transfer completed.", "स्थानांतरण पूर्ण हुआ।"), tone: "success" });
                      },
                      onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                    },
                  );
                }}
              />
            </View>
          </SurfaceGroup>

          {activeTemporaryTransfers.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <SectionHeader title={strings.tr("Active Temporary Transfers", "सक्रिय अस्थायी स्थानांतरण")} />
              <SurfaceGroup>
                {activeTemporaryTransfers.map((trRec, idx, arr) => {
                  const res = derived.residents.find((r) => r.allocation.id === trRec.allocationId);
                  return (
                    <ListRow
                      key={trRec.id}
                      title={res?.fullName ?? trRec.title}
                      subtitle={trRec.createdAt.slice(0, 10)}
                      trailing={
                        <AppButton
                          compact
                          variant="secondary"
                          label={strings.tr("Restore Bed", "मूल बिस्तर बहाल")}
                          loading={transferReturnMut.isPending}
                          onPress={() =>
                            transferReturnMut.mutate(
                              { recordId: trRec.id },
                              {
                                onSuccess: () =>
                                  setToast({ msg: strings.tr("Permanent bed restored.", "स्थायी बिस्तर बहाल हुआ।"), tone: "success" }),
                                onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                              },
                            )
                          }
                        />
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  );
                })}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          <SearchInput
            value={search}
            onChangeText={setSearch}
            placeholder={strings.tr("Search student, adm #, room, bed, or guardian phone...", "विद्यार्थी, प्रवेश सं., कमरा या फोन खोजें...")}
          />
          <SectionHeader
            title={`${strings.modules.students} (${filteredResidents.length})`}
            actionLabel={caps.canAllocate ? `+ ${strings.modules.allocate}` : undefined}
            onActionPress={caps.canAllocate ? () => router.push("/(roles)/hostel-allocate" as never) : undefined}
          />
          {filteredResidents.length === 0 ? (
            <EmptyState
              icon={<Users size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              title={strings.tr("No residents matched", "कोई निवासी नहीं मिला")}
            />
          ) : (
            <SurfaceGroup>
              {filteredResidents.map((res, idx, arr) => (
                <ListRow
                  key={res.allocation.id}
                  title={res.fullName}
                  subtitle={`${res.admissionNumber}${res.className ? ` · ${res.className}` : ""} · Room ${res.room?.roomNumber ?? "-"} / Bed ${res.bed?.code ?? "-"}`}
                  leading={<Avatar name={res.fullName} size={36} />}
                  trailing={<StudentPresenceBadge presence={res.presence} />}
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => {
                    setSelectedStudentId(res.allocation.studentId);
                    setProfileTab("OVERVIEW");
                  }}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      )}

      {/* Student Hostel Profile Sheet */}
      <BottomSheet
        visible={Boolean(activeResident)}
        title={activeResident?.fullName ?? ""}
        onClose={() => setSelectedStudentId("")}
      >
        {activeResident ? (
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <Avatar name={activeResident.fullName} size={46} />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="bodyMedium">{activeResident.fullName}</AppText>
                <AppText variant="micro" tone="secondary">
                  {activeResident.admissionNumber}
                  {activeResident.className ? ` · ${activeResident.className}` : ""}
                  {activeResident.sectionName ? ` ${activeResident.sectionName}` : ""}
                </AppText>
                <StudentPresenceBadge presence={activeResident.presence} />
              </View>
            </View>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {[
                { key: "OVERVIEW", label: strings.tr("Overview", "सारांश") },
                { key: "GUARDIANS", label: strings.tr("Guardians", "अभिभावक") },
                { key: "MOVEMENT", label: strings.tr("Leaves & Passes", "छुट्टी / पास") },
                { key: "RECORDS", label: strings.tr("Welfare & Disc.", "कल्याण / अनुशासन") },
                ...(caps.canViewFees ? [{ key: "FEES", label: strings.modules.fees }] : []),
              ].map((t) => (
                <FilterChip
                  key={t.key}
                  label={t.label}
                  selected={profileTab === t.key}
                  onPress={() => setProfileTab(t.key)}
                />
              ))}
            </View>

            {profileTab === "OVERVIEW" ? (
              <SurfaceGroup>
                <ListRow
                  title={strings.tr("Room & Bed", "कमरा व बिस्तर")}
                  subtitle={`${activeResident.building?.name ?? "Building"} · Room ${activeResident.room?.roomNumber ?? "-"} · Bed ${activeResident.bed?.code ?? "-"}`}
                />
                <ListRow
                  title={strings.tr("Check-in status", "चेक-इन स्थिति")}
                  trailing={
                    <StatusIndicator
                      label={activeResident.allocation.checkedIn ? strings.tr("Checked In", "चेक-इन पूर्ण") : strings.tr("Pending", "प्रतीक्षित")}
                      tone={activeResident.allocation.checkedIn ? "success" : "warning"}
                    />
                  }
                  showDivider={false}
                />
              </SurfaceGroup>
            ) : null}

            {profileTab === "GUARDIANS" ? (
              activeResident.guardians.length === 0 ? (
                <AppText variant="meta" tone="secondary">
                  {strings.tr("No authorized guardians on file.", "कोई अधिकृत अभिभावक दर्ज नहीं।")}
                </AppText>
              ) : (
                <SurfaceGroup>
                  {activeResident.guardians.map((g, idx, arr) => (
                    <ListRow
                      key={g.relationshipId}
                      title={`${g.fullName} (${g.relationshipType})`}
                      subtitle={g.isAuthorizedPickup ? strings.tr("Authorized pickup", "पिकअप अधिकृत") : strings.tr("Contact only", "केवल संपर्क")}
                      trailing={
                        g.phone ? (
                          <AppButton
                            compact
                            variant="secondary"
                            label={strings.tr("Call", "कॉल")}
                            onPress={() => void Linking.openURL(`tel:${g.phone}`)}
                          />
                        ) : undefined
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              )
            ) : null}

            {profileTab === "MOVEMENT" ? (
              <SurfaceGroup>
                {data?.leaves
                  .filter((l) => l.studentId === activeResident.allocation.studentId)
                  .slice(0, 6)
                  .map((l, idx, arr) => (
                    <ListRow
                      key={l.id}
                      title={l.destination}
                      subtitle={`${l.departureAt.slice(0, 10)} → ${l.returnBy.slice(0, 10)}`}
                      trailing={<StatusIndicator label={l.status} tone="info" showIcon={false} />}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
              </SurfaceGroup>
            ) : null}

            {profileTab === "RECORDS" ? (
              <SurfaceGroup>
                {data?.records
                  .filter(
                    (r) =>
                      r.studentId === activeResident.allocation.studentId &&
                      (caps.canManageSensitive || !r.confidential),
                  )
                  .slice(0, 8)
                  .map((r, idx, arr) => (
                    <ListRow
                      key={r.id}
                      title={`${r.kind}: ${r.title}`}
                      subtitle={r.createdAt.slice(0, 10)}
                      trailing={<StatusIndicator label={r.status} tone="neutral" showIcon={false} />}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
              </SurfaceGroup>
            ) : null}

            {profileTab === "FEES" && caps.canViewFees ? (
              <SurfaceGroup>
                {(integrationsQ.data?.fees ?? [])
                  .filter((inv) => inv.studentId === activeResident.allocation.studentId)
                  .map((inv, idx, arr) => (
                    <ListRow
                      key={inv.id}
                      title={`${inv.invoiceNumber} (${inv.category})`}
                      subtitle={`Due ${inv.dueDate.slice(0, 10)} · Amount ${inv.amountMinor} ${inv.currency}`}
                      trailing={<StatusIndicator label={inv.invoiceStatus} tone={inv.invoiceStatus === "PAID" ? "success" : "warning"} showIcon={false} />}
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
              </SurfaceGroup>
            ) : null}

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {!activeResident.allocation.checkedIn && caps.canApproveLeave ? (
                <AppButton
                  compact
                  label={strings.tr("Physical Check-In", "भौतिक चेक-इन")}
                  onPress={() => setConfirmCheckInAlloc(activeResident.allocation.id)}
                />
              ) : null}
              {caps.canTransfer ? (
                <AppButton
                  compact
                  variant="secondary"
                  label={strings.modules.transfers}
                  onPress={() => {
                    setTransferAllocId(activeResident.allocation.id);
                    setSelectedStudentId("");
                    router.push("/(roles)/hostel-transfers" as never);
                  }}
                />
              ) : null}
              {caps.canApproveLeave ? (
                <AppButton
                  compact
                  variant="outline"
                  label={strings.modules.checkout}
                  onPress={() => {
                    setCheckoutChecks({
                      bedConditionOk: true,
                      keysReturned: true,
                      itemsReturned: true,
                      messCleared: true,
                    });
                    setCheckoutRemarks("");
                    setCheckoutAllocId(activeResident.allocation.id);
                  }}
                />
              ) : null}
            </View>
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmCheckInAlloc)}
        title={strings.tr("Confirm Physical Hostel Check-In", "भौतिक छात्रावास चेक-इन पुष्टि")}
        message={strings.tr(
          "Confirm student identity, room/bed condition, and document checklist are verified for arrival?",
          "क्या विद्यार्थी की पहचान, कमरा/बिस्तर स्थिति और दस्तावेज़ जाँच पूर्ण हो चुकी है?",
        )}
        confirmLabel={strings.tr("Complete Check-In", "चेक-इन पूर्ण करें")}
        busy={checkInMut.isPending}
        onCancel={() => setConfirmCheckInAlloc(null)}
        onConfirm={() => {
          if (!confirmCheckInAlloc) return;
          checkInMut.mutate(
            {
              allocationId: confirmCheckInAlloc,
              documentsVerified: true,
              roomConditionOk: true,
              issuedItems: [],
              remarks: "Resident identity and room handover verified on arrival",
            },
            {
              onSuccess: () => {
                setConfirmCheckInAlloc(null);
                setToast({ msg: strings.tr("Physical check-in recorded.", "चेक-इन दर्ज हो गया।"), tone: "success" });
              },
              onError: (err) => {
                setConfirmCheckInAlloc(null);
                setToast({ msg: toConciseErrorMessage(err), tone: "error" });
              },
            },
          );
        }}
      />

      {/* Explicit Clearance Checklist Sheet for Checkout */}
      <BottomSheet
        visible={Boolean(checkoutAllocId)}
        title={strings.tr("Permanent Hostel Checkout & Clearance", "स्थायी निकासी व क्लीयरेंस")}
        onClose={() => setCheckoutAllocId(null)}
      >
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            <FilterChip
              label={strings.tr("Bed condition OK", "बिस्तर स्थिति ठीक")}
              selected={checkoutChecks.bedConditionOk}
              onPress={() => setCheckoutChecks((c) => ({ ...c, bedConditionOk: !c.bedConditionOk }))}
            />
            <FilterChip
              label={strings.tr("Keys returned", "चाबी वापस")}
              selected={checkoutChecks.keysReturned}
              onPress={() => setCheckoutChecks((c) => ({ ...c, keysReturned: !c.keysReturned }))}
            />
            <FilterChip
              label={strings.tr("Issued items returned", "सामग्री वापस")}
              selected={checkoutChecks.itemsReturned}
              onPress={() => setCheckoutChecks((c) => ({ ...c, itemsReturned: !c.itemsReturned }))}
            />
            <FilterChip
              label={strings.tr("Mess cleared", "मेस क्लीयरेंस")}
              selected={checkoutChecks.messCleared}
              onPress={() => setCheckoutChecks((c) => ({ ...c, messCleared: !c.messCleared }))}
            />
          </View>
          <TextInputField
            label={strings.tr("Clearance remarks", "निकासी टिप्पणी")}
            value={checkoutRemarks}
            onChangeText={setCheckoutRemarks}
          />
          <AppButton
            label={strings.tr("Confirm Checkout", "निकासी पूर्ण करें")}
            loading={checkoutMut.isPending}
            disabled={
              !checkoutChecks.bedConditionOk ||
              !checkoutChecks.keysReturned ||
              !checkoutChecks.itemsReturned ||
              !checkoutChecks.messCleared
            }
            onPress={() => {
              if (!checkoutAllocId) return;
              checkoutMut.mutate(
                {
                  allocationId: checkoutAllocId,
                  category: "HOSTEL_WITHDRAWAL",
                  roomInspected: true,
                  bedConditionOk: checkoutChecks.bedConditionOk,
                  keysReturned: checkoutChecks.keysReturned,
                  itemsReturned: checkoutChecks.itemsReturned,
                  messCleared: checkoutChecks.messCleared,
                  accountsCleared: false,
                  remarks: checkoutRemarks.trim() || "Clearance checklist verified; bed released",
                },
                {
                  onSuccess: () => {
                    setCheckoutAllocId(null);
                    setSelectedStudentId("");
                    setToast({
                      msg: strings.tr("Hostel checkout completed and bed released.", "निकासी पूर्ण हुई और बिस्तर मुक्त हुआ।"),
                      tone: "success",
                    });
                  },
                  onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                },
              );
            }}
          />
        </View>
      </BottomSheet>
    </HostelShell>
  );
}
