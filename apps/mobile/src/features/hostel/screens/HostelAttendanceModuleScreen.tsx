import React, { useMemo, useState } from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Phone, QrCode } from "lucide-react-native";
import { computeNightRollCallSummary } from "@arclivo/operations/hostel";
import { useQueryClient } from "@tanstack/react-query";
import {
  ApiQueryErrorState,
  AppButton,
  AppText,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  ProgressBar,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useNetInfo } from "@react-native-community/netinfo";
import { useAuthStore } from "@/stores/auth.store";
import {
  invalidateHostelQueries,
  useHostelDerived,
  useHostelEndpointMutation,
  useHostelMutation,
  useHostelWorkspace,
} from "../hostel-api";
import { useHostelStrings } from "../hostel-locale";
import { StudentPresenceBadge } from "../HostelBadges";
import { saveHostelDraft } from "../hostel-offline";
import { HostelOfflinePanel } from "../HostelOfflinePanel";
import { HostelScanner } from "../HostelScanner";
import { HostelShell } from "../HostelShell";

export type AttendanceModuleMode = "daily" | "night-rollcall" | "qr" | "exceptions";

const SESSION_OPTIONS = [
  "MORNING",
  "AFTERNOON",
  "EVENING",
  "NIGHT",
  "STUDY",
  "SPECIAL",
] as const;

export function HostelAttendanceModuleScreen({
  mode = "daily",
}: {
  mode?: AttendanceModuleMode;
}) {
  const router = useRouter();
  const params = useLocalSearchParams<{ floorId?: string; roomId?: string }>();
  const qc = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const strings = useHostelStrings();
  const isOnline = useNetInfo().isConnected !== false;
  const bootstrap = useAuthStore((s) => s.bootstrap);

  const [hostelId, setHostelId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [session, setSession] = useState<string>(mode === "night-rollcall" ? "NIGHT" : "MORNING");
  const [floorFilter, setFloorFilter] = useState(params.floorId ?? "");
  const [roomFilter, setRoomFilter] = useState(params.roomId ?? "");
  const [pendingOnly, setPendingOnly] = useState(false);
  const [roomStepIdx, setRoomStepIdx] = useState(0);
  const [draftRevision, setDraftRevision] = useState(0);
  const [draftStatuses, setDraftStatuses] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);

  const draftScope = [
    bootstrap?.school.id ?? "",
    bootstrap?.user.id ?? "",
    bootstrap?.branch.currentBranch?.id ?? "",
  ].join(":");

  const query = useHostelWorkspace({ hostelId, date, session });
  const data = query.data;
  const derived = useHostelDerived(data, hostelId);

  const attendanceMut = useHostelMutation("/api/v1/school/hostel/workspace/attendance");
  const recordMut = useHostelMutation("/api/v1/school/hostel/workspace");
  const endpointMut = useHostelEndpointMutation();

  const effectiveStatus = (allocationId: string) =>
    draftStatuses[allocationId] ??
    data?.observations.find((o) => o.allocationId === allocationId)?.status ??
    "";

  const filteredResidents = useMemo(
    () =>
      derived.residents.filter((r) => {
        if (floorFilter && r.room?.floorId !== floorFilter) return false;
        if (roomFilter && r.allocation.roomId !== roomFilter) return false;
        if (pendingOnly && effectiveStatus(r.allocation.id)) return false;
        return true;
      }),
    [derived.residents, floorFilter, roomFilter, pendingOnly, draftStatuses, data?.observations],
  );

  const rollCallSummary = useMemo(() => {
    if (!data) return null;
    const attendanceByAllocationId: Record<string, string | undefined> = {};
    for (const o of data.observations) attendanceByAllocationId[o.allocationId] = o.status;
    for (const [k, v] of Object.entries(draftStatuses)) attendanceByAllocationId[k] = v;
    const activeLeaveAllocationIds = new Set(
      data.leaves.filter((l) => l.status === "APPROVED").map((l) => l.allocationId),
    );
    const releasedLeaveIds = new Set(
      data.passes.filter((p) => p.status === "RELEASED").map((p) => p.leaveRequestId),
    );
    const activeOutpassAllocationIds = new Set(
      data.leaves.filter((l) => releasedLeaveIds.has(l.id)).map((l) => l.allocationId),
    );
    return computeNightRollCallSummary({
      rooms: derived.rooms.map((r) => ({
        id: r.id,
        residentAllocationIds: derived.allocations
          .filter((a) => a.roomId === r.id)
          .map((a) => a.id),
      })),
      attendanceByAllocationId,
      activeLeaveAllocationIds,
      activeOutpassAllocationIds,
    });
  }, [data, derived.rooms, derived.allocations, draftStatuses]);

  const activeRooms = useMemo(() => {
    return derived.rooms.filter(
      (r) =>
        (!floorFilter || r.floorId === floorFilter) &&
        derived.allocations.some((a) => a.roomId === r.id),
    );
  }, [derived.rooms, derived.allocations, floorFilter]);

  const currentStepperRoom = activeRooms[roomStepIdx] ?? activeRooms[0] ?? null;

  const submitAttendance = async () => {
    const entries = Object.entries(draftStatuses);
    if (!entries.length || !derived.activeHostelId) {
      setToast({
        msg: strings.tr("Select attendance status for at least one resident.", "कम से कम एक विद्यार्थी की उपस्थिति चुनें।"),
        tone: "error",
      });
      return;
    }
    const observations = entries.map(([allocationId, status]) => ({
      allocationId,
      status,
      expectedVersion:
        data?.observations.find((o) => o.allocationId === allocationId)?.version ?? 0,
    }));
    const payload = {
      hostelId: derived.activeHostelId,
      date,
      session,
      observations,
    };

    if (!isOnline) {
      try {
        await saveHostelDraft({
          scope: draftScope,
          path: "/api/v1/school/hostel/workspace/attendance",
          body: { ...payload, idempotencyKey: `draft:${Date.now()}` },
          savedAt: new Date().toISOString(),
        });
        setDraftStatuses({});
        setDraftRevision((r) => r + 1);
        setToast({
          msg: strings.tr("Saved locally to protected offline queue.", "सुरक्षित ऑफलाइन कतार में सहेजा गया।"),
          tone: "success",
        });
      } catch (err) {
        setToast({ msg: toConciseErrorMessage(err), tone: "error" });
      }
      return;
    }

    attendanceMut.mutate(payload, {
      onSuccess: () => {
        setDraftStatuses({});
        setToast({ msg: strings.tr("Attendance saved.", "उपस्थिति दर्ज की गई।"), tone: "success" });
      },
      onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
    });
  };

  const sessionLocked = Boolean(data?.observations.some((o) => o.locked));

  const overduePasses = useMemo(() => {
    const now = new Date();
    return (data?.passes ?? []).filter(
      (p) => p.status === "RELEASED" && new Date(p.validUntil) < now,
    );
  }, [data?.passes]);

  const unrecordedResidents = useMemo(
    () => derived.residents.filter((r) => !effectiveStatus(r.allocation.id)),
    [derived.residents, draftStatuses, data?.observations],
  );

  return (
    <HostelShell
      activeTab="attendance"
      title={
        mode === "night-rollcall"
          ? strings.modules.nightRollCall
          : mode === "qr"
            ? strings.modules.qrScan
            : mode === "exceptions"
              ? strings.modules.exceptions
              : strings.tabs.attendance
      }
      data={data}
      selectedHostelId={derived.activeHostelId}
      onSelectHostelId={setHostelId}
      showBack={mode !== "daily"}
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
          <HostelOfflinePanel
            scope={draftScope}
            revision={draftRevision}
            onSynced={() => invalidateHostelQueries(qc)}
          />

          {/* Navigation shortcuts across attendance views */}
          {mode === "daily" ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              <FilterChip
                label={strings.modules.nightRollCall}
                selected={false}
                onPress={() => router.push("/(roles)/hostel-night-rollcall" as never)}
              />
              <FilterChip
                label={strings.modules.qrScan}
                selected={false}
                onPress={() => router.push("/(roles)/hostel-qr-scan" as never)}
              />
              <FilterChip
                label={`${strings.modules.exceptions} (${overduePasses.length + unrecordedResidents.length})`}
                selected={false}
                onPress={() => router.push("/(roles)/hostel-exceptions" as never)}
              />
            </View>
          ) : null}

          {/* QR SCANNER VIEW */}
          {mode === "qr" ? (
            <View style={{ gap: spacing.md }}>
              <HostelScanner
                hostelId={derived.activeHostelId}
                sessionClosed={sessionLocked}
                recordedAllocationIds={data.observations.map((o) => o.allocationId)}
                onResident={(allocationId, info) => {
                  setDraftStatuses((prev) => ({ ...prev, [allocationId]: "PRESENT" }));
                  setToast({
                    msg: `${info?.studentName ?? strings.tr("Resident", "निवासी")} ${strings.tr("marked present in draft. Confirm below to save.", "ड्राफ्ट में उपस्थित। सहेजने हेतु नीचे पुष्टि करें।")}`,
                    tone: "success",
                  });
                }}
                onManualLookup={() => router.push("/(roles)/hostel-attendance" as never)}
              />
              {Object.keys(draftStatuses).length > 0 ? (
                <AppButton
                  label={`${strings.tr("Save Scanned Attendance", "स्कैन उपस्थिति सहेजें")} (${Object.keys(draftStatuses).length})`}
                  loading={attendanceMut.isPending}
                  onPress={() => void submitAttendance()}
                />
              ) : null}
            </View>
          ) : null}

          {/* EXCEPTIONS CENTER */}
          {mode === "exceptions" ? (
            <View style={{ gap: spacing.md }}>
              <SectionHeader
                title={`${strings.tr("Overdue Outpass Returns", "विलंबित वापसी")} (${overduePasses.length})`}
              />
              {overduePasses.length === 0 ? (
                <SurfaceGroup>
                  <ListRow title={strings.tr("No overdue outpass returns.", "कोई विलंबित वापसी नहीं।")} showDivider={false} />
                </SurfaceGroup>
              ) : (
                <SurfaceGroup>
                  {overduePasses.map((pass, idx, arr) => {
                    const lv = data.leaves.find((l) => l.id === pass.leaveRequestId);
                    const res = derived.residents.find((r) => r.allocation.studentId === lv?.studentId);
                    const phone = res?.guardians.find((g) => g.phone)?.phone;
                    return (
                      <ListRow
                        key={pass.id}
                        title={`${res?.fullName ?? pass.pickupPersonName} · #${pass.passNumber}`}
                        subtitle={`${strings.tr("Expected return", "अपेक्षित वापसी")}: ${pass.validUntil.slice(0, 16).replace("T", " ")}`}
                        leading={<AlertTriangle size={18} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
                        trailing={
                          <View style={{ flexDirection: "row", gap: 6 }}>
                            {phone ? (
                              <AppButton
                                compact
                                variant="secondary"
                                label={strings.tr("Guardian", "अभिभावक")}
                                onPress={() => void Linking.openURL(`tel:${phone}`)}
                              />
                            ) : null}
                            <AppButton
                              compact
                              label={strings.tr("Returned", "वापसी दर्ज")}
                              onPress={() =>
                                endpointMut.mutate(
                                  {
                                    path: `/api/v1/school/hostel/gate-passes/${pass.id}/return`,
                                    skipIdempotencyKey: true,
                                  },
                                  {
                                    onSuccess: () =>
                                      setToast({ msg: strings.tr("Student return recorded.", "वापसी दर्ज की गई।"), tone: "success" }),
                                    onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                                  },
                                )
                              }
                            />
                          </View>
                        }
                        showDivider={idx < arr.length - 1}
                      />
                    );
                  })}
                </SurfaceGroup>
              )}

              <SectionHeader
                title={`${strings.tr("Unrecorded / Absent Roll Call", "अनुपस्थित / बिना हाजिरी")} (${unrecordedResidents.length})`}
              />
              {unrecordedResidents.length === 0 ? (
                <EmptyState
                  icon={<CheckCircle2 size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                  title={strings.tr("No unresolved attendance gaps", "कोई अनसुलझा उपस्थिति अपवाद नहीं")}
                />
              ) : (
                <SurfaceGroup>
                  {unrecordedResidents.slice(0, 20).map((res, idx, arr) => (
                    <ListRow
                      key={res.allocation.id}
                      title={res.fullName}
                      subtitle={`Room ${res.room?.roomNumber ?? "-"} · Bed ${res.bed?.code ?? "-"}`}
                      trailing={
                        <AppButton
                          compact
                          variant="secondary"
                          label={strings.tr("Log Exception", "अपवाद दर्ज")}
                          onPress={() => {
                            recordMut.mutate(
                              {
                                hostelId: derived.activeHostelId,
                                studentId: res.allocation.studentId,
                                allocationId: res.allocation.id,
                                roomId: res.allocation.roomId,
                                kind: "EXCEPTION",
                                title: `Unresolved attendance follow-up for ${res.fullName}`,
                                description: `Session ${session} on ${date} lacked confirmation for ${res.fullName}`,
                                priority: "HIGH",
                              },
                              {
                                onSuccess: () =>
                                  setToast({ msg: strings.tr("Follow-up logged.", "फॉलो-अप दर्ज किया गया।"), tone: "success" }),
                                onError: (err) => setToast({ msg: toConciseErrorMessage(err), tone: "error" }),
                              },
                            );
                          }}
                        />
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          {/* NIGHT ROLL CALL OR DAILY ATTENDANCE */}
          {mode === "daily" || mode === "night-rollcall" ? (
            <View style={{ gap: spacing.md }}>
              {mode === "night-rollcall" && rollCallSummary ? (
                <View style={{ gap: spacing.sm }}>
                  <SurfaceGroup>
                    <View style={{ padding: spacing.md, gap: spacing.xs }}>
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <AppText variant="bodyMedium">
                          {strings.tr("Rooms Verified", "जाँचे गए कमरे")}: {rollCallSummary.roomsCompleted} /{" "}
                          {rollCallSummary.roomsCompleted + rollCallSummary.roomsRemaining}
                        </AppText>
                        <StatusIndicator
                          label={sessionLocked ? strings.tr("Locked", "लॉक") : strings.tr("Open", "खुला")}
                          tone={sessionLocked ? "success" : "info"}
                          showIcon={false}
                        />
                      </View>
                      <ProgressBar
                        progress={
                          rollCallSummary.roomsCompleted + rollCallSummary.roomsRemaining > 0
                            ? rollCallSummary.roomsCompleted /
                              (rollCallSummary.roomsCompleted + rollCallSummary.roomsRemaining)
                            : 0
                        }
                      />
                    </View>
                  </SurfaceGroup>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                    <MetricTile label={strings.tr("Expected", "अपेक्षित")} value={String(rollCallSummary.totalExpected)} />
                    <MetricTile label={strings.presenceStatus.PRESENT} value={String(rollCallSummary.confirmedPresent)} tone="success" />
                    <MetricTile label={strings.tr("On Leave / Pass", "छुट्टी / पास")} value={String(rollCallSummary.approvedLeave + rollCallSummary.activeOutpass)} />
                    <MetricTile label={strings.tr("Pending", "बाकी")} value={String(rollCallSummary.pendingVerification)} tone={rollCallSummary.pendingVerification > 0 ? "warning" : undefined} />
                  </View>

                  {currentStepperRoom ? (
                    <SurfaceGroup>
                      <View style={{ padding: spacing.md, gap: spacing.sm }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                          <AppText variant="sectionTitle">
                            {strings.tr("Current Room", "वर्तमान कमरा")}: {currentStepperRoom.roomNumber}
                          </AppText>
                          <View style={{ flexDirection: "row", gap: 6 }}>
                            <AppButton
                              compact
                              variant="secondary"
                              label={strings.tr("Prev", "पिछला")}
                              disabled={roomStepIdx <= 0}
                              onPress={() => {
                                const prevIdx = Math.max(0, roomStepIdx - 1);
                                setRoomStepIdx(prevIdx);
                                setRoomFilter(activeRooms[prevIdx]?.id ?? "");
                              }}
                            />
                            <AppButton
                              compact
                              variant="secondary"
                              label={strings.tr("Next Room", "अगला कमरा")}
                              disabled={roomStepIdx >= activeRooms.length - 1}
                              onPress={() => {
                                const nextIdx = Math.min(activeRooms.length - 1, roomStepIdx + 1);
                                setRoomStepIdx(nextIdx);
                                setRoomFilter(activeRooms[nextIdx]?.id ?? "");
                              }}
                            />
                          </View>
                        </View>
                      </View>
                    </SurfaceGroup>
                  ) : null}
                </View>
              ) : (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                  {SESSION_OPTIONS.map((sess) => (
                    <FilterChip
                      key={sess}
                      label={strings.label(sess)}
                      selected={session === sess}
                      onPress={() => setSession(sess)}
                    />
                  ))}
                </View>
              )}

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, alignItems: "center" }}>
                <FilterChip
                  label={strings.tr("Pending only", "केवल बाकी")}
                  selected={pendingOnly}
                  onPress={() => setPendingOnly((v) => !v)}
                />
                {roomFilter ? (
                  <FilterChip
                    label={strings.tr("All rooms", "सभी कमरे")}
                    selected={false}
                    onPress={() => setRoomFilter("")}
                  />
                ) : null}
              </View>

              {derived.floors.length > 0 ? (
                <SelectInput
                  label={strings.tr("Filter floor", "मंजिल चुनें")}
                  value={floorFilter}
                  options={[
                    { label: strings.tr("All floors", "सभी मंजिलें"), value: "" },
                    ...derived.floors.map((f) => ({ label: f.name, value: f.id })),
                  ]}
                  onSelect={(v) => {
                    setFloorFilter(v);
                    setRoomFilter("");
                  }}
                />
              ) : null}

              <SectionHeader title={`${strings.tr("Residents", "निवासी")} (${filteredResidents.length})`} />

              {filteredResidents.length === 0 ? (
                <EmptyState
                  icon={<ClipboardCheck size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
                  title={strings.tr("No residents match filter", "इस फ़िल्टर में कोई निवासी नहीं")}
                />
              ) : (
                filteredResidents.map((res) => {
                  const chosen = effectiveStatus(res.allocation.id);
                  return (
                    <SurfaceGroup key={res.allocation.id}>
                      <View style={{ padding: spacing.md, gap: spacing.xs }}>
                        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                          <View style={{ flex: 1 }}>
                            <AppText variant="bodyMedium">{res.fullName}</AppText>
                            <AppText variant="micro" tone="secondary">
                              {res.admissionNumber} · Room {res.room?.roomNumber ?? "-"} · Bed {res.bed?.code ?? "-"}
                            </AppText>
                          </View>
                          <StudentPresenceBadge presence={res.presence} />
                        </View>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                          {(["PRESENT", "ABSENT", "ON_LEAVE", "OUTPASS_ACTIVE", "UNKNOWN"] as const).map((st) => (
                            <FilterChip
                              key={st}
                              label={st === "UNKNOWN" ? strings.tr("Pending verify", "सत्यापन बाकी") : st.replace(/_/g, " ")}
                              selected={chosen === st}
                              onPress={() =>
                                setDraftStatuses((prev) => ({
                                  ...prev,
                                  [res.allocation.id]: st,
                                }))
                              }
                            />
                          ))}
                        </View>
                      </View>
                    </SurfaceGroup>
                  );
                })
              )}

              <AppButton
                label={
                  isOnline
                    ? `${strings.tr("Save Attendance", "उपस्थिति सहेजें")} (${Object.keys(draftStatuses).length})`
                    : `${strings.tr("Queue Attendance Draft", "ऑफलाइन ड्राफ्ट सहेजें")} (${Object.keys(draftStatuses).length})`
                }
                disabled={Object.keys(draftStatuses).length === 0 || sessionLocked}
                loading={attendanceMut.isPending}
                onPress={() => void submitAttendance()}
              />
            </View>
          ) : null}
        </View>
      )}
    </HostelShell>
  );
}
