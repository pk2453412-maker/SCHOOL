import React, { useMemo } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import {
  AlertTriangle,
  Bell,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  MapPin,
  MoreHorizontal,
  Navigation,
  ShieldAlert,
  Users,
  WifiOff,
} from "lucide-react-native";
import { AppScreen, ScreenHeader, useAppTheme } from "@/design-system";
import { AppText, Badge, Button, Card } from "./DriverUiAdapters";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useOfflineQueueStore } from "@/stores/offline.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { hasActiveDriverTrip, type DriverWorkspaceData } from "./driver-api";
import { useDriverStrings } from "./driver-locale";
import { useDriverLocationIsLive } from "./DriverLocationSharing";
import { isDriverTripLocationActive } from "./driver-location-state";

export type DriverTabKey = "home" | "route" | "trip" | "students" | "more";

interface DriverShellProps {
  activeTab: DriverTabKey;
  title?: string;
  subtitle?: string;
  data?: DriverWorkspaceData;
  isOffline?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  parkedConfirmed?: boolean;
  speedKph?: number | null;
  onToggleParked?: (next: boolean) => void;
  showBack?: boolean;
  children: React.ReactNode;
}

export function DriverShell({
  activeTab,
  title,
  subtitle,
  data,
  isOffline = false,
  onRefresh,
  refreshing = false,
  parkedConfirmed,
  speedKph,
  onToggleParked,
  showBack = false,
  children,
}: DriverShellProps) {
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { language, deviceLocaleTag } = useAppLocale();
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const strings = useDriverStrings(language);
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id ?? null);
  const allOperations = useOfflineQueueStore((s) => s.operations);
  const queuedCount = useMemo(
    () =>
      allOperations.filter(
        (op) => (!schoolId || op.schoolId === schoolId) && op.status !== "CONFLICT",
      ).length,
    [allOperations, schoolId],
  );
  const conflictCount = useMemo(
    () =>
      allOperations.filter(
        (op) => (!schoolId || op.schoolId === schoolId) && op.status === "CONFLICT",
      ).length,
    [allOperations, schoolId],
  );

  const profile = data?.driverProfile;
  const unreadNotifs = data?.notifications?.filter((n) => !n.readAt).length ?? 0;
  const activeTrip = hasActiveDriverTrip(data);
  const activeTripId = data?.trips.find((trip) =>
    isDriverTripLocationActive(trip.status, trip.actualDepartAt),
  )?.id;
  const gpsActive = useDriverLocationIsLive(activeTripId);
  const dateLabel = new Intl.DateTimeFormat(deviceLocaleTag, {
    weekday: "short",
    day: "2-digit",
    month: "short",
  }).format(new Date());

  const tabs: Array<{
    key: DriverTabKey;
    label: string;
    route: string;
    Icon: typeof Briefcase;
  }> = [
    { key: "home", label: strings.tabs.home, route: "/(roles)/driver", Icon: Briefcase },
    { key: "route", label: strings.tabs.route, route: "/(roles)/driver-route", Icon: Navigation },
    { key: "trip", label: strings.tabs.trip, route: "/(roles)/driver-trip", Icon: ClipboardCheck },
    {
      key: "students",
      label: strings.tabs.students,
      route: "/(roles)/driver-students",
      Icon: Users,
    },
    { key: "more", label: strings.tabs.more, route: "/(roles)/driver-more", Icon: MoreHorizontal },
  ];

  const isMoving = typeof speedKph === "number" && speedKph > 5;

  return (
    <AppScreen scrollable={false}>
      <ScreenHeader
        title={title ?? profile?.schoolName ?? strings.home.title}
        subtitle={
          subtitle ??
          (profile ? `${profile.displayName} (${profile.employeeCode}) • ${dateLabel}` : dateLabel)
        }
        onBack={showBack ? () => router.back() : undefined}
        rightAction={
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Switch driver app language"
              onPress={() => setLanguage(language === "hi" ? "en" : "hi")}
              style={{
                minHeight: touchTargets.iconButtonSize,
                minWidth: touchTargets.iconButtonSize,
                paddingHorizontal: spacing.sm,
                borderRadius: radius.pill,
                backgroundColor: colors.surfaceMuted,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AppText variant="labelSmall" weight="700">
                {language === "hi" ? "EN" : "हिं"}
              </AppText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Driver notifications"
              onPress={() => router.push("/(roles)/driver-notifications" as never)}
              style={{
                minHeight: touchTargets.iconButtonSize,
                minWidth: touchTargets.iconButtonSize,
                borderRadius: radius.pill,
                backgroundColor: colors.surfaceMuted,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Bell size={18} color={colors.textPrimary} />
              {unreadNotifs > 0 ? (
                <View
                  style={{
                    position: "absolute",
                    top: 6,
                    right: 6,
                    minWidth: 16,
                    height: 16,
                    borderRadius: 8,
                    backgroundColor: colors.error,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: 3,
                  }}
                >
                  <AppText variant="labelSmall" color="#FFFFFF" weight="700">
                    {unreadNotifs > 9 ? "9+" : unreadNotifs}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          </View>
        }
      />

      {/* Live Status & Safety Bar */}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: spacing.xs,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.xs,
          backgroundColor: colors.surface,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}
      >
        <Badge
          label={
            gpsActive
              ? strings.common.gpsLive
              : activeTrip
                ? strings.common.gpsOffline
                : strings.common.gpsPaused
          }
          tone={gpsActive ? "success" : activeTrip ? "warning" : "neutral"}
        />
        {isOffline || queuedCount > 0 ? (
          <Badge label={`${strings.common.offline} (${queuedCount})`} tone="warning" />
        ) : null}
        {conflictCount > 0 ? <Badge label={`Review Sync (${conflictCount})`} tone="error" /> : null}
        {activeTrip ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Emergency SOS quick button"
            onPress={() => router.push("/(roles)/driver-emergency" as never)}
            style={{
              marginLeft: "auto",
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: spacing.sm,
              paddingVertical: 4,
              borderRadius: radius.pill,
              backgroundColor: colors.error,
            }}
          >
            <ShieldAlert size={14} color="#FFFFFF" />
            <AppText variant="labelSmall" weight="700" color="#FFFFFF">
              SOS
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {/* Driving Safety Guard */}
      {typeof parkedConfirmed === "boolean" && onToggleParked ? (
        <View
          style={{
            marginHorizontal: spacing.md,
            marginTop: spacing.xs,
            padding: spacing.sm,
            borderRadius: radius.md,
            backgroundColor: isMoving
              ? colors.warningSoft
              : parkedConfirmed
                ? colors.successSoft
                : colors.surfaceMuted,
            borderWidth: 1,
            borderColor: isMoving
              ? colors.warningText
              : parkedConfirmed
                ? colors.success
                : colors.border,
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
          }}
        >
          {isMoving ? (
            <Lock size={18} color={colors.warningText} />
          ) : parkedConfirmed ? (
            <CheckCircle2 size={18} color={colors.success} />
          ) : (
            <AlertTriangle size={18} color={colors.warningText} />
          )}
          <View style={{ flex: 1 }}>
            <AppText variant="labelMedium" weight="700">
              {isMoving
                ? `${strings.common.drivingLocked} (${Math.round(speedKph ?? 0)} km/h)`
                : parkedConfirmed
                  ? strings.common.safelyParked
                  : strings.common.drivingLocked}
            </AppText>
            <AppText variant="bodySmall" color={colors.textMuted}>
              {isMoving
                ? "Stop vehicle completely before recording student attendance or handover."
                : strings.common.confirmParkedPrompt}
            </AppText>
          </View>
          {!isMoving ? (
            <Button
              label={parkedConfirmed ? "Lock" : "Stopped"}
              size="sm"
              variant={parkedConfirmed ? "secondary" : "primary"}
              onPress={() => onToggleParked(!parkedConfirmed)}
            />
          ) : null}
        </View>
      ) : null}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: spacing.md,
          gap: spacing.md,
          paddingBottom: spacing.xxl,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {isOffline ? (
          <Card variant="subtle">
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <WifiOff size={18} color={colors.warningText} />
              <AppText variant="bodySmall" style={{ flex: 1 }}>
                {strings.common.offline} — recorded scans and stop check-ins will queue securely on
                this device.
              </AppText>
              {onRefresh ? (
                <Button
                  label={refreshing ? "..." : strings.common.refresh}
                  size="sm"
                  variant="ghost"
                  onPress={onRefresh}
                />
              ) : null}
            </View>
          </Card>
        ) : null}

        {children}
      </ScrollView>

      {/* Driver-First 5-Tab Bottom Navigation */}
      <View
        style={{
          flexDirection: "row",
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.surfaceElevated,
          paddingBottom: spacing.xs,
          paddingTop: spacing.xs,
        }}
      >
        {tabs.map((tab) => {
          const selected = activeTab === tab.key;
          const IconComponent = tab.Icon;
          return (
            <Pressable
              key={tab.key}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={tab.label}
              onPress={() => {
                if (!selected) {
                  router.replace(tab.route as never);
                }
              }}
              style={{
                flex: 1,
                minHeight: touchTargets.controlHeight,
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
              }}
            >
              <IconComponent size={20} color={selected ? colors.accent : colors.textMuted} />
              <AppText
                variant="labelSmall"
                weight={selected ? "700" : "500"}
                color={selected ? colors.accent : colors.textMuted}
                numberOfLines={1}
              >
                {tab.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </AppScreen>
  );
}
