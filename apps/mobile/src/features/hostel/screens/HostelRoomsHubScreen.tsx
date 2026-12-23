import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Building2, Layers, Plus, Wrench } from "lucide-react-native";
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
  StatusIndicator,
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
  useHostelMutation,
  useHostelWorkspace,
} from "../hostel-api";
import { useHostelStrings } from "../hostel-locale";
import { HostelShell } from "../HostelShell";

export type RoomsHubMode = "all" | "buildings" | "floors" | "room-detail";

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
  const [selectedRoomId, setSelectedRoomId] = useState(params.roomId ?? "");
  const [selectedBed, setSelectedBed] = useState<BedGridItem | null>(null);
  const [sheet, setSheet] = useState<null | { action: "building" | "floor" | "room" | "bed" | "reserve" }>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [confirmClearRoom, setConfirmClearRoom] = useState<{ roomId: string; status: string } | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const query = useHostelWorkspace({ hostelId });
  const data = query.data;
  const derived = useHostelDerived(data, hostelId);
  const caps = derived.capabilities;

  const facilityMut = useHostelMutation("/api/v1/school/hostel/workspace/facilities");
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
      if (bedStatusFilter && !roomBeds.some((b) => b.status === bedStatusFilter)) return false;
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
      .filter((b) => b.roomId === room.id && (!bedStatusFilter || b.status === bedStatusFilter))
      .map((bed) => {
        const res = derived.residents.find((r) => r.allocation.bedId === bed.id);
        return {
          bed,
          residentName: res?.fullName ?? null,
          allocationDate: res?.allocation.effectiveFrom ?? null,
          expectedCheckout: res?.allocation.effectiveUntil ?? null,
        };
      });

  const submitFacilityAction = (action: string, payload: Record<string, unknown>) => {
    facilityMut.mutate(
      { action, hostelId: derived.activeHostelId, ...payload },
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
          {/* Sub-module switch */}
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

          {/* BUILDINGS VIEW */}
          {segment === "buildings" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={`${strings.modules.buildings} (${derived.buildings.length})`}
                actionLabel={caps.canManageRooms ? `+ ${strings.tr("Add Building", "नया भवन")}` : undefined}
                onActionPress={
                  caps.canManageRooms
                    ? () => {
                        setFields({ code: "", name: "", floorCount: "2" });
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

          {/* FLOORS VIEW */}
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

          {/* ROOMS & VISUAL BEDS VIEW */}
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
                          <BedStatusBadge status={room.status === "MAINTENANCE" ? "MAINTENANCE" : occupied >= room.approvedOccupancy ? "OCCUPIED" : "AVAILABLE"} compact />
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
                          {caps.canInspectMaintenance && room.status !== "MAINTENANCE" ? (
                            <AppButton
                              compact
                              variant="outline"
                              label={strings.tr("Maintenance", "रखरखाव")}
                              onPress={() =>
                                setConfirmClearRoom({ roomId: room.id, status: "MAINTENANCE" })
                              }
                            />
                          ) : caps.canInspectMaintenance && room.status === "MAINTENANCE" ? (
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

      {/* Bed Action Bottom Sheet */}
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
                  setFields({ bedId: selectedBed.bed.id, expiresOn: "", notes: "" });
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
                  selectedBed.bed.status === "MAINTENANCE"
                    ? strings.tr("Mark Bed Available", "बिस्तर उपलब्ध करें")
                    : strings.tr("Mark Bed Under Maintenance", "बिस्तर रखरखाव में डालें")
                }
                onPress={() => {
                  if (selectedBed.bed.status !== "MAINTENANCE") {
                    maintMut.mutate({
                      hostelId: derived.activeHostelId,
                      roomId: selectedBed.bed.roomId,
                      kind: "MAINTENANCE",
                      title: `Bed ${selectedBed.bed.code} repair required`,
                      priority: "HIGH",
                    });
                  }
                  submitFacilityAction("bed-status", {
                    bedId: selectedBed.bed.id,
                    status: selectedBed.bed.status === "MAINTENANCE" ? "AVAILABLE" : "MAINTENANCE",
                  });
                }}
              />
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      {/* Facility Creation Bottom Sheet */}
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
            <TextInputField
              label={strings.tr("Floors count", "मंजिलों की संख्या")}
              value={fields.floorCount ?? "2"}
              keyboardType="numeric"
              onChangeText={(v) => setFields((f) => ({ ...f, floorCount: v }))}
            />
            <AppButton
              label={strings.actions.save}
              loading={facilityMut.isPending}
              onPress={() =>
                submitFacilityAction("building", {
                  code: fields.code ?? "",
                  name: fields.name ?? "",
                  floorCount: Number(fields.floorCount || 1),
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
              label={strings.tr("Floor level", "मंजिल संख्या")}
              keyboardType="numeric"
              value={fields.level ?? "1"}
              onChangeText={(v) => setFields((f) => ({ ...f, level: v }))}
            />
            <AppButton
              label={strings.actions.save}
              loading={facilityMut.isPending}
              onPress={() =>
                submitFacilityAction("floor", {
                  buildingId: fields.buildingId ?? "",
                  name: fields.name ?? "",
                  level: Number(fields.level || 1),
                })
              }
            />
          </>
        ) : null}

        {sheet?.action === "room" ? (
          <>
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
              onChangeText={(v) => setFields((f) => ({ ...f, capacity: v }))}
            />
            <SelectInput
              label={strings.tr("Room type", "कमरा प्रकार")}
              value={fields.roomType ?? "DOUBLE_SHARING"}
              options={[
                { label: strings.tr("Single room", "एकल कमरा"), value: "SINGLE" },
                { label: strings.tr("Double sharing", "दो बिस्तर"), value: "DOUBLE_SHARING" },
                { label: strings.tr("Triple sharing", "तीन बिस्तर"), value: "TRIPLE_SHARING" },
                { label: strings.tr("Dormitory", "शयनकक्ष"), value: "DORMITORY" },
                { label: strings.tr("Special accommodation", "विशेष आवास"), value: "SPECIAL" },
              ]}
              onSelect={(v) => setFields((f) => ({ ...f, roomType: v }))}
            />
            <AppButton
              label={strings.actions.save}
              loading={roomCreateMut.isPending}
              onPress={() => {
                roomCreateMut.mutate(
                  {
                    hostelId: derived.activeHostelId,
                    buildingId: fields.buildingId || undefined,
                    floorId: fields.floorId || undefined,
                    roomNumber: fields.roomNumber ?? "",
                    capacity: Number(fields.capacity || 2),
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
              loading={facilityMut.isPending}
              onPress={() =>
                submitFacilityAction("bed", {
                  roomId: fields.roomId ?? "",
                  code: fields.code ?? "",
                })
              }
            />
          </>
        ) : null}

        {sheet?.action === "reserve" ? (
          <>
            <TextInputField
              label={strings.tr("Reservation expiry (YYYY-MM-DD)", "आरक्षण समाप्ति तिथि")}
              required
              value={fields.expiresOn ?? new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)}
              onChangeText={(v) => setFields((f) => ({ ...f, expiresOn: v }))}
            />
            <TextInputField
              label={strings.tr("Remarks", "टिप्पणी")}
              value={fields.notes ?? ""}
              onChangeText={(v) => setFields((f) => ({ ...f, notes: v }))}
            />
            <AppButton
              label={strings.tr("Confirm reservation", "आरक्षण पुष्ट करें")}
              loading={facilityMut.isPending}
              onPress={() =>
                submitFacilityAction("bed-status", {
                  bedId: fields.bedId ?? "",
                  status: "RESERVED",
                  reservedUntil: fields.expiresOn || new Date(Date.now() + 7 * 86_400_000).toISOString(),
                  notes: fields.notes ?? "",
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
        busy={facilityMut.isPending}
        onCancel={() => setConfirmClearRoom(null)}
        onConfirm={() => {
          if (!confirmClearRoom) return;
          submitFacilityAction("room-status", {
            roomId: confirmClearRoom.roomId,
            status: confirmClearRoom.status,
          });
          setConfirmClearRoom(null);
        }}
      />
    </HostelShell>
  );
}
