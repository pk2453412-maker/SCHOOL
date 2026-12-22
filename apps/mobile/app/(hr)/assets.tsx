import React from "react";
import { Package } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useHrAssets } from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";

export default function HrAssetsScreen() {
  const { colors } = useAppTheme();
  const { t } = useHrLocale();
  const q = useHrAssets(true);
  const assets = q.data?.assets ?? [];

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Employee Assets")} showBack />}
    >
      {q.isLoading ? (
        <DirectorySkeleton rows={5} />
      ) : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : assets.length === 0 ? (
        <EmptyState title={t("No school assets found")} />
      ) : (
        <SurfaceGroup>
          {assets.map((asset, idx, arr) => (
            <ListRow
              key={asset.id}
              leading={<Package size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              title={asset.name}
              subtitle={[
                asset.assetCode ?? asset.asset_code,
                asset.category,
                asset.assignedToName ? `Assigned: ${asset.assignedToName}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              trailing={
                <StatusIndicator
                  label={asset.status}
                  tone={asset.status === "ASSIGNED" || asset.status === "ACTIVE" ? "success" : "info"}
                  showIcon={false}
                />
              }
              showDivider={idx < arr.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
