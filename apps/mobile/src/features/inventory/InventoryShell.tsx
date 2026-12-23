import React, { useMemo } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  Boxes,
  ClipboardList,
  Home,
  MoreHorizontal,
  ScanBarcode,
} from "lucide-react-native";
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
import { useAuthStore } from "@/stores/auth.store";
import { useInventoryCapabilities, type InventoryWorkspaceData } from "./inventory-api";
import { useInventoryStrings } from "./inventory-locale";

export type InventoryNavTab = "home" | "inventory" | "scan" | "requests" | "more";

export function InventoryShell({
  activeTab,
  title,
  subtitle,
  data,
  selectedWarehouseId,
  onSelectWarehouseId,
  showBack = false,
  refreshing = false,
  onRefresh,
  isOffline = false,
  children,
}: {
  activeTab: InventoryNavTab;
  title?: string;
  subtitle?: string;
  data?: InventoryWorkspaceData;
  selectedWarehouseId?: string;
  onSelectWarehouseId?: (id: string) => void;
  showBack?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  isOffline?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const strings = useInventoryStrings();
  const caps = useInventoryCapabilities();

  const school = bootstrap?.school?.name ?? "Arclivo School";
  const branch = bootstrap?.branch?.currentBranch?.name ?? strings.tr("Main Campus", "मुख्य शाखा");
  const managerName = data?.employeeSelfSummary?.displayName ?? bootstrap?.user.fullName ?? strings.header.manager;

  const tabs = useMemo(
    () =>
      [
        { id: "home" as const, label: strings.tabs.home, route: "/(roles)/inventory", Icon: Home, visible: true },
        { id: "inventory" as const, label: strings.tabs.inventory, route: "/(roles)/inventory-items", Icon: Boxes, visible: caps.canView || caps.canViewAssets },
        { id: "scan" as const, label: strings.tabs.scan, route: "/(roles)/inventory-scan", Icon: ScanBarcode, visible: caps.canView || caps.canViewAssets },
        { id: "requests" as const, label: strings.tabs.requests, route: "/(roles)/inventory-requests", Icon: ClipboardList, visible: caps.canView || caps.canViewProcurement },
        { id: "more" as const, label: strings.tabs.more, route: "/(roles)/inventory-more", Icon: MoreHorizontal, visible: true },
      ].filter((t) => t.visible),
    [caps, strings.tabs],
  );

  const storeOptions = useMemo(
    () => (data?.warehouses ?? []).map((w) => ({ value: w.id, label: `${w.name} (${w.code})` })),
    [data?.warehouses],
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppScreen
        refreshing={refreshing}
        onRefresh={onRefresh}
        header={
          <ScreenHeader
            title={title ?? strings.dashboard.title}
            subtitle={subtitle ?? `${school} · ${branch}`}
            showBack={showBack}
            onBack={showBack ? () => router.back() : undefined}
            rightAction={
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Toggle language"
                  onPress={() => void strings.setLanguage(strings.isHi ? "en" : "hi")}
                  style={{
                    minHeight: 36,
                    minWidth: 36,
                    paddingHorizontal: 8,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: colors.borderStrong,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.surfaceMuted,
                  }}
                >
                  <AppText variant="micro" style={{ fontWeight: "700" }}>
                    {strings.isHi ? "EN" : "हि"}
                  </AppText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Notifications"
                  onPress={() => router.push("/(roles)/inventory-notifications")}
                  style={{
                    minHeight: 36,
                    minWidth: 36,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: colors.borderStrong,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.surfaceMuted,
                  }}
                >
                  <Bell size={16} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />
                </Pressable>
              </View>
            }
          />
        }
      >
        <View style={{ gap: spacing.md, paddingBottom: 88 }}>
          {isOffline ? <OfflineBanner isConnected={false} /> : null}

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: spacing.sm,
              padding: spacing.sm,
              borderRadius: 14,
              backgroundColor: colors.surfaceElevated,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flex: 1 }}>
              <Avatar name={managerName} size={32} />
              <View style={{ flex: 1 }}>
                <AppText variant="buttonLabel" numberOfLines={1}>{managerName}</AppText>
                <AppText variant="micro" tone="secondary" numberOfLines={1}>
                  {strings.header.manager} · {data?.employeeSelfSummary?.employeeCode ?? new Date().toISOString().slice(0, 10)}
                </AppText>
              </View>
            </View>
            <StatusIndicator label={branch} tone="info" />
          </View>

          {storeOptions.length > 0 && onSelectWarehouseId ? (
            <SelectInput
              label={strings.header.store}
              value={selectedWarehouseId ?? data?.activeWarehouseId ?? storeOptions[0]!.value}
              options={storeOptions}
              onSelect={onSelectWarehouseId}
            />
          ) : null}

          {!caps.canView && !caps.canViewAssets ? (
            <StatusIndicator label={strings.unauthorized} tone="error" />
          ) : (
            children
          )}
        </View>
      </AppScreen>

      <View
        style={{
          flexDirection: "row",
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.surfaceElevated,
          paddingVertical: 6,
          paddingHorizontal: 4,
        }}
      >
        {tabs.map((tab) => {
          const active = tab.id === activeTab;
          const Icon = tab.Icon;
          return (
            <Pressable
              key={tab.id}
              onPress={() => router.replace(tab.route as never)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{
                flex: 1,
                minHeight: 46,
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                borderRadius: 10,
                backgroundColor: active ? colors.accentSoft : "transparent",
              }}
            >
              <Icon size={18} color={active ? colors.accent : colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />
              <AppText
                variant="micro"
                numberOfLines={1}
                style={{ color: active ? colors.accent : colors.textSecondary, fontWeight: active ? "700" : "500" }}
              >
                {tab.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
