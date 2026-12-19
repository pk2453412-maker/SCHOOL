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
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/design-system";

export default function EmployeeAssetsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["employee-assets", epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{
        assignments?: Array<{
          id: string;
          assignedAt: string;
          status: string;
          location?: string | null;
          asset: {
            id: string;
            assetCode: string;
            name: string;
            serialNumber?: string | null;
            condition?: string | null;
          };
        }>;
      }>("/api/v1/school/self-service/employee/assets", { signal }),
  });

  const assignments = query.data?.assignments ?? [];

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
      ) : assignments.length === 0 ? (
        <EmptyState title={t("No assets assigned")} />
      ) : (
        <>
          <SurfaceGroup>
            {assignments.map((item, idx) => (
              <ListRow
                key={item.id}
                title={item.asset.name}
                subtitle={[
                  item.asset.assetCode ? `Code ${item.asset.assetCode}` : null,
                  item.assignedAt ? `${t("Assigned")}: ${item.assignedAt.slice(0, 10)}` : null,
                  item.location,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                leading={<Package size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  item.asset.condition ? (
                    <StatusIndicator label={item.asset.condition} tone="info" showIcon={false} />
                  ) : undefined
                }
                showDivider={idx < assignments.length - 1}
              />
            ))}
          </SurfaceGroup>
          <SecondaryButton
            label={t("Report Issue")}
            onPress={() => router.push("/(shared)/requests")}
          />
        </>
      )}
    </AppScreen>
  );
}
