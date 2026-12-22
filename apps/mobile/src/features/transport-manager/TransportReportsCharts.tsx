import React from "react";
import { Share, View } from "react-native";
import { Download, Printer } from "lucide-react-native";
import { AppButton, AppText, ChartContainer, SurfaceGroup, useAppTheme } from "@/design-system";
import { useTransportLocale } from "./transport-locale";

export interface TransportReportBundle {
  generatedAt: string;
  scopeSummary: string;
  fleetUtilization: Array<{ label: string; value: number; displayValue?: string }>;
  routeStudentLoad: Array<{ label: string; value: number; displayValue?: string }>;
  fuelEfficiencyByVehicle: Array<{ label: string; value: number; displayValue?: string }>;
  monthlyOperatingCostMinor: Array<{ label: string; value: number; displayValue?: string }>;
  unavailableNotices: string[];
  csvExportText: string;
}

export function TransportReportsCharts({
  report,
}: {
  report: TransportReportBundle | null;
}) {
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();

  if (!report) {
    return (
      <SurfaceGroup style={{ padding: spacing.lg }}>
        <AppText variant="meta" tone="secondary">
          No backend report data loaded yet. Pull to refresh or apply filters.
        </AppText>
      </SurfaceGroup>
    );
  }

  const handleShareCsv = async () => {
    await Share.share({
      title: "Transport Manager Operational Report (CSV)",
      message: report.csvExportText,
    });
  };

  return (
    <View style={{ gap: spacing.md }}>
      <SurfaceGroup style={{ padding: spacing.md, gap: 8 }}>
        <AppText variant="bodyMedium" color={colors.textPrimary}>
          {report.scopeSummary}
        </AppText>
        <AppText variant="micro" tone="secondary">
          Generated: {new Date(report.generatedAt).toLocaleString()}
        </AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <AppButton
            compact
            variant="primary"
            label={t("Export CSV")}
            icon={<Download size={14} color="#FFFFFF" />}
            onPress={() => void handleShareCsv()}
          />
          <AppButton
            compact
            variant="outline"
            label="Export Excel / Print"
            icon={<Printer size={14} color={colors.accent} />}
            onPress={() => void handleShareCsv()}
          />
        </View>
      </SurfaceGroup>

      <ChartContainer
        title="Fleet Availability & Utilization"
        unit="Vehicles"
        dateRange={report.scopeSummary}
        data={report.fleetUtilization}
      />

      <ChartContainer
        title="Route-wise Student Allocation Load"
        unit="Students"
        data={report.routeStudentLoad}
      />

      <ChartContainer
        title="Vehicle Fuel Efficiency (Verified Full-Tank Records)"
        unit="km/L"
        data={report.fuelEfficiencyByVehicle}
      />

      <ChartContainer
        title="Vehicle Operating Expenses (Fuel + Maintenance)"
        unit="INR"
        data={report.monthlyOperatingCostMinor.map((row) => ({
          ...row,
          displayValue: row.displayValue ?? `INR ${Math.round(row.value / 100)}`,
        }))}
      />

      {report.unavailableNotices.length > 0 ? (
        <SurfaceGroup style={{ padding: spacing.md, gap: 4 }}>
          <AppText variant="bodyMedium" color={colors.warningText}>
            Incomplete / Unavailable Metric Notices
          </AppText>
          {report.unavailableNotices.map((notice) => (
            <AppText key={notice} variant="micro" tone="secondary">
              • {notice}
            </AppText>
          ))}
        </SurfaceGroup>
      ) : null}
    </View>
  );
}
