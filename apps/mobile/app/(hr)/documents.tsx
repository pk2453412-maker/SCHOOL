import React from "react";
import { Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { ExternalLink, FileBadge2, Shield } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  DirectorySkeleton,
  ICON_STROKE_WIDTH,
  ListRow,
  MetricTile,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { getMobilePublicEnvironment } from "@/config/public-env";
import { useHrReports } from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";

export default function HrDocumentsScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useHrLocale();
  const { portalBaseUrl } = getMobilePublicEnvironment();
  const q = useHrReports(true);

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Documents & ID Cards")} showBack />}
    >
      {q.isLoading && !q.data ? (
        <DirectorySkeleton rows={3} />
      ) : q.isError ? (
        <ApiQueryErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("Pending Docs")}
                value={q.data?.pendingDocumentVerifications ?? 0}
                tone={(q.data?.pendingDocumentVerifications ?? 0) > 0 ? "warning" : "success"}
              />
            </View>
            <View style={{ flexBasis: "46%", flexGrow: 1, minWidth: 140 }}>
              <MetricTile
                label={t("Expiring Contracts")}
                value={q.data?.expiringContracts?.length ?? 0}
                tone={(q.data?.expiringContracts?.length ?? 0) > 0 ? "error" : "success"}
              />
            </View>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("ID Cards")} />
            <SurfaceGroup>
              <ListRow
                leading={<Shield size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                title={t("ID Cards")}
                subtitle="/portal/hr/id-cards"
                trailing={<ExternalLink size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => void Linking.openURL(`${portalBaseUrl}/portal/hr/id-cards`)}
              />
              <ListRow
                leading={<FileBadge2 size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                title={t("Certificates")}
                subtitle="/portal/hr/certificates"
                trailing={<ExternalLink size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                showDivider={false}
                onPress={() => void Linking.openURL(`${portalBaseUrl}/portal/hr/certificates`)}
              />
            </SurfaceGroup>
          </View>

          <AppButton
            label={t("View Directory")}
            onPress={() => router.push("/(hr)/employees" as never)}
          />

          <SurfaceGroup style={{ padding: spacing.md }}>
            <AppText variant="micro" tone="secondary">
              {t("Bulk ID card PDFs, custom templates, certificates, and statutory CSV/XLSX/PDF exports remain available on the web ERP.")}
            </AppText>
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
