import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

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
      header={<AppHeader title={t("My assets")} showBack />}
    >
      {query.isLoading ? (
        <AppSkeleton lines={4} height={42} />
      ) : query.isError ? (
        <AppErrorState message="Could not load assigned school assets." onRetry={() => void query.refetch()} />
      ) : assets.length === 0 ? (
        <AppEmptyState
          title="No assets assigned"
          description="School laptops, equipment, and issued inventory assigned to you will appear here."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {assets.map((asset) => (
            <AppCard
              key={asset.id}
              title={asset.itemName}
              subtitle={[asset.assetTag ? `Tag ${asset.assetTag}` : null, asset.condition]
                .filter(Boolean)
                .join(" • ")}
            >
              {asset.assignedAt ? (
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                  Assigned {asset.assignedAt.slice(0, 10)}
                </Text>
              ) : null}
              <AppButton
                label="Report Maintenance Issue"
                variant="secondary"
                onPress={() => router.push("/(shared)/requests")}
              />
            </AppCard>
          ))}
        </View>
      )}
    </AppScreen>
  );
}
