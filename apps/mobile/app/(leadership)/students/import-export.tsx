import React, { useState } from "react";
import { Linking, View } from "react-native";
import { useMutation } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Upload } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  PermissionDeniedState,
  SectionHeader,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAdminLocale } from "@/features/admin/admin-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

const REPORT_TYPES = [
  "DIRECTORY",
  "CLASS_WISE",
  "BRANCH_WISE",
  "ADMISSION_RECORDS",
  "GUARDIAN_CONTACTS",
  "ENROLLMENT_HISTORY",
  "CERTIFICATES",
] as const;

type ReportType = (typeof REPORT_TYPES)[number];
type ExportFormat = "CSV" | "XLSX" | "PDF";

export default function StudentImportExportScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const { apiBaseUrl, portalBaseUrl } = getMobilePublicEnvironment();
  const caps = useMobileCapabilities();

  const [reportType, setReportType] = useState<ReportType>("DIRECTORY");
  const [format, setFormat] = useState<ExportFormat>("CSV");
  const [lastExportMsg, setLastExportMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const exportM = useMutation({
    mutationFn: () =>
      mobileApi.post<{
        downloadUrl?: string;
        fileName?: string;
        rowCount?: number;
      }>("/api/v1/school/students/export", {
        reportType,
        format,
        branchId: bootstrap?.branch.currentBranch?.id || undefined,
        academicSessionId: bootstrap?.academicSession.currentSession?.id || undefined,
      }),
    onSuccess: (res) => {
      const msg = `${reportType.replace(/_/g, " ")} (${format}) generated${typeof res.rowCount === "number" ? ` — ${res.rowCount} rows` : ""}.`;
      setLastExportMsg(msg);
      setNotice({ text: msg, tone: "success" });
      if (res.downloadUrl) {
        const target = res.downloadUrl.startsWith("http")
          ? res.downloadUrl
          : `${apiBaseUrl}${res.downloadUrl}`;
        void Linking.openURL(target);
      }
    },
    onError: (err) => {
      setNotice({ text: t(toConciseErrorMessage(err, "Export failed.")), tone: "error" });
    },
  });

  if (!caps.canViewStudents) {
    return (
      <AppScreen header={<AppHeader title={t("Bulk Import & Export")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen header={<AppHeader title={t("Bulk Import & Export")} subtitle={bootstrap?.school.name} showBack />}>
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      <View style={{ gap: spacing.lg }}>
        {/* Export */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Export Student Data" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
            {REPORT_TYPES.map((rt) => (
              <FilterChip
                key={rt}
                label={rt.replace(/_/g, " ")}
                selected={reportType === rt}
                onPress={() => setReportType(rt)}
              />
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            {(["CSV", "XLSX", "PDF"] as const).map((fmt) => (
              <FilterChip key={fmt} label={fmt} selected={format === fmt} onPress={() => setFormat(fmt)} />
            ))}
          </View>
          <AppButton
            label={format === "PDF" ? t("Export PDF") : t("Export CSV")}
            icon={<Download size={16} color={colors.surface} strokeWidth={ICON_STROKE_WIDTH} />}
            loading={exportM.isPending}
            disabled={exportM.isPending}
            onPress={() => exportM.mutate()}
          />
          {lastExportMsg ? (
            <AppText variant="micro" tone="secondary">
              {lastExportMsg}
            </AppText>
          ) : null}
        </View>

        {/* Templates & Import */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Import Templates & Upload" />
          <SurfaceGroup>
            <ListRow
              title="Student Import Template (CSV)"
              subtitle="Approved column headers for bulk intake"
              leading={<FileSpreadsheet size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() =>
                void Linking.openURL(`${apiBaseUrl}/api/v1/school/students/import?template=csv`)
              }
            />
            <ListRow
              title="Student Import Template (XLSX)"
              subtitle="Excel workbook template"
              leading={<FileSpreadsheet size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() =>
                void Linking.openURL(`${apiBaseUrl}/api/v1/school/students/import?template=xlsx`)
              }
            />
            <ListRow
              title="Open Bulk Import Studio (Web)"
              subtitle="Multi-column mapping, row preview & error report"
              leading={<Upload size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => void Linking.openURL(`${portalBaseUrl}/portal/students`)}
            />
          </SurfaceGroup>
          <AppText variant="micro" tone="secondary">
            Large CSV/XLSX parsing, duplicate checking, and column mapping reuse the server-side import pipeline via the secure web studio on mobile browsers until native document-picker upload is enabled.
          </AppText>
        </View>
      </View>
    </AppScreen>
  );
}
