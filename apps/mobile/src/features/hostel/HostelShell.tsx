import React, { useMemo } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  BedDouble,
  Bell,
  Building2,
  ClipboardCheck,
  Home,
  Inbox,
  MoreHorizontal,
  WifiOff,
} from "lucide-react-native";
import type { HostelWorkspaceData } from "@arclivo/operations/hostel";
import {
  AppScreen,
  AppText,
  Avatar,
  ICON_STROKE_WIDTH,
  OfflineBanner,
  ScreenHeader,
  SelectInput,
  StatusIndicator,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { createHostelCapabilities } from "./hostel-api";
import { useHostelStrings } from "./hostel-locale";

export type HostelNavTab = "home" | "hostel" | "attendance" | "requests" | "more";

export function HostelShell({
  activeTab,
  title,
  subtitle,
  data,
  selectedHostelId,
  onSelectHostelId,
  showBack = false,
  refreshing = false,
  onRefresh,
  isOffline = false,
  children,
}: {
  activeTab: HostelNavTab;
  title?: string;
  subtitle?: string;
  data?: HostelWorkspaceData;
  selectedHostelId?: string;
  onSelectHostelId?: (hostelId: string) => void;
  showBack?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  isOffline?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { colors, radius, spacing, touchTargets } = useAppTheme();
  const { deviceLocaleTag } = useAppLocale();
  const strings = useHostelStrings();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const language = usePreferencesStore((s) => s.language);
  const setLanguage = usePreferencesStore((s) => s.setLanguage);

  const wp = data?.wardenProfile;
  const schoolName = wp?.schoolName ?? bootstrap?.school.name ?? "School";
  const branchName = wp?.branchName ?? bootstrap?.branch.currentBranch?.name ?? null;
  const sessionName = wp?.academicSessionName ?? null;
  const wardenName = wp?.displayName ?? bootstrap?.user.fullName ?? strings.tr("Warden", "वार्डन");
  const activeHostel =
    data?.hostels.find((h) => h.id === selectedHostelId) ?? data?.hostels[0];
  const unreadCount = (data?.hostelNotifications ?? []).filter((n) => !n.readAt).length;

  const caps = useMemo(() => createHostelCapabilities(data?.permissions), [data?.permissions]);
  const todayLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(deviceLocaleTag, {
        weekday: "short",
        day: "2-digit",
        month: "short",
      }).format(new Date()),
    [deviceLocaleTag],
  );

    const items: Array<{
      key: HostelNavTab;
      label: string;
      route: string;
      Icon: typeof Home;
      enabled: boolean;
    }> = [
      { key: "home", label: strings.tabs.home, route: "/(roles)/hostel", Icon: Home, enabled: true },
      {
        key: "hostel",
        label: strings.tabs.hostel,
        route: "/(roles)/hostel-rooms",
        Icon: BedDouble,
        enabled: caps.canViewHostel || !data,
      },
      {
        key: "attendance",
        label: strings.tabs.attendance,
        route: "/(roles)/hostel-attendance",
        Icon: ClipboardCheck,
        enabled: caps.canMarkAttendance || caps.canViewHostel || !data,
      },
      {
        key: "requests",
        label: strings.tabs.requests,
        route: "/(roles)/hostel-requests",
        Icon: Inbox,
        enabled:
          caps.canApproveLeave ||
          caps.canIssueOutpass ||
          caps.canManageVisitors ||
          caps.canManageComplaints ||
          caps.canInspectMaintenance ||
          !data,
      },
      { key: "more", label: strings.tabs.more, route: "/(roles)/hostel-more", Icon: MoreHorizontal, enabled: true },
    ];
    const navItems = items.filter((t) => t.enabled);

  const headerSubtitle =
    subtitle ??
    [
      activeHostel?.name,
      branchName,
      sessionName,
      todayLabel,
    ]
      .filter(Boolean)
      .join(" • ");

  return (
    <AppScreen
      refreshing={refreshing}
      onRefresh={onRefresh}
      banner={<OfflineBanner isConnected={!isOffline} />}
      header={
        <View style={{ backgroundColor: colors.surface }}>
          <ScreenHeader
            title={title ?? schoolName}
            subtitle={headerSubtitle}
            pattern={showBack ? "standard" : "dashboard"}
            showBack={showBack}
            leftSlot={
              !showBack ? (
                <Avatar name={wardenName} size={36} />
              ) : undefined
            }
            rightAction={
              <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={strings.tr("Switch language", "भाषा बदलें")}
                  onPress={() => setLanguage(language === "hi" ? "en" : "hi")}
                  style={{
                    minHeight: touchTargets.compactControlHeight,
                    minWidth: touchTargets.compactControlHeight,
                    paddingHorizontal: spacing.sm,
                    borderRadius: radius.pill,
                    backgroundColor: colors.surfaceMuted,
                    borderWidth: 1,
                    borderColor: colors.border,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AppText variant="micro" style={{ fontWeight: "700" }}>
                    {language === "hi" ? "EN" : "हिं"}
                  </AppText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={strings.modules.notifications}
                  onPress={() => router.push("/(roles)/hostel-notifications" as never)}
                  style={{
                    minHeight: touchTargets.compactControlHeight,
                    minWidth: touchTargets.compactControlHeight,
                    borderRadius: radius.pill,
                    backgroundColor: colors.surfaceMuted,
                    borderWidth: 1,
                    borderColor: colors.border,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Bell size={18} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
                  {unreadCount > 0 ? (
                    <View
                      style={{
                        position: "absolute",
                        top: 4,
                        right: 4,
                        minWidth: 16,
                        height: 16,
                        borderRadius: 8,
                        backgroundColor: colors.error,
                        alignItems: "center",
                        justifyContent: "center",
                        paddingHorizontal: 3,
                      }}
                    >
                      <AppText variant="micro" color="#FFFFFF" style={{ fontSize: 10, fontWeight: "700" }}>
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </AppText>
                    </View>
                  ) : null}
                </Pressable>
              </View>
            }
          />
          {/* Context Identity Strip & Assigned Hostel Selector */}
          {(wp || (data?.hostels.length ?? 0) > 1 || isOffline) ? (
            <View
              style={{
                paddingHorizontal: spacing.lg,
                paddingBottom: spacing.sm,
                gap: spacing.xs,
                borderBottomWidth: 1,
                borderBottomColor: colors.divider,
              }}
            >
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.xs }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Building2 size={14} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                  <AppText variant="micro" numberOfLines={1}>
                    {wardenName}
                    {wp?.employeeCode ? ` (${wp.employeeCode})` : ""}
                  </AppText>
                </View>
                {activeHostel ? (
                  <StatusIndicator label={activeHostel.name} tone="accent" showIcon={false} />
                ) : null}
                {isOffline ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginLeft: "auto" }}>
                    <WifiOff size={13} color={colors.warningText} strokeWidth={ICON_STROKE_WIDTH} />
                    <AppText variant="micro" color={colors.warningText}>
                      {strings.tr("Offline mode", "ऑफ़लाइन मोड")}
                    </AppText>
                  </View>
                ) : null}
              </View>
              {data && data.hostels.length > 1 && onSelectHostelId ? (
                <SelectInput
                  label={strings.tr("Assigned hostel", "नियत छात्रावास")}
                  value={activeHostel?.id ?? ""}
                  options={data.hostels.map((h) => ({ label: h.name, value: h.id }))}
                  onSelect={onSelectHostelId}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      }
      footer={
        <View
          style={{
            flexDirection: "row",
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.surfaceElevated,
            paddingTop: spacing.xs,
            paddingBottom: spacing.xs,
          }}
        >
          {navItems.map((item) => {
            const selected = activeTab === item.key;
            const Icon = item.Icon;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={item.label}
                onPress={() => {
                  if (!selected) router.replace(item.route as never);
                }}
                style={{
                  flex: 1,
                  minHeight: touchTargets.controlHeight,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 2,
                }}
              >
                <Icon
                  size={20}
                  color={selected ? colors.accent : colors.textSecondary}
                  strokeWidth={ICON_STROKE_WIDTH}
                />
                <AppText
                  variant="micro"
                  color={selected ? colors.accent : colors.textSecondary}
                  numberOfLines={1}
                  style={{ fontSize: 11, fontWeight: selected ? "700" : "500" }}
                >
                  {item.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      }
    >
      {children}
    </AppScreen>
  );
}
