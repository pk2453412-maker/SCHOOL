import React from "react";
import { Linking, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function AdminReportsScreen() {
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const { portalBaseUrl } = getMobilePublicEnvironment();

  const query = useQuery({
    queryKey: ["admin-saved-reports", epoch],
    queryFn: () =>
      mobileApi.get<{
        reports?: Array<{ id: string; name: string; description?: string; templateCode?: string }>;
      }>("/api/v1/school/reports"),
  });

  const reports = query.data?.reports ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title={t("Reports")} subtitle="Authorized school analytics" />}
    >
      {query.isLoading ? (
        <AppSkeleton lines={4} height={46} />
      ) : query.isError ? (
        <AppErrorState message="Could not load school reports." onRetry={() => void query.refetch()} />
      ) : reports.length === 0 ? (
        <AppEmptyState
          title="No saved reports"
          description="Custom analytical builders and complex pivots open cleanly in the desktop web portal."
          actionLabel="Open Web Analytics"
          onAction={() => void Linking.openURL(`${portalBaseUrl}/portal/analytics`)}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {reports.map((rep) => (
            <AppCard key={rep.id} title={rep.name} subtitle={rep.templateCode ?? "Saved Report"}>
              {rep.description ? (
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>{rep.description}</Text>
              ) : null}
              <AppButton
                label="Open Full Interactive Pivot on Web"
                variant="secondary"
                onPress={() => void Linking.openURL(`${portalBaseUrl}/portal/analytics`)}
                icon={<ExternalLink size={15} color={colors.accent} />}
              />
            </AppCard>
          ))}
        </View>
      )}
    </AppScreen>
  );
}
