import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useNetInfo } from "@react-native-community/netinfo";
import {
  ApiQueryErrorState,
  AppText,
  EmptyState,
  MetricTile,
  Skeleton,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import { StockStatusBadge } from "../InventoryBadges";
import { InventoryOfflinePanel } from "../InventoryOfflinePanel";
import { InventoryShell } from "../InventoryShell";
import { useInventoryCapabilities, useInventoryWorkspace } from "../inventory-api";
import { useInventoryStrings } from "../inventory-locale";

export function InventoryHomeScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const strings = useInventoryStrings();
  const caps = useInventoryCapabilities();
  const isOffline = useNetInfo().isConnected === false;
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string | undefined>(undefined);
  const [offlineRev, setOfflineRev] = useState(0);

  const ws = useInventoryWorkspace(selectedWarehouseId);
  const data = ws.data;
  const ov = data?.overview;

  const quickActions = useMemo(
    () =>
      [
        { label: strings.tr("Scan Barcode / QR", "बारकोड व QR स्कैन"), route: "/(roles)/inventory-scan", visible: true },
        { label: strings.actions.inward, route: "/(roles)/inventory-inward", visible: caps.canReceive },
        { label: strings.actions.outward, route: "/(roles)/inventory-outward", visible: caps.canIssue },
        { label: strings.actions.returns, route: "/(roles)/inventory-returns", visible: caps.canReceive },
        { label: strings.actions.requests, route: "/(roles)/inventory-requests", visible: caps.canView },
        { label: strings.actions.requisitions, route: "/(roles)/inventory-requisitions", visible: caps.canViewProcurement },
        { label: strings.actions.purchaseOrders, route: "/(roles)/inventory-orders", visible: caps.canViewProcurement },
        { label: strings.actions.goodsReceipts, route: "/(roles)/inventory-receipts", visible: caps.canReceiveProcurement },
        { label: strings.actions.transfers, route: "/(roles)/inventory-transfers", visible: caps.canTransfer || caps.canApproveTransfers || caps.canReceive },
        { label: strings.actions.assets, route: "/(roles)/inventory-assets", visible: caps.canViewAssets },
        { label: strings.actions.audit, route: "/(roles)/inventory-audit", visible: caps.canStocktake },
        { label: strings.actions.damage, route: "/(roles)/inventory-damage", visible: caps.canUpdate },
      ].filter((q) => q.visible),
    [caps, strings],
  );

  const scope = `${bootstrap?.school?.id ?? "s"}:${bootstrap?.user.id ?? "u"}`;

  return (
    <InventoryShell
      activeTab="home"
      data={data}
      selectedWarehouseId={selectedWarehouseId}
      onSelectWarehouseId={setSelectedWarehouseId}
      refreshing={ws.isRefetching}
      onRefresh={() => void ws.refetch()}
      isOffline={isOffline}
    >
      <InventoryOfflinePanel
        scope={scope}
        revision={offlineRev}
        onSynced={() => {
          setOfflineRev((r) => r + 1);
          void ws.refetch();
        }}
      />

      {ws.isLoading && !data ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={92} />
          <Skeleton height={92} />
        </View>
      ) : ws.isError && !data ? (
        <ApiQueryErrorState error={ws.error} onRetry={() => void ws.refetch()} />
      ) : null}

      {data ? (
        <>
          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.dashboard.overview}</AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              <MetricTile
                label={strings.tr("Total Items", "कुल सामान")}
                value={String(ov?.totalItems ?? 0)}
                onPress={() => router.push("/(roles)/inventory-items")}
              />
              <MetricTile
                label={strings.tr("Available Stock", "उपलब्ध स्टॉक")}
                value={ov?.totalAvailableFormatted ?? "0"}
                onPress={() => router.push("/(roles)/inventory-items")}
              />
              <MetricTile
                label={strings.tr("Stores / Suppliers", "भंडार / आपूर्तिकर्ता")}
                value={`${ov?.totalStores ?? 0} / ${ov?.totalSuppliers ?? 0}`}
                onPress={() => router.push("/(roles)/inventory-stores")}
              />
              {caps.canViewAssets ? (
                <MetricTile
                  label={strings.tr("Assets (Assigned)", "संपत्ति (आवंटित)")}
                  value={`${ov?.totalAssets ?? 0} (${ov?.assignedAssets ?? 0})`}
                  onPress={() => router.push("/(roles)/inventory-assets")}
                />
              ) : null}
            </View>
          </SurfaceGroup>

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.dashboard.today}</AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              <MetricTile
                label={strings.tr("Received / Issued Today", "आज प्राप्ति / निर्गमन")}
                value={`${ov?.todayReceivedCount ?? 0} / ${ov?.todayIssuedCount ?? 0}`}
                onPress={() => router.push("/(roles)/inventory-inward")}
              />
              <MetricTile
                label={strings.tr("Pending Issues / Transfers", "लंबित अनुरोध / स्थानांतरण")}
                value={`${ov?.pendingIssueRequests ?? 0} / ${ov?.pendingTransfers ?? 0}`}
                onPress={() => router.push("/(roles)/inventory-requests")}
              />
              {caps.canViewProcurement || caps.canViewAssets ? (
                <MetricTile
                  label={strings.tr("Pending POs / Work Orders", "लंबित आदेश / रखरखाव")}
                  value={`${ov?.pendingPurchaseOrders ?? 0} / ${ov?.openWorkOrders ?? 0}`}
                  onPress={() => router.push(caps.canViewProcurement ? "/(roles)/inventory-orders" : "/(roles)/inventory-maintenance")}
                />
              ) : null}
            </View>
            <StatusIndicator
              label={`${strings.tr("Reserved Stock", "आरक्षित स्टॉक")}: ${ov?.totalReservedFormatted ?? "0"} · ${strings.tr("Categories", "श्रेणियाँ")}: ${ov?.activeCategories ?? 0}`}
              tone="info"
            />
          </SurfaceGroup>

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.dashboard.alerts}</AppText>
            {data.alerts.length === 0 ? (
              <EmptyState title={strings.dashboard.noAlerts} />
            ) : (
              data.alerts.map((al) => (
                <Pressable
                  key={al.id}
                  onPress={() => router.push(al.targetRoute as never)}
                  style={{
                    padding: spacing.sm,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: al.severity === "URGENT" ? colors.error : colors.warning,
                    backgroundColor: al.severity === "URGENT" ? colors.errorSoft : colors.warningSoft,
                    gap: 4,
                  }}
                >
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <AppText variant="buttonLabel" style={{ flex: 1 }}>{al.title}</AppText>
                    <StockStatusBadge status={al.severity === "URGENT" ? "OUT_OF_STOCK" : "LOW_STOCK"} compact />
                  </View>
                  <AppText variant="micro" tone="secondary">{al.detail}</AppText>
                </Pressable>
              ))
            )}
          </SurfaceGroup>

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.dashboard.quickActions}</AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {quickActions.map((qa) => (
                <Pressable
                  key={qa.route}
                  onPress={() => router.push(qa.route as never)}
                  accessibilityRole="button"
                  style={{
                    minWidth: 138,
                    flexGrow: 1,
                    minHeight: 46,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.borderStrong,
                    backgroundColor: colors.surfaceElevated,
                    justifyContent: "center",
                  }}
                >
                  <AppText variant="bodyMedium" numberOfLines={1}>{qa.label}</AppText>
                </Pressable>
              ))}
            </View>
          </SurfaceGroup>
        </>
      ) : null}
    </InventoryShell>
  );
}
