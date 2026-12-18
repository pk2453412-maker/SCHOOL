import React from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Package } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SecondaryButton,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

export default function EmployeeAssetsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["employee-assets", epoch],
    queryFn: () =>
      mobileApi.get<{
        assets?: Array<{
          id: string;
          assetTag?: string;
          itemName: string;
          assignedAt?: string;
          condition?: string;
        }>;
      }>("/api/v1/school/self-service/employee/assets"),
  });

  const assets = query.data?.assets ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title={t("Assets")} showBack />}
    >
      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : assets.length === 0 ? (
        <EmptyState title="No assets assigned" />
      ) : (
        <>
          <SurfaceGroup>
            {assets.map((asset, idx) => (
              <ListRow
                key={asset.id}
                title={asset.itemName}
                subtitle={[
                  asset.assetTag ? `Tag ${asset.assetTag}` : null,
                  asset.assignedAt ? `Assigned ${asset.assignedAt.slice(0, 10)}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                leading={<Package size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  asset.condition ? (
                    <StatusIndicator label={asset.condition} tone="info" showIcon={false} />
                  ) : undefined
                }
                showDivider={idx < assets.length - 1}
              />
            ))}
          </SurfaceGroup>
          <SecondaryButton
            label="Report issue"
            onPress={() => router.push("/(shared)/requests")}
          />
        </>
      )}
    </AppScreen>
  );
}
