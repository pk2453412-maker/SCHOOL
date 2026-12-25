import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import {
  driverAbsenceReasons,
  driverHandoverExceptionCategories,
} from "@arclivo/operations/transport";
import {
  EmptyState,
  ErrorState,
  ListSkeleton,
  SearchInput,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { AppText, Badge, Button, Card } from "./DriverUiAdapters";
import { mobileApi } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { DriverShell } from "./DriverShell";
import { DriverStudentScanner } from "./DriverStudentScanner";
import {
  dispatchDriverActionWithOfflineFallback,
  selectDriverTripAllocations,
  useDriverTripOperationsQuery,
  useDriverWorkspaceQuery,
} from "./driver-api";
import { useDriverStrings } from "./driver-locale";
import { isDriverTripLocationActive } from "./driver-location-state";

type StudentFilter = "ALL" | "PENDING" | "BOARDED" | "ABSENT" | "ONBOARD" | "HANDOVER";

export function DriverStudentsView() {
  const { colors, radius, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch, isRefetching } = useDriverWorkspaceQuery();

  const [parkedConfirmed, setParkedConfirmed] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StudentFilter>("ALL");
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [absenceTargetId, setAbsenceTargetId] = useState<string | null>(null);
  const [absenceReason, setAbsenceReason] = useState<string>(driverAbsenceReasons[0]);
  const [holdTargetId, setHoldTargetId] = useState<string | null>(null);
  const [holdReason, setHoldReason] = useState<string>(driverHandoverExceptionCategories[0]);
  const [holdNote, setHoldNote] = useState("");
  const [busyStudentId, setBusyStudentId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const trip = useMemo(
    () =>
      data?.trips.find((t) => isDriverTripLocationActive(t.status, t.actualDepartAt)) ??
      data?.trips[0] ??
      null,
    [data],
  );
  const { data: tripOps } = useDriverTripOperationsQuery(
    trip?.direction === "DROP" ? trip.id : null,
  );

  const routeStops = useMemo(() => {
    if (!data || !trip) return [];
    return [...data.stops.filter((s) => s.routeId === trip.routeId)].sort(
      (a, b) => a.stopOrder - b.stopOrder,
    );
  }, [data, trip]);

  const activeStopId = selectedStopId ?? routeStops[0]?.id ?? null;

  if (isLoading) {
    return (
      <DriverShell activeTab="students" data={data}>
        <ListSkeleton rows={5} />
      </DriverShell>
    );
  }
  if (error || !data) {
    return (
      <DriverShell activeTab="students" data={data}>
        <ErrorState
          message={error instanceof Error ? error.message : "Failed to load students."}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );
  }

  const tripEvents = trip ? data.events.filter((e) => e.tripId === trip.id) : [];
  const earlySet = new Set(data.earlyDepartures?.map((ed) => ed.studentId) ?? []);
  const extrasMap = new Map(data.studentExtras?.map((ex) => [ex.studentId, ex]) ?? []);

  const tripStudents = !trip
    ? []
    : selectDriverTripAllocations(data.allocations, trip)
        .map((a) => {
          const stu = data.students.find((s) => s.id === a.studentId);
          const extra = extrasMap.get(a.studentId);
          const stopId =
            trip.direction === "DROP"
              ? (a.dropRouteStopId ?? a.pickupRouteStopId ?? "")
              : (a.pickupRouteStopId ?? a.dropRouteStopId ?? "");
          const stop = routeStops.find((s) => s.id === stopId);
          const stuEvents = tripEvents.filter((e) => e.studentId === a.studentId);
          const latestEvent = stuEvents[stuEvents.length - 1]?.eventType ?? null;
          return {
            studentId: a.studentId,
            name: stu?.preferredDisplayName ?? "Student",
            admissionNumber: stu?.admissionNumber ?? "—",
            classLabel: extra?.className
              ? `${extra.className}${extra.sectionName ? ` ${extra.sectionName}` : ""}`
              : "Enrolled",
            stopId,
            stopName: stop?.name ?? "Stop",
            stopOrder: stop?.stopOrder ?? 99,
            latestEvent,
            earlyReleased: earlySet.has(a.studentId),
          };
        })
        .sort((a, b) => a.stopOrder - b.stopOrder);

  const filteredStudents = tripStudents.filter((stu) => {
    if (
      search.trim() &&
      !stu.name.toLowerCase().includes(search.toLowerCase()) &&
      !stu.admissionNumber.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    if (filter === "PENDING") return !stu.latestEvent;
    if (filter === "BOARDED")
      return stu.latestEvent === "BOARDED" || stu.latestEvent === "SCHOOL_BOARDED";
    if (filter === "ABSENT")
      return (
        stu.latestEvent === "PICKUP_ABSENT" ||
        stu.latestEvent === "NOT_TRAVELLING" ||
        stu.latestEvent === "CAMPUS_ABSENT"
      );
    if (filter === "ONBOARD")
      return stu.latestEvent === "BOARDED" || stu.latestEvent === "SCHOOL_BOARDED";
    if (filter === "HANDOVER")
      return stu.latestEvent === "AWAITING_HANDOVER" || stu.latestEvent === "GUARDIAN_UNAVAILABLE";
    return true;
  });

  const recordPassengerEvent = async (
    studentId: string,
    stopId: string,
    eventType: string,
    reason?: string,
  ) => {
    if (!trip || !parkedConfirmed) {
      setFeedback(strings.common.confirmParkedPrompt);
      return;
    }
    setBusyStudentId(studentId);
    setFeedback(null);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.transportTripPassengers(trip.id), {
        studentId,
        stopId,
        eventType,
        reason,
        idempotencyKey: createIdempotencyKey("drv_pax"),
      });
      setFeedback(`${eventType} recorded.`);
      await refetch();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not save student attendance.");
    } finally {
      setBusyStudentId(null);
    }
  };

  const recordTripOperation = async (studentId: string, action: Record<string, unknown>) => {
    if (!trip || !parkedConfirmed) {
      setFeedback(strings.common.confirmParkedPrompt);
      return;
    }
    setBusyStudentId(studentId);
    setFeedback(null);
    try {
      const res = await dispatchDriverActionWithOfflineFallback(trip.id, action);
      setFeedback(res.queuedOffline ? "Action saved to offline queue." : "Operation recorded.");
      await refetch();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Action requires dispatch authorization.");
    } finally {
      setBusyStudentId(null);
    }
  };

  return (
    <DriverShell
      activeTab="students"
      title={strings.students.title}
      subtitle={trip ? `${trip.direction} (${filteredStudents.length})` : undefined}
      data={data}
      parkedConfirmed={parkedConfirmed}
      onToggleParked={setParkedConfirmed}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
    >
      {!trip ? (
        <EmptyState
          title={strings.common.noAssignedTrips}
          description="Student boarding and drop lists load when you have an assigned trip."
        />
      ) : (
        <>
          <SearchInput
            value={search}
            onChangeText={setSearch}
            placeholder={strings.students.searchPlaceholder}
            onClear={() => setSearch("")}
          />

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {(["ALL", "PENDING", "BOARDED", "ABSENT", "ONBOARD", "HANDOVER"] as const).map(
              (key) => {
                const label =
                  key === "ALL"
                    ? strings.students.all
                    : key === "PENDING"
                      ? strings.students.pending
                      : key === "BOARDED"
                        ? strings.students.boarded
                        : key === "ABSENT"
                          ? strings.students.absent
                          : key === "ONBOARD"
                            ? strings.students.onboard
                            : strings.students.handover;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    onPress={() => setFilter(key)}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 6,
                      borderRadius: radius.pill,
                      backgroundColor: filter === key ? colors.accent : colors.surfaceMuted,
                      borderWidth: 1,
                      borderColor: filter === key ? colors.accent : colors.border,
                    }}
                  >
                    <AppText
                      variant="labelSmall"
                      weight="700"
                      color={filter === key ? "#FFFFFF" : colors.textPrimary}
                    >
                      {label}
                    </AppText>
                  </Pressable>
                );
              },
            )}
          </View>

          {trip.direction === "PICKUP" &&
          isDriverTripLocationActive(trip.status, trip.actualDepartAt) &&
          activeStopId ? (
            <Card variant="outlined">
              <AppText variant="labelMedium" weight="700" style={{ marginBottom: spacing.xs }}>
                {strings.students.scanQr}
              </AppText>
              <DriverStudentScanner
                tripId={trip.id}
                stopId={activeStopId}
                onStudent={(stu) => {
                  void recordPassengerEvent(stu.id, activeStopId, "BOARDED", "QR scan boarding");
                }}
              />
            </Card>
          ) : null}

          {routeStops.length > 0 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {routeStops.map((s) => (
                <Pressable
                  key={s.id}
                  onPress={() => setSelectedStopId(s.id)}
                  style={{
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 4,
                    borderRadius: radius.md,
                    backgroundColor: activeStopId === s.id ? colors.accentSoft : colors.surface,
                    borderWidth: 1,
                    borderColor: activeStopId === s.id ? colors.accent : colors.border,
                  }}
                >
                  <AppText variant="labelSmall">
                    {s.stopOrder}. {s.name}
                  </AppText>
                </Pressable>
              ))}
            </View>
          ) : null}

          {feedback ? (
            <Card variant="subtle">
              <AppText variant="bodySmall" color={colors.accent}>
                {feedback}
              </AppText>
            </Card>
          ) : null}

          {/* Absence Reason Picker Sheet */}
          {absenceTargetId ? (
            <Card variant="elevated">
              <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
                {strings.students.markAbsent} — Reason
              </AppText>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: spacing.xs,
                  marginBottom: spacing.sm,
                }}
              >
                {driverAbsenceReasons.map((reason) => (
                  <Pressable
                    key={reason}
                    onPress={() => setAbsenceReason(reason)}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 6,
                      borderRadius: radius.md,
                      backgroundColor:
                        absenceReason === reason ? colors.accent : colors.surfaceMuted,
                    }}
                  >
                    <AppText
                      variant="labelSmall"
                      color={absenceReason === reason ? "#FFFFFF" : colors.textPrimary}
                    >
                      {reason.replaceAll("_", " ")}
                    </AppText>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <Button
                  label={strings.common.submit}
                  size="sm"
                  onPress={() => {
                    const target = tripStudents.find((s) => s.studentId === absenceTargetId);
                    if (target) {
                      void recordPassengerEvent(
                        target.studentId,
                        target.stopId,
                        absenceReason === "NOT_TRAVELLING_TODAY"
                          ? "NOT_TRAVELLING"
                          : "PICKUP_ABSENT",
                        absenceReason,
                      );
                    }
                    setAbsenceTargetId(null);
                  }}
                />
                <Button
                  label={strings.common.cancel}
                  size="sm"
                  variant="ghost"
                  onPress={() => setAbsenceTargetId(null)}
                />
              </View>
            </Card>
          ) : null}

          {/* Handover Exception / Hold Picker */}
          {holdTargetId ? (
            <Card variant="elevated">
              <AppText variant="titleSmall" weight="700" style={{ marginBottom: spacing.xs }}>
                {strings.students.guardianHold}
              </AppText>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: spacing.xs,
                  marginBottom: spacing.xs,
                }}
              >
                {driverHandoverExceptionCategories.map((cat) => (
                  <Pressable
                    key={cat}
                    onPress={() => setHoldReason(cat)}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 6,
                      borderRadius: radius.md,
                      backgroundColor:
                        holdReason === cat ? colors.warningText : colors.surfaceMuted,
                    }}
                  >
                    <AppText
                      variant="labelSmall"
                      color={holdReason === cat ? "#FFFFFF" : colors.textPrimary}
                    >
                      {cat.replaceAll("_", " ")}
                    </AppText>
                  </Pressable>
                ))}
              </View>
              <TextInputField
                label="Remarks"
                value={holdNote}
                onChangeText={setHoldNote}
                placeholder="Explain handover exception for dispatch..."
              />
              <View style={{ flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs }}>
                <Button
                  label={strings.common.submit}
                  size="sm"
                  onPress={() => {
                    const reasonText = holdNote.trim()
                      ? `${holdReason}: ${holdNote.trim()}`
                      : holdReason;
                    void recordTripOperation(holdTargetId, {
                      kind: "HANDOVER_HOLD",
                      studentId: holdTargetId,
                      stopped: true,
                      reason: reasonText,
                      operationId: createIdempotencyKey("hold").slice(0, 48),
                    });
                    setHoldTargetId(null);
                    setHoldNote("");
                  }}
                />
                <Button
                  label={strings.common.cancel}
                  size="sm"
                  variant="ghost"
                  onPress={() => setHoldTargetId(null)}
                />
              </View>
            </Card>
          ) : null}

          {/* Student List */}
          {filteredStudents.length === 0 ? (
            <EmptyState
              title="No matching students"
              description="Adjust your search or status filter."
            />
          ) : (
            <View style={{ gap: spacing.sm }}>
              {filteredStudents.map((stu) => {
                const studentGuardians =
                  tripOps?.guardians?.filter((g) => g.studentId === stu.studentId) ?? [];
                return (
                  <Card key={stu.studentId} variant="outlined">
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <AppText variant="titleSmall" weight="700">
                          {stu.name}
                        </AppText>
                        <AppText variant="bodySmall" color={colors.textSecondary}>
                          {stu.admissionNumber} • {stu.classLabel} • Stop {stu.stopOrder}:{" "}
                          {stu.stopName}
                        </AppText>
                        {trip.direction === "DROP" && studentGuardians.length > 0 ? (
                          <AppText
                            variant="labelSmall"
                            color={colors.accent}
                            style={{ marginTop: 2 }}
                          >
                            Authorized Pickup:{" "}
                            {studentGuardians
                              .map((g) => `${g.guardianName} (${g.relationship})`)
                              .join(", ")}
                          </AppText>
                        ) : trip.direction === "DROP" ? (
                          <AppText
                            variant="labelSmall"
                            color={colors.textMuted}
                            style={{ marginTop: 2 }}
                          >
                            {strings.students.noGuardianBypass}
                          </AppText>
                        ) : null}
                      </View>
                      <Badge
                        label={stu.latestEvent ?? "EXPECTED"}
                        tone={
                          stu.latestEvent === "BOARDED" ||
                          stu.latestEvent === "DROPPED" ||
                          stu.latestEvent === "ARRIVED_AT_SCHOOL"
                            ? "success"
                            : stu.latestEvent === "GUARDIAN_UNAVAILABLE"
                              ? "error"
                              : "neutral"
                        }
                      />
                    </View>

                    {stu.earlyReleased ? (
                      <View style={{ marginTop: spacing.xs }}>
                        <Badge label={strings.students.earlyDepartureBadge} tone="warning" />
                      </View>
                    ) : null}

                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: spacing.xs,
                        marginTop: spacing.sm,
                      }}
                    >
                      {trip.direction === "PICKUP" ? (
                        <>
                          <Button
                            label={strings.students.markBoarded}
                            size="sm"
                            variant="primary"
                            loading={busyStudentId === stu.studentId}
                            disabled={!parkedConfirmed}
                            onPress={() =>
                              void recordPassengerEvent(stu.studentId, stu.stopId, "BOARDED")
                            }
                          />
                          <Button
                            label={strings.students.markAbsent}
                            size="sm"
                            variant="outline"
                            disabled={!parkedConfirmed}
                            onPress={() => setAbsenceTargetId(stu.studentId)}
                          />
                          {stu.latestEvent === "BOARDED" ? (
                            <Button
                              label={strings.students.schoolReceived}
                              size="sm"
                              variant="secondary"
                              disabled={!parkedConfirmed}
                              onPress={() =>
                                void recordTripOperation(stu.studentId, {
                                  kind: "SCHOOL_RECEIVED",
                                  studentId: stu.studentId,
                                  stopped: true,
                                })
                              }
                            />
                          ) : null}
                        </>
                      ) : (
                        <>
                          {!stu.latestEvent ? (
                            <>
                              <Button
                                label={strings.students.campusBoarded}
                                size="sm"
                                variant="primary"
                                disabled={!parkedConfirmed}
                                onPress={() =>
                                  void recordTripOperation(stu.studentId, {
                                    kind: "CAMPUS_BOARDED",
                                    studentId: stu.studentId,
                                    stopped: true,
                                  })
                                }
                              />
                              <Button
                                label={strings.students.campusAbsent}
                                size="sm"
                                variant="outline"
                                disabled={!parkedConfirmed}
                                onPress={() =>
                                  void recordTripOperation(stu.studentId, {
                                    kind: "CAMPUS_ABSENT",
                                    studentId: stu.studentId,
                                    stopped: true,
                                  })
                                }
                              />
                            </>
                          ) : null}
                          <Button
                            label={strings.students.confirmHandover}
                            size="sm"
                            variant="secondary"
                            disabled={!parkedConfirmed}
                            onPress={() =>
                              void recordTripOperation(stu.studentId, {
                                kind: "HANDOVER",
                                studentId: stu.studentId,
                                stopped: true,
                                identityMatched: true,
                              })
                            }
                          />
                          <Button
                            label={strings.students.guardianHold}
                            size="sm"
                            variant="outline"
                            disabled={!parkedConfirmed}
                            onPress={() => setHoldTargetId(stu.studentId)}
                          />
                        </>
                      )}
                    </View>
                  </Card>
                );
              })}
            </View>
          )}
        </>
      )}
    </DriverShell>
  );
}
