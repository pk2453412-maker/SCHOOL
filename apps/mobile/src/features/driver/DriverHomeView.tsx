import React, { useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { router } from "expo-router";
import {
  computeStopSmartEtaMinutes,
  evaluateDriverFatigueReminder,
} from "@arclivo/operations/transport";
import {
  AlertTriangle,
  Bus,
  CalendarCheck,
  Clock,
  Fuel,
  MapPin,
  Navigation,
  PackageSearch,
  Phone,
  Play,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react-native";
import { ErrorState, ListSkeleton, useAppTheme } from "@/design-system";
import { AppText, Badge, Button, Card } from "./DriverUiAdapters";
import { EmptyState } from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { DriverShell } from "./DriverShell";
import { selectDriverTripAllocations, useDriverWorkspaceQuery } from "./driver-api";
import { useDriverStrings } from "./driver-locale";
import { isDriverTripLocationActive } from "./driver-location-state";
import {
  buildVoiceGuidanceCue,
  openExternalStopNavigation,
  speakGuidanceIfSupported,
} from "./driver-navigation";

export function DriverHomeView() {
  const { colors, radius, spacing } = useAppTheme();
  const { language } = useAppLocale();
  const strings = useDriverStrings(language);
  const { data, isLoading, error, refetch, isRefetching } = useDriverWorkspaceQuery();
  const [navNotice, setNavNotice] = useState<string | null>(null);

  if (isLoading) {
    return (
      <DriverShell activeTab="home" data={data}>
        <ListSkeleton rows={5} />
      </DriverShell>
    );
  }

  if (error || !data) {
    return (
      <DriverShell activeTab="home" data={data} onRefresh={() => void refetch()}>
        <ErrorState
          message={error instanceof Error ? error.message : "Failed to load driver workspace."}
          onRetry={() => void refetch()}
        />
      </DriverShell>
    );
  }

  const activeTrip =
    data.trips.find((t) => isDriverTripLocationActive(t.status, t.actualDepartAt)) ??
    data.trips[0] ??
    null;
  const activeRoute = activeTrip
    ? (data.routes.find((r) => r.id === activeTrip.routeId) ?? null)
    : null;
  const activeVehicle = activeTrip
    ? (data.vehicles.find((v) => v.id === activeTrip.vehicleId) ?? null)
    : null;
  const activeMeta = activeTrip
    ? (data.tripMetadata?.find((m) => m.id === activeTrip.id) ?? null)
    : null;
  const conductor = activeMeta?.attendantEmployeeId
    ? (data.conductors?.find((c) => c.id === activeMeta.attendantEmployeeId) ?? null)
    : (data.conductors?.[0] ?? null);

  const routeStops = activeTrip ? data.stops.filter((s) => s.routeId === activeTrip.routeId) : [];
  const activeAllocations = selectDriverTripAllocations(data.allocations, activeTrip);
  const tripEvents = activeTrip ? data.events.filter((e) => e.tripId === activeTrip.id) : [];

  const pickedUpCount = tripEvents.filter((e) => e.eventType === "BOARDED").length;
  const droppedCount = tripEvents.filter(
    (e) => e.eventType === "DROPPED" || e.eventType === "HANDED_OVER",
  ).length;
  const absentCount = tripEvents.filter((e) =>
    ["PICKUP_ABSENT", "NOT_TRAVELLING", "CAMPUS_ABSENT"].includes(e.eventType),
  ).length;
  const handoverHoldCount = tripEvents.filter((e) =>
    ["AWAITING_HANDOVER", "GUARDIAN_UNAVAILABLE"].includes(e.eventType),
  ).length;
  const schoolBoardedCount = tripEvents.filter((e) => e.eventType === "SCHOOL_BOARDED").length;
  const arrivedAtSchoolCount = tripEvents.filter((e) => e.eventType === "ARRIVED_AT_SCHOOL").length;
  const onboardCount =
    activeTrip?.direction === "DROP"
      ? Math.max(0, schoolBoardedCount - droppedCount)
      : Math.max(0, pickedUpCount - arrivedAtSchoolCount);
  const completedTripCount = data.history.filter((h) => h.status === "COMPLETED").length;
  const scheduledTripCount = data.trips.filter((t) =>
    ["SCHEDULED", "READY", "AWAITING_READINESS"].includes(t.status),
  ).length;
  const pendingTripCount = data.trips.filter(
    (t) => t.status !== "COMPLETED" && t.status !== "CANCELLED",
  ).length;
  const doneStops = activeTrip
    ? (data.stopProgress?.filter((sp) => sp.tripId === activeTrip.id && sp.status === "COMPLETED")
        .length ?? 0)
    : 0;
  const remainingStops = Math.max(0, routeStops.length - doneStops);
  const pendingAttendance = Math.max(
    0,
    activeAllocations.length - new Set(tripEvents.map((e) => e.studentId)).size,
  );

  const nextStop =
    routeStops.find(
      (s) =>
        !data.stopProgress?.some(
          (sp) =>
            sp.tripId === activeTrip?.id && sp.routeStopId === s.id && sp.status === "COMPLETED",
        ),
    ) ??
    routeStops[0] ??
    null;

  const etaSummary = computeStopSmartEtaMinutes(
    data.lastTripTelemetry
      ? { latitude: data.lastTripTelemetry.latitude, longitude: data.lastTripTelemetry.longitude }
      : null,
    nextStop,
  );
  const fatigueCheck = evaluateDriverFatigueReminder(activeMeta?.actualDepartAt ?? null);

  const managerContact = data.schoolContacts?.find((c) => c.phone) ?? null;

  const overviewCards = [
    {
      label: strings.home.scheduledTrips,
      value: scheduledTripCount,
      route: "/(roles)/driver-trip",
    },
    {
      label: strings.home.completedTrips,
      value: completedTripCount,
      route: "/(roles)/driver-history",
    },
    { label: strings.home.pendingTrips, value: pendingTripCount, route: "/(roles)/driver-trip" },
    {
      label: strings.home.studentsStops.split(" / ")[0] ?? "Students",
      value: activeAllocations.length,
      route: "/(roles)/driver-students",
    },
    {
      label: strings.home.boarded,
      value: pickedUpCount + schoolBoardedCount,
      route: "/(roles)/driver-students",
    },
    { label: strings.home.dropped, value: droppedCount, route: "/(roles)/driver-students" },
    { label: strings.home.absent, value: absentCount, route: "/(roles)/driver-students" },
    {
      label: strings.home.handoverPending,
      value: handoverHoldCount,
      route: "/(roles)/driver-students",
    },
    { label: strings.home.onboard, value: onboardCount, route: "/(roles)/driver-students" },
    {
      label: strings.home.pendingAttendance,
      value: pendingAttendance,
      route: "/(roles)/driver-students",
    },
    { label: strings.home.stopsDone, value: doneStops, route: "/(roles)/driver-route" },
    { label: strings.home.stopsRemaining, value: remainingStops, route: "/(roles)/driver-route" },
  ];

  const quickActions = [
    {
      label: strings.quickActions.attendance,
      Icon: CalendarCheck,
      route: "/(roles)/driver-attendance",
    },
    { label: strings.quickActions.checklist, Icon: Bus, route: "/(roles)/driver-trip" },
    { label: strings.quickActions.startTrip, Icon: Play, route: "/(roles)/driver-trip" },
    { label: strings.quickActions.route, Icon: MapPin, route: "/(roles)/driver-route" },
    { label: strings.quickActions.students, Icon: Users, route: "/(roles)/driver-students" },
    { label: strings.quickActions.reportDelay, Icon: Clock, route: "/(roles)/driver-trip" },
    { label: strings.quickActions.reportIssue, Icon: Wrench, route: "/(roles)/driver-incidents" },
    { label: strings.quickActions.fuelEntry, Icon: Fuel, route: "/(roles)/driver-fuel" },
    { label: strings.more.lostFound, Icon: PackageSearch, route: "/(roles)/driver-lost-found" },
    { label: strings.more.safetyTraining, Icon: ShieldCheck, route: "/(roles)/driver-safety" },
    {
      label: strings.quickActions.emergencySos,
      Icon: ShieldAlert,
      route: "/(roles)/driver-emergency",
    },
  ];

  const handleOpenNavigation = async () => {
    if (!nextStop) {
      setNavNotice("No stop coordinates configured for external navigation.");
      return;
    }
    const cue = buildVoiceGuidanceCue({
      language: language === "hi" ? "hi" : "en",
      stopOrder: nextStop.stopOrder,
      stopName: nextStop.name,
      direction: activeTrip?.direction ?? "PICKUP",
      studentCount: activeAllocations.length,
    });
    speakGuidanceIfSupported(cue, language === "hi" ? "hi" : "en");
    const launched = await openExternalStopNavigation({
      stopName: nextStop.name,
      latitude: nextStop.latitude,
      longitude: nextStop.longitude,
    });
    if (!launched) {
      setNavNotice(cue);
    }
  };

  return (
    <DriverShell
      activeTab="home"
      data={data}
      onRefresh={() => void refetch()}
      refreshing={isRefetching}
    >
      {/* Today's Duty Card */}
      <Card variant="elevated">
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: spacing.xs,
          }}
        >
          <AppText variant="titleMedium" weight="700">
            {strings.home.todaysDuty}
          </AppText>
          <Badge
            label={data.todayAttendance?.status ?? "NOT_MARKED"}
            tone={data.todayAttendance?.firstCheckInAt ? "success" : "warning"}
          />
        </View>
        {activeTrip ? (
          <View style={{ gap: spacing.xs }}>
            <AppText variant="headlineMedium" weight="700">
              {activeVehicle?.vehicleNo ?? "Assigned Vehicle"}
            </AppText>
            <AppText variant="bodyMedium" color={colors.textSecondary}>
              {activeRoute?.name ?? "Route"} ({activeRoute?.code ?? "—"}) •{" "}
              {activeTrip.direction === "DROP"
                ? strings.home.directionDrop
                : strings.home.directionPickup}
            </AppText>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: spacing.md,
                marginTop: spacing.xs,
              }}
            >
              <AppText variant="bodySmall" color={colors.textMuted}>
                {strings.home.conductor}: {conductor?.displayName ?? "Not assigned"}
              </AppText>
              <AppText variant="bodySmall" color={colors.textMuted}>
                {strings.home.studentsStops}: {activeAllocations.length} / {routeStops.length}
              </AppText>
            </View>
          </View>
        ) : (
          <EmptyState
            title={strings.common.noAssignedTrips}
            description="Check your duty schedule or refresh for new dispatch updates."
          />
        )}
      </Card>

      {/* Primary Trip Card */}
      {activeTrip ? (
        <Card variant="outlined">
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: spacing.xs,
            }}
          >
            <AppText variant="titleMedium" weight="700">
              {strings.home.primaryTrip}
            </AppText>
            <Badge
              label={activeTrip.status}
              tone={
                activeTrip.status === "IN_PROGRESS"
                  ? "success"
                  : activeTrip.status === "DELAYED"
                    ? "warning"
                    : "accent"
              }
            />
          </View>
          <AppText
            variant="bodySmall"
            color={colors.textSecondary}
            style={{ marginBottom: spacing.sm }}
          >
            {strings.home.scheduledStart}:{" "}
            {new Date(activeTrip.scheduledDepartAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
            {nextStop ? ` • Next: ${nextStop.name}` : ""}
            {etaSummary.etaMinutes !== null && etaSummary.distanceKm !== null
              ? ` • ETA ~${etaSummary.etaMinutes}m (${etaSummary.distanceKm} km)`
              : ""}
          </AppText>
          {fatigueCheck.reminderRequired ? (
            <Card variant="subtle">
              <AppText variant="bodySmall" color={colors.warningText}>
                {strings.home.fatigueWarning} ({fatigueCheck.continuousMinutes}m)
              </AppText>
            </Card>
          ) : null}
          {navNotice ? (
            <AppText variant="bodySmall" color={colors.accent} style={{ marginBottom: spacing.xs }}>
              {navNotice}
            </AppText>
          ) : null}
          <View style={{ gap: spacing.sm }}>
            <Button
              label={
                isDriverTripLocationActive(activeTrip.status, activeTrip.actualDepartAt)
                  ? strings.home.openTrip
                  : strings.home.startTrip
              }
              size="lg"
              variant="primary"
              onPress={() => router.push("/(roles)/driver-trip" as never)}
            />
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <Button
                  label={strings.home.openNavigation}
                  size="lg"
                  variant="secondary"
                  onPress={() => void handleOpenNavigation()}
                />
              </View>
              {managerContact?.phone ? (
                <View style={{ flex: 1 }}>
                  <Button
                    label={strings.quickActions.callManager}
                    size="lg"
                    variant="outline"
                    onPress={() => void Linking.openURL(`tel:${managerContact.phone}`)}
                  />
                </View>
              ) : null}
            </View>
          </View>
        </Card>
      ) : null}

      {/* Today's 12 Overview Metrics */}
      <View>
        <AppText variant="titleMedium" weight="700" style={{ marginBottom: spacing.xs }}>
          {strings.home.overview}
        </AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          {overviewCards.map((item, idx) => (
            <Pressable
              key={`${idx}-${item.label}`}
              accessibilityRole="button"
              onPress={() => router.push(item.route as never)}
              style={{
                width: "48.5%",
                padding: spacing.sm,
                borderRadius: radius.md,
                backgroundColor: colors.surfaceElevated,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <AppText variant="headlineMedium" weight="700">
                {item.value}
              </AppText>
              <AppText variant="bodySmall" color={colors.textSecondary} numberOfLines={1}>
                {item.label}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Today's Schedule Breakdown */}
      {data.trips.length > 0 ? (
        <View style={{ gap: spacing.xs }}>
          <AppText variant="titleMedium" weight="700">
            {strings.home.todaysSchedule} ({data.trips.length})
          </AppText>
          {data.trips.map((t) => {
            const r = data.routes.find((rt) => rt.id === t.routeId);
            const tMeta = data.tripMetadata?.find((m) => m.id === t.id);
            return (
              <Pressable key={t.id} onPress={() => router.push("/(roles)/driver-trip" as never)}>
                <Card variant="outlined">
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <AppText variant="titleSmall" weight="700">
                        {t.direction === "DROP"
                          ? strings.home.directionDrop
                          : strings.home.directionPickup}{" "}
                        — {r?.name ?? "Route"}
                      </AppText>
                      <AppText variant="bodySmall" color={colors.textSecondary}>
                        {new Date(t.scheduledDepartAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {tMeta?.tripCategory ? ` • ${tMeta.tripCategory}` : ""}
                        {tMeta?.tripNumber ? ` • ${tMeta.tripNumber}` : ""}
                      </AppText>
                    </View>
                    <Badge
                      label={t.status}
                      tone={
                        t.status === "COMPLETED"
                          ? "success"
                          : t.status === "DELAYED" || t.status === "CANCELLED"
                            ? "warning"
                            : "accent"
                      }
                    />
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Quick Actions Grid */}
      <View>
        <AppText variant="titleMedium" weight="700" style={{ marginBottom: spacing.xs }}>
          {strings.home.quickActions}
        </AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          {quickActions.map((qa) => {
            const IconComp = qa.Icon;
            return (
              <Pressable
                key={qa.label}
                accessibilityRole="button"
                onPress={() => router.push(qa.route as never)}
                style={{
                  width: "31.5%",
                  minHeight: 74,
                  padding: spacing.xs,
                  borderRadius: radius.md,
                  backgroundColor: colors.surfaceElevated,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                }}
              >
                <IconComp
                  size={20}
                  color={qa.route.includes("emergency") ? colors.error : colors.accent}
                />
                <AppText variant="labelSmall" weight="600" style={{ textAlign: "center" }}>
                  {qa.label}
                </AppText>
              </Pressable>
            );
          })}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/(roles)/driver-communication" as never)}
            style={{
              width: "31.5%",
              minHeight: 74,
              padding: spacing.xs,
              borderRadius: radius.md,
              backgroundColor: colors.surfaceElevated,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <Phone size={20} color={colors.accent} />
            <AppText variant="labelSmall" weight="600" style={{ textAlign: "center" }}>
              {strings.quickActions.callManager}
            </AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => void handleOpenNavigation()}
            style={{
              width: "31.5%",
              minHeight: 74,
              padding: spacing.xs,
              borderRadius: radius.md,
              backgroundColor: colors.surfaceElevated,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <Navigation size={20} color={colors.accent} />
            <AppText variant="labelSmall" weight="600" style={{ textAlign: "center" }}>
              {strings.quickActions.navigation}
            </AppText>
          </Pressable>
        </View>
      </View>

      {/* Important Alerts */}
      <View>
        <AppText variant="titleMedium" weight="700" style={{ marginBottom: spacing.xs }}>
          {strings.home.alerts}
        </AppText>
        {(data.importantAlerts?.length ?? 0) === 0 ? (
          <Card variant="subtle">
            <AppText variant="bodySmall" color={colors.textMuted}>
              {strings.home.noAlerts}
            </AppText>
          </Card>
        ) : (
          <View style={{ gap: spacing.xs }}>
            {data.importantAlerts?.map((alert) => (
              <Card key={`${alert.code}-${alert.tripId ?? "all"}`} variant="outlined">
                <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                  <AlertTriangle
                    size={18}
                    color={alert.severity === "CRITICAL" ? colors.error : colors.warningText}
                  />
                  <AppText variant="labelMedium" weight="700" style={{ flex: 1 }}>
                    {alert.title}
                  </AppText>
                </View>
                <AppText variant="bodySmall" color={colors.textSecondary} style={{ marginTop: 4 }}>
                  {alert.message}
                </AppText>
              </Card>
            ))}
          </View>
        )}
      </View>
    </DriverShell>
  );
}
