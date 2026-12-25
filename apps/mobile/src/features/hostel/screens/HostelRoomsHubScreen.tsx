import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Building2, Layers } from "lucide-react-native";
import type { HostelWorkspaceData } from "@arclivo/operations/hostel";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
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
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useNetInfo } from "@react-native-community/netinfo";
import { BedStatusBadge, HostelVisualBedGrid, type BedGridItem } from "../HostelBadges";
import {
  useHostelDerived,
  useHostelEndpointMutation,
  useHostelMutation,
  useHostelWorkspace,
} from "../hostel-api";
import { useHostelStrings } from "../hostel-locale";
import { HostelShell } from "../HostelShell";

export type RoomsHubMode = "all" | "buildings" | "floors" | "room-detail";

function bedMatchesFilter(bedStatus: string, filter: string): boolean {
  if (!filter) return true;
  if (filter === "MAINTENANCE") {
    return bedStatus === "MAINTENANCE" || bedStatus === "UNDER_MAINTENANCE";
  }
  if (filter === "INACTIVE") {
    return bedStatus === "INACTIVE" || bedStatus === "OUT_OF_SERVICE";
  }
  return bedStatus === filter;
}

export function HostelRoomsHubScreen({ mode = "all" }: { mode?: RoomsHubMode }) {
  const router = useRouter();
  const params = useLocalSearchParams<{
    hostelId?: string;
    bedStatus?: string;
    buildingId?: string;
    floorId?: string;
    roomId?: string;
  }>();
  const { colors, spacing } = useAppTheme();
  const strings = useHostelStrings();
  const isOnline = useNetInfo().isConnected !== false;

  const [hostelId, setHostelId] = useState(params.hostelId ?? "");
  const [segment, setSegment] = useState<RoomsHubMode>(mode);
  const [buildingFilter, setBuildingFilter] = useState(params.buildingId ?? "");
  const [floorFilter, setFloorFilter] = useState(params.floorId ?? "");
  const [bedStatusFilter, setBedStatusFilter] = useState(params.bedStatus ?? "");
  const [search, setSearch] = useState("");
  const [selectedRoomId] = useState(params.roomId ?? "");
  const [selectedBed, setSelectedBed] = useState<BedGridItem | null>(null);
  const [sheet, setSheet] = useState<null | { action: "building" | "floor" | "room" | "bed" | "reserve" }>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [confirmClearRoom, setConfirmClearRoom] = useState<{ roomId: string; status: string } | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const query = useHostelWorkspace({ hostelId });
  const data = query.data;
  const derived = useHostelDerived(data, hostelId);
  const caps = derived.capabilities;

  const facilityEndpointMut = useHostelEndpointMutation();
  const roomCreateMut = useHostelMutation("/api/v1/school/hostel/rooms");
  const maintMut = useHostelMutation("/api/v1/school/hostel/workspace");

  const filteredFloors = useMemo(
    () => derived.floors.filter((f) => !buildingFilter || f.buildingId === buildingFilter),
    [derived.floors, buildingFilter],
  );

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return derived.rooms.filter((r) => {
      if (buildingFilter && r.buildingId !== buildingFilter) return false;
      if (floorFilter && r.floorId !== floorFilter) return false;
      if (selectedRoomId && segment === "room-detail" && r.id !== selectedRoomId) return false;
      const roomBeds = derived.beds.filter((b) => b.roomId === r.id);
      if (bedStatusFilter && !roomBeds.some((b) => bedMatchesFilter(b.status, bedStatusFilter))) {
        return false;
      }
      if (!q) return true;
      const residentNames = derived.residents
        .filter((res) => res.allocation.roomId === r.id)
        .map((res) => `${res.fullName} ${res.admissionNumber}`.toLowerCase())
        .join(" ");
      return (
        r.roomNumber.toLowerCase().includes(q) ||
        residentNames.includes(q) ||
        roomBeds.some((b) => b.code.toLowerCase().includes(q))
      );
    });
  }, [derived, buildingFilter, floorFilter, bedStatusFilter, search, selectedRoomId, segment]);

  const roomBedItems = (room: HostelWorkspaceData["rooms"][number]): BedGridItem[] =>
    derived.beds
      .filter((b) => b.roomId === room.id && bedMatchesFilter(b.status, bedStatusFilter))
      .map((bed) => {
        const res = derived.residents.find((r) => r.allocation.bedId === bed.id);
        return {
          bed,
          residentName: res?.fullName ?? null,
          allocationDate: res?.allocation.effectiveFrom ?? null,
          expectedCheckout: res?.allocation.effectiveUntil ?? null,
        };
      });

  const submitFacilityAction = (
    subpath: "building" | "floor" | "add-bed" | "bed-status" | "room-update",
    payload: Record<string, unknown>,
    skipIdempotencyKey = true,
  ) => {
    facilityEndpointMut.mutate(
      {
        path: `/api/v1/school/hostel/workspace/${subpath}`,
        payload,
        skipIdempotencyKey,
      },
      {
        onSuccess: () => {
          setSheet(null);
          setSelectedBed(null);
          setFields({});
          setToast({ msg: strings.tr("Saved successfully.", "सफलतापूर्वक सहेजा गया।"), tone: "success" });
        },
        onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
      },
    );
  };

  return (
    <HostelShell
      activeTab="hostel"
      title={
        mode === "buildings"
          ? strings.modules.buildings
          : mode === "floors"
            ? strings.modules.floors
            : mode === "room-detail"
              ? strings.tr("Room & Bed Details", "कमरा व बिस्तर विवरण")
              : strings.modules.rooms
      }
      data={data}
      selectedHostelId={derived.activeHostelId}
      onSelectHostelId={setHostelId}
      showBack={mode !== "all"}
      isOffline={!isOnline}
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <Toast message={toast?.msg ?? null} tone={toast?.tone ?? "info"} onDismiss={() => setToast(null)} />

      {query.isLoading && !data ? (
        <ListSkeleton rows={5} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data ? null : (
        <View style={{ gap: spacing.md }}>
          {mode === "all" ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {[
                { key: "all", label: strings.modules.rooms },
                { key: "buildings", label: strings.modules.buildings },
                { key: "floors", label: strings.modules.floors },
              ].map((chip) => (
                <FilterChip
                  key={chip.key}
                  label={chip.label}
                  selected={segment === chip.key}
                  onPress={() => setSegment(chip.key as RoomsHubMode)}
                />
              ))}
              {caps.canAllocate ? (
                <FilterChip
                  label={strings.modules.allocate}
                  selected={false}
                  onPress={() => router.push("/(roles)/hostel-allocate" as never)}
                />
              ) : null}
              {caps.canViewHostel ? (
                <FilterChip
                  label={strings.modules.students}
                  selected={false}
                  onPress={() => router.push("/(roles)/hostel-students" as never)}
                />
              ) : null}
            </View>
          ) : null}

          {segment === "buildings" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={`${strings.modules.buildings} (${derived.buildings.length})`}
                actionLabel={caps.canManageRooms ? `+ ${strings.tr("Add Building", "नया भवन")}` : undefined}
                onActionPress={
                  caps.canManageRooms
                    ? () => {
                        setFields({ code: "", name: "" });
                        setSheet({ action: "building" });
                      }
                    : undefined
                }
              />
              {derived.buildings.length === 0 ? (
                <EmptyState
                  icon={<Building2 size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  title={strings.tr("No buildings added yet", "अभी कोई भवन नहीं जोड़ा गया")}
                />
              ) : (
                <SurfaceGroup>
                  {derived.buildings.map((b, idx, arr) => {
                    const bFloors = derived.floors.filter((f) => f.buildingId === b.id);
                    const bRooms = derived.rooms.filter((r) => r.buildingId === b.id);
                    const bBeds = derived.beds.filter((bed) => bRooms.some((r) => r.id === bed.roomId));
                    const bOcc = bBeds.filter((bed) => bed.status === "OCCUPIED").length;
                    return (
                      <ListRow
                        key={b.id}
                        title={`${b.name} (${b.code})`}
                        subtitle={`${bFloors.length} ${strings.modules.floors} · ${bRooms.length} ${strings.tr("Rooms", "कमरे")} · ${bOcc}/${bBeds.length} ${strings.tr("Occupied", "आवंटित")}`}
                        leading={<Building2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                        trailing={
                          <AppButton
                            compact
                            variant="secondary"
                            label={strings.modules.floors}
                            onPress={() => {
                              setBuildingFilter(b.id);
                              setSegment("floors");
                            }}
                          />
                        }
                        showDivider={idx < arr.length - 1}
                      />
                    );
                  })}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          {segment === "floors" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={`${strings.modules.floors} (${filteredFloors.length})`}
                actionLabel={
                  caps.canManageRooms && derived.buildings.length > 0
                    ? `+ ${strings.tr("Add Floor", "नई मंजिल")}`
                    : undefined
                }
                onActionPress={
                  caps.canManageRooms && derived.buildings.length > 0
                    ? () => {
                        setFields({
                          buildingId: buildingFilter || derived.buildings[0]?.id || "",
                          name: "",
                          level: "1",
                        });
                        setSheet({ action: "floor" });
                      }
                    : undefined
                }
              />
              {filteredFloors.length === 0 ? (
                <EmptyState
                  icon={<Layers size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  title={strings.tr("No floors configured", "कोई मंजिल दर्ज नहीं")}
                />
              ) : (
                <SurfaceGroup>
                  {filteredFloors.map((f, idx, arr) => {
                    const b = derived.buildings.find((x) => x.id === f.buildingId);
                    const fRooms = derived.rooms.filter((r) => r.floorId === f.id);
                    const fBeds = derived.beds.filter((bed) => fRooms.some((r) => r.id === bed.roomId));
                    const fOcc = fBeds.filter((bed) => bed.status === "OCCUPIED").length;
                    return (
                      <ListRow
                        key={f.id}
                        title={`${f.name} · ${b?.name ?? ""}`}
                        subtitle={`${fRooms.length} ${strings.tr("Rooms", "कमरे")} · ${fOcc}/${fBeds.length} ${strings.tr("Beds", "बिस्तर")}`}
                        trailing={
                          <View style={{ flexDirection: "row", gap: 6 }}>
                            <AppButton
                              compact
                              variant="secondary"
                              label={strings.tr("Rooms", "कमरे")}
                              onPress={() => {
                                setFloorFilter(f.id);
                                setSegment("all");
                              }}
                            />
                            {caps.canMarkAttendance ? (
                              <AppButton
                                compact
                                variant="ghost"
                                label={strings.tr("Roll Call", "हाजिरी")}
                                onPress={() =>
                                  router.push(
                                    `/(roles)/hostel-night-rollcall?floorId=${encodeURIComponent(f.id)}` as never,
                                  )
                                }
                              />
                            ) : null}
                          </View>
                        }
                        showDivider={idx < arr.length - 1}
                      />
                    );
                  })}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          {segment === "all" || segment === "room-detail" ? (
            <View style={{ gap: spacing.sm }}>
              <SearchInput
                value={search}
                onChangeText={setSearch}
                placeholder={strings.tr("Search room, bed code, or student...", "कमरा, बिस्तर या विद्यार्थी खोजें...")}
              />

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {["", "AVAILABLE", "OCCUPIED", "RESERVED", "MAINTENANCE", "INACTIVE"].map((st) => (
                  <FilterChip
                    key={st || "ALL"}
                    label={
                      st
                        ? strings.bedStatus[st as keyof typeof strings.bedStatus]
                        : strings.tr("All Beds", "सभी बिस्तर")
                    }
                    selected={bedStatusFilter === st}
                    onPress={() => setBedStatusFilter(st)}
                  />
                ))}
              </View>

              {derived.buildings.length > 0 ? (
                <SelectInput
                  label={strings.tr("Filter by building", "भवन चुनें")}
                  value={buildingFilter}
                  options={[
                    { label: strings.tr("All buildings", "सभी भवन"), value: "" },
                    ...derived.buildings.map((b) => ({ label: `${b.name} (${b.code})`, value: b.id })),
                  ]}
                  onSelect={(v) => {
                    setBuildingFilter(v);
                    setFloorFilter("");
                  }}
                />
              ) : null}

              <SectionHeader
                title={`${strings.modules.rooms} (${filteredRooms.length})`}
                actionLabel={caps.canManageRooms ? `+ ${strings.tr("Create Room", "नया कमरा")}` : undefined}
                onActionPress={
                  caps.canManageRooms
                    ? () => {
                        setFields({
                          roomNumber: "",
                          capacity: "2",
                          bedCodes: "B01, B02",
                          roomType: "DOUBLE_SHARING",
                          buildingId: buildingFilter || derived.buildings[0]?.id || "",
                          floorId: floorFilter || filteredFloors[0]?.id || "",
                        });
                        setSheet({ action: "room" });
                      }
                    : undefined
                }
              />

              {filteredRooms.length === 0 ? (
                <EmptyState
                  title={strings.tr("No matching rooms", "कोई कमरा नहीं मिला")}
                  description={strings.tr("Adjust filters or add a new hostel room.", "फ़िल्टर बदलें या नया कमरा जोड़ें।")}
                />
              ) : (
                filteredRooms.map((room) => {
                  const b = derived.buildings.find((x) => x.id === room.buildingId);
                  const f = derived.floors.find((x) => x.id === room.floorId);
                  const items = roomBedItems(room);
                  const occupied = items.filter((i) => i.bed.status === "OCCUPIED").length;
                  const roomUnderMaint =
                    room.status === "MAINTENANCE" || room.status === "UNDER_MAINTENANCE";
                  const roomClosed = room.status === "CLOSED" || room.status === "INACTIVE";
                  return (
                    <SurfaceGroup key={room.id}>
                      <View style={{ padding: spacing.md, gap: spacing.sm }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                          <View style={{ flex: 1 }}>
                            <AppText variant="sectionTitle">
                              {strings.tr("Room", "कमरा")} {room.roomNumber}
                            </AppText>
                            <AppText variant="micro" tone="secondary">
                              {[b?.name, f?.name, `${occupied}/${room.approvedOccupancy} ${strings.tr("occupied", "आवंटित")}`]
                                .filter(Boolean)
                                .join(" · ")}
                            </AppText>
                          </View>
                          <BedStatusBadge
                            status={
                              roomUnderMaint
                                ? "UNDER_MAINTENANCE"
                                : roomClosed
                                  ? "INACTIVE"
                                  : occupied >= room.approvedOccupancy
                                    ? "OCCUPIED"
                                    : "AVAILABLE"
                            }
                            compact
                          />
                        </View>

                        <HostelVisualBedGrid
                          items={items}
                          onSelectBed={(bedItem) => setSelectedBed(bedItem)}
                        />

                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                          {caps.canManageRooms ? (
                            <AppButton
                              compact
                              variant="secondary"
                              label={`+ ${strings.tr("Add Bed", "बिस्तर जोड़ें")}`}
                              onPress={() => {
                                setFields({ roomId: room.id, code: "" });
                                setSheet({ action: "bed" });
                              }}
                            />
                          ) : null}
                          {caps.canInspectMaintenance && room.status === "ACTIVE" ? (
                            <AppButton
                              compact
                              variant="outline"
                              label={strings.tr("Maintenance", "रखरखाव")}
                              onPress={() =>
                                setConfirmClearRoom({ roomId: room.id, status: "MAINTENANCE" })
                              }
                            />
                          ) : caps.canInspectMaintenance && !roomClosed ? (
                            <AppButton
                              compact
                              variant="primary"
                              label={strings.tr("Clear Room Ready", "कमरा तैयार करें")}
                              onPress={() =>
                                setConfirmClearRoom({ roomId: room.id, status: "ACTIVE" })
                              }
                            />
                          ) : null}
                        </View>
                      </View>
                    </SurfaceGroup>
                  );
                })
              )}
            </View>
          ) : null}
        </View>
      )}

      <BottomSheet
        visible={Boolean(selectedBed) && !sheet}
        title={`${strings.tr("Bed", "बिस्तर")} ${selectedBed?.bed.code ?? ""}`}
        onClose={() => setSelectedBed(null)}
      >
        {selectedBed ? (
          <View style={{ gap: spacing.sm }}>
            <BedStatusBadge status={selectedBed.bed.status} />
            {selectedBed.residentName ? (
              <AppText variant="bodyMedium">
                {strings.tr("Resident", "निवासी")}: {selectedBed.residentName}
              </AppText>
            ) : null}
            {selectedBed.bed.status === "AVAILABLE" && caps.canAllocate ? (
              <AppButton
                label={strings.tr("Allocate Student to This Bed", "इस बिस्तर पर आवंटन करें")}
                onPress={() => {
                  const bedId = selectedBed.bed.id;
                  const roomId = selectedBed.bed.roomId;
                  setSelectedBed(null);
                  router.push(
                    `/(roles)/hostel-allocate?roomId=${encodeURIComponent(roomId)}&bedId=${encodeURIComponent(bedId)}` as never,
                  );
                }}
              />
            ) : null}
            {selectedBed.bed.status === "AVAILABLE" && caps.canManageRooms ? (
              <AppButton
                variant="secondary"
                label={strings.tr("Reserve Bed", "बिस्तर आरक्षित करें")}
                onPress={() => {
                  setFields({ bedId: selectedBed.bed.id, notes: "" });
                  setSheet({ action: "reserve" });
                }}
              />
            ) : null}
            {selectedBed.bed.status === "RESERVED" && caps.canManageRooms ? (
              <AppButton
                variant="secondary"
                label={strings.tr("Release Reservation", "आरक्षण मुक्त करें")}
                onPress={() =>
                  submitFacilityAction("bed-status", {
                    bedId: selectedBed.bed.id,
                    status: "AVAILABLE",
                    reason: "Reservation released by warden",
                  })
                }
              />
            ) : null}
            {selectedBed.bed.status === "OCCUPIED" && caps.canTransfer ? (
              <AppButton
                variant="secondary"
                label={strings.modules.transfers}
                onPress={() => {
                  setSelectedBed(null);
                  router.push("/(roles)/hostel-transfers" as never);
                }}
              />
            ) : null}
            {selectedBed.bed.status !== "OCCUPIED" && caps.canInspectMaintenance ? (
              <AppButton
                variant="outline"
                label={
                  selectedBed.bed.status === "MAINTENANCE" ||
                  selectedBed.bed.status === "UNDER_MAINTENANCE"
                    ? strings.tr("Mark Bed Available", "बिस्तर उपलब्ध करें")
                    : strings.tr("Mark Bed Under Maintenance", "बिस्तर रखरखाव में डालें")
                }
                onPress={() => {
                  const isUnderMaint =
                    selectedBed.bed.status === "MAINTENANCE" ||
                    selectedBed.bed.status === "UNDER_MAINTENANCE";
                  if (!isUnderMaint) {
                    maintMut.mutate({
                      hostelId: derived.activeHostelId,
                      roomId: selectedBed.bed.roomId,
                      kind: "MAINTENANCE",
                      title: `Bed ${selectedBed.bed.code} repair required`,
                      description: `Bed ${selectedBed.bed.code} marked under maintenance by warden`,
                      priority: "HIGH",
                    });
                  }
                  submitFacilityAction("bed-status", {
                    bedId: selectedBed.bed.id,
                    status: isUnderMaint ? "AVAILABLE" : "MAINTENANCE",
                    reason: isUnderMaint
                      ? "Maintenance completed and bed verified"
                      : "Marked under maintenance by warden",
                  });
                }}
              />
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={Boolean(sheet)}
        title={
          sheet?.action === "building"
            ? strings.tr("Add Building", "नया भवन जोड़ें")
            : sheet?.action === "floor"
              ? strings.tr("Add Floor", "नई मंजिल जोड़ें")
              : sheet?.action === "room"
                ? strings.tr("Create Room", "नया कमरा बनाएँ")
                : sheet?.action === "bed"
                  ? strings.tr("Add Bed", "नया बिस्तर जोड़ें")
                  : strings.tr("Reserve Bed", "बिस्तर आरक्षित करें")
        }
        onClose={() => setSheet(null)}
      >
        {sheet?.action === "building" ? (
          <>
            <TextInputField
              label={strings.tr("Building code", "भवन कोड")}
              required
              value={fields.code ?? ""}
              onChangeText={(v) => setFields((f) => ({ ...f, code: v }))}
            />
            <TextInputField
              label={strings.tr("Building name", "भवन का नाम")}
              required
              value={fields.name ?? ""}
              onChangeText={(v) => setFields((f) => ({ ...f, name: v }))}
            />
            <AppButton
              label={strings.actions.save}
              loading={facilityEndpointMut.isPending}
              onPress={() =>
                submitFacilityAction("building", {
                  hostelId: derived.activeHostelId,
                  code: (fields.code ?? "").trim(),
                  name: (fields.name ?? "").trim(),
                })
              }
            />
          </>
        ) : null}

        {sheet?.action === "floor" ? (
          <>
            <SelectInput
              label={strings.tr("Building", "भवन")}
              value={fields.buildingId ?? ""}
              options={derived.buildings.map((b) => ({ label: b.name, value: b.id }))}
              onSelect={(v) => setFields((f) => ({ ...f, buildingId: v }))}
            />
            <TextInputField
              label={strings.tr("Floor name", "मंजिल का नाम")}
              required
              value={fields.name ?? ""}
              onChangeText={(v) => setFields((f) => ({ ...f, name: v }))}
            />
            <TextInputField
              label={strings.tr("Floor order", "मंजिल क्रम")}
              keyboardType="numeric"
              value={fields.level ?? "1"}
              onChangeText={(v) => setFields((f) => ({ ...f, level: v }))}
            />
            <AppButton
              label={strings.actions.save}
              loading={facilityEndpointMut.isPending}
              onPress={() =>
                submitFacilityAction("floor", {
                  hostelId: derived.activeHostelId,
                  buildingId: fields.buildingId ?? "",
                  name: (fields.name ?? "").trim(),
                  sortOrder: Number(fields.level || 1),
                })
              }
            />
          </>
        ) : null}

        {sheet?.action === "room" ? (
          <>
            {derived.buildings.length > 0 ? (
              <SelectInput
                label={strings.tr("Building", "भवन")}
                value={fields.buildingId ?? ""}
                options={derived.buildings.map((b) => ({ label: b.name, value: b.id }))}
                onSelect={(v) => setFields((f) => ({ ...f, buildingId: v, floorId: "" }))}
              />
            ) : null}
            {derived.floors.filter((fl) => !fields.buildingId || fl.buildingId === fields.buildingId).length > 0 ? (
              <SelectInput
                label={strings.tr("Floor (optional)", "मंजिल (वैकल्पिक)")}
                value={fields.floorId ?? ""}
                options={derived.floors
                  .filter((fl) => !fields.buildingId || fl.buildingId === fields.buildingId)
                  .map((fl) => ({ label: fl.name, value: fl.id }))}
                onSelect={(v) => setFields((f) => ({ ...f, floorId: v }))}
              />
            ) : null}
            <TextInputField
              label={strings.tr("Room number", "कमरा नंबर")}
              required
              value={fields.roomNumber ?? ""}
              onChangeText={(v) => setFields((f) => ({ ...f, roomNumber: v }))}
            />
            <TextInputField
              label={strings.tr("Capacity (beds)", "क्षमता (बिस्तर)")}
              required
              keyboardType="numeric"
              value={fields.capacity ?? "2"}
              onChangeText={(v) => {
                const cap = Math.max(1, Math.min(100, Number(v) || 1));
                const autoCodes = Array.from({ length: cap }, (_, i) => `B${String(i + 1).padStart(2, "0")}`).join(", ");
                setFields((f) => ({ ...f, capacity: v, bedCodes: autoCodes }));
              }}
            />
            <TextInputField
              label={strings.tr("Bed codes (comma separated)", "बिस्तर कोड (कॉमा से अलग)")}
              required
              value={fields.bedCodes ?? "B01, B02"}
              onChangeText={(v) => setFields((f) => ({ ...f, bedCodes: v }))}
            />
            <SelectInput
              label={strings.tr("Room type", "कमरा प्रकार")}
              value={fields.roomType ?? "DOUBLE_SHARING"}
              options={[
                { label: strings.tr("Single room", "एकल कमरा"), value: "SINGLE" },
                { label: strings.tr("Double sharing", "दो बिस्तर"), value: "DOUBLE_SHARING" },
                { label: strings.tr("Triple sharing", "तीन बिस्तर"), value: "TRIPLE_SHARING" },
                { label: strings.tr("Dormitory", "शयनकक्ष"), value: "DORMITORY" },
                { label: strings.tr("Special accommodation", "विशेष आवास"), value: "SPECIAL_ACCOMMODATION" },
              ]}
              onSelect={(v) => setFields((f) => ({ ...f, roomType: v }))}
            />
            <AppButton
              label={strings.actions.save}
              loading={roomCreateMut.isPending}
              onPress={() => {
                const cap = Math.max(1, Number(fields.capacity || 2));
                const parsedCodes = String(fields.bedCodes ?? "")
                  .split(/[\n,]+/)
                  .map((s) => s.trim())
                  .filter(Boolean);
                const bedCodes =
                  parsedCodes.length === cap
                    ? parsedCodes
                    : Array.from({ length: cap }, (_, i) => `B${String(i + 1).padStart(2, "0")}`);
                const pickedBuilding = derived.buildings.find((b) => b.id === fields.buildingId);
                const pickedFloor = derived.floors.find((fl) => fl.id === fields.floorId);
                roomCreateMut.mutate(
                  {
                    hostelId: derived.activeHostelId,
                    buildingId: fields.buildingId || undefined,
                    floorId: fields.floorId || undefined,
                    buildingName: pickedBuilding?.name ?? "Main Building",
                    floor: pickedFloor?.name || undefined,
                    code: (fields.roomNumber ?? "").trim(),
                    capacity: cap,
                    bedCodes,
                    roomType: fields.roomType || "DOUBLE_SHARING",
                  },
                  {
                    onSuccess: () => {
                      setSheet(null);
                      setToast({ msg: strings.tr("Room created.", "कमरा बनाया गया।"), tone: "success" });
                    },
                    onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                  },
                );
              }}
            />
          </>
        ) : null}

        {sheet?.action === "bed" ? (
          <>
            <TextInputField
              label={strings.tr("Bed code", "बिस्तर कोड")}
              required
              value={fields.code ?? ""}
              onChangeText={(v) => setFields((f) => ({ ...f, code: v }))}
              placeholder="B1"
            />
            <AppButton
              label={strings.actions.save}
              loading={facilityEndpointMut.isPending}
              onPress={() =>
                submitFacilityAction("add-bed", {
                  roomId: fields.roomId ?? "",
                  code: (fields.code ?? "").trim(),
                })
              }
            />
          </>
        ) : null}

        {sheet?.action === "reserve" ? (
          <>
            <TextInputField
              label={strings.tr("Reservation reason", "आरक्षण कारण")}
              required
              value={fields.notes ?? ""}
              onChangeText={(v) => setFields((f) => ({ ...f, notes: v }))}
              placeholder={strings.tr("Reserved for incoming resident", "नए विद्यार्थी हेतु आरक्षित")}
            />
            <AppButton
              label={strings.tr("Confirm reservation", "आरक्षण पुष्ट करें")}
              loading={facilityEndpointMut.isPending}
              onPress={() =>
                submitFacilityAction("bed-status", {
                  bedId: fields.bedId ?? "",
                  status: "RESERVED",
                  reason: (fields.notes ?? "").trim() || "Reserved by warden",
                })
              }
            />
          </>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmClearRoom)}
        title={
          confirmClearRoom?.status === "ACTIVE"
            ? strings.tr("Authorized Room Clearance", "अधिकृत कमरा स्वीकृति")
            : strings.tr("Mark Room Under Maintenance", "कमरा रखरखाव में डालें")
        }
        message={
          confirmClearRoom?.status === "ACTIVE"
            ? strings.tr(
                "Confirm maintenance/cleaning is complete and this room is safe for resident occupancy?",
                "क्या आप पुष्टि करते हैं कि रखरखाव/सफाई पूर्ण हो चुकी है और यह कमरा रहने के लिए तैयार है?",
              )
            : strings.tr(
                "Prevent new student allocations while this room is under maintenance?",
                "क्या इस कमरे के रखरखाव के दौरान नया आवंटन रोक दिया जाए?",
              )
        }
        confirmLabel={strings.actions.confirm}
        busy={facilityEndpointMut.isPending}
        onCancel={() => setConfirmClearRoom(null)}
        onConfirm={() => {
          if (!confirmClearRoom) return;
          submitFacilityAction("room-update", {
            id: confirmClearRoom.roomId,
            status: confirmClearRoom.status,
            reason:
              confirmClearRoom.status === "ACTIVE"
                ? "Maintenance completed and room cleared for occupancy"
                : "Room marked under maintenance",
          });
          setConfirmClearRoom(null);
        }}
      />
    </HostelShell>
  );
}
