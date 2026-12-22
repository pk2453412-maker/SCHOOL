import React, { useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { CheckCircle2,
  Plus,
  ShieldAlert,
  Wrench } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi,
  toConciseErrorMessage } from "@/api/session-client";
import {
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  FilterChip,
  ScreenHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  AppInput,
  ErrorBanner,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import {
  createMaintenanceRecordApi,
  fetchMaintenanceRecordsApi,
  hasTransportPermission,
  invalidateTransportManager,
  updateMaintenanceLifecycleApi,
  uploadTransportAsset,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { TransportUploadAndPreview } from "@/features/transport-manager/TransportUploadAndPreview";
import { useAuthStore } from "@/stores/auth.store";

interface MaintenanceRow {
  id: string;
  vehicleId: string;
  vehicleNo?: string;
  vehicleName?: string;
  vehicleStatus?: string;
  category: string;
  reportedIssue: string;
  maintenanceDate: string;
  serviceProvider?: string | null;
  expectedCostMinor?: number | null;
  actualCostMinor?: number | null;
  nextServiceDate?: string | null;
  invoiceFileAssetId?: string | null;
  status: string;
  clearanceStatus: string;
  vehicleRestoredAfterClearance: boolean;
}

export default function TransportMaintenanceScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [open, setOpen] = useState(false);
  const [vehicleId, setVehicleId] = useState("");
  const [category, setCategory] = useState("SCHEDULED_SERVICING");
  const [reportedIssue, setReportedIssue] = useState("");
  const [vendor, setVendor] = useState("");
  const [expectedCost, setExpectedCost] = useState("");
  const [nextDate, setNextDate] = useState("");
  const [markUnavailable, setMarkUnavailable] = useState(true);
  const [invoiceAssetId, setInvoiceAssetId] = useState<string | null>(null);
  const [invoiceName, setInvoiceName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dashQuery = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
  });

  const maintQuery = useQuery({
    queryKey: ["transport-maintenance-records", bootstrap?.school.id, epoch],
    queryFn: () => fetchMaintenanceRecordsApi(),
    enabled: Boolean(bootstrap),
  });

  const records = (maintQuery.data?.maintenanceRecords ?? []) as MaintenanceRow[];
  const canMaint = hasTransportPermission(bootstrap, "transport.manage_maintenance");

  const createMaint = async () => {
    setSaving(true);
    setError(null);
    try {
      await createMaintenanceRecordApi({
        vehicleId: vehicleId || dashQuery.data?.vehicles[0]?.id,
        category,
        reportedIssue,
        maintenanceDate: new Date().toISOString().slice(0, 10),
        serviceProvider: vendor.trim() || null,
        expectedCostMinor: expectedCost ? Math.round(Number(expectedCost) * 100) : null,
        nextServiceDate: nextDate.trim() || null,
        markVehicleUnavailable: markUnavailable,
      });
      await maintQuery.refetch();
      invalidateTransportManager(queryClient);
      setOpen(false);
      setReportedIssue("");
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const runLifecycle = async (recordId: string, action: string, extra?: Record<string, unknown>) => {
    setError(null);
    try {
      await updateMaintenanceLifecycleApi(recordId, { action, ...extra });
      await maintQuery.refetch();
      invalidateTransportManager(queryClient);
    } catch (err) {
      setError(toConciseErrorMessage(err));
    }
  };

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Maintenance")}
        subtitle={`${records.length} service record(s)`}
        rightAction={
          canMaint ? (
            <AppButton
              compact
              variant="primary"
              label={t("Schedule Maintenance")}
              icon={<Plus size={14} color="#FFFFFF" />}
              onPress={() => {
                setVehicleId((p) => p || dashQuery.data?.vehicles[0]?.id || "");
                setOpen(true);
              }}
            />
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={maintQuery.isRefetching} onRefresh={() => void maintQuery.refetch()} />}
      >
        <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.warningText, backgroundColor: colors.warningSoft, gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <ShieldAlert size={16} color={colors.warningText} />
            <AppText variant="bodyMedium" color={colors.textPrimary}>
              Clearance Gate Active
            </AppText>
          </View>
          <AppText variant="micro" tone="secondary">
            {t("Invoice upload alone does not restore vehicle availability")}. Authorized inspection clearance is mandatory after service completion.
          </AppText>
        </SurfaceGroup>

        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {maintQuery.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          records.map((rec) => (
            <SurfaceGroup key={rec.id} style={{ padding: spacing.md, gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Wrench size={15} color={colors.accent} />
                    <AppText variant="bodyMedium" color={colors.textPrimary}>
                      {rec.vehicleNo || "Vehicle"} • {rec.category.replace(/_/g, " ")}
                    </AppText>
                  </View>
                  <AppText variant="micro" color={colors.textPrimary}>
                    {rec.reportedIssue}
                  </AppText>
                  <AppText variant="micro" tone="secondary">
                    {[rec.serviceProvider ?? "Internal Workshop", rec.maintenanceDate.slice(0, 10), rec.nextServiceDate ? `Next: ${rec.nextServiceDate.slice(0, 10)}` : null].filter(Boolean).join(" • ")}
                  </AppText>
                </View>
                <TransportStatusBadge label={rec.status} status={rec.status === "CLEARED" ? "AVAILABLE" : "UNDER_MAINTENANCE"} isDark={isDark} />
              </View>

              {canMaint && rec.status !== "CLEARED" && rec.status !== "CANCELLED" ? (
                <View style={{ gap: 8 }}>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {rec.status === "SCHEDULED" ? (
                      <AppButton compact variant="outline" label="Start Repair" onPress={() => void runLifecycle(rec.id, "START")} />
                    ) : null}
                    {rec.status === "IN_PROGRESS" ? (
                      <AppButton compact variant="secondary" label={t("Complete Work")} onPress={() => void runLifecycle(rec.id, "COMPLETE_WORK")} />
                    ) : null}
                    {rec.status === "WORK_COMPLETED" ? (
                      <AppButton
                        compact
                        variant="primary"
                        label={t("Authorize & Restore Vehicle")}
                        icon={<CheckCircle2 size={14} color="#FFFFFF" />}
                        onPress={() => void runLifecycle(rec.id, "CLEAR_AND_RESTORE")}
                      />
                    ) : null}
                  </View>
                  <TransportUploadAndPreview
                    bucket="maintenance-invoices"
                    label="Service Invoice (Upload does not bypass clearance)"
                    currentFileAssetId={rec.invoiceFileAssetId ?? invoiceAssetId}
                    currentFilename={invoiceName}
                    uploadFileHandler={(input) => uploadTransportAsset(input)}
                    onUploaded={(asset) => {
                      setInvoiceAssetId(asset.fileAssetId);
                      setInvoiceName(asset.originalFilename);
                      void runLifecycle(rec.id, "UPLOAD_INVOICE", { invoiceFileAssetId: asset.fileAssetId });
                    }}
                  />
                </View>
              ) : null}
            </SurfaceGroup>
          ))
        )}
      </ScrollView>

      <BottomSheet visible={open} title={t("Schedule Maintenance")} onClose={() => setOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(dashQuery.data?.vehicles ?? []).map((v) => (
              <FilterChip key={v.id} label={v.vehicleNo} selected={vehicleId === v.id} onPress={() => setVehicleId(v.id)} />
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(["SCHEDULED_SERVICING", "PREVENTIVE", "BREAKDOWN_REPAIR", "TYRE", "BATTERY", "MECHANICAL", "ELECTRICAL", "CLEANING", "GPS_SERVICING"] as const).map((cat) => (
              <FilterChip key={cat} label={cat.replace(/_/g, " ")} selected={category === cat} onPress={() => setCategory(cat)} />
            ))}
          </View>
          <AppInput label="Reported Issue / Job Card" value={reportedIssue} onChangeText={setReportedIssue} placeholder="Describe service or repair scope" />
          <AppInput label="Service Provider / Garage" value={vendor} onChangeText={setVendor} placeholder="Authorized dealer or workshop" />
          <AppInput label="Expected Cost (INR)" value={expectedCost} onChangeText={setExpectedCost} keyboardType="numeric" />
          <AppInput label="Next Service Due Date (YYYY-MM-DD)" value={nextDate} onChangeText={setNextDate} placeholder="2027-04-01" />
          <AppButton
            variant={markUnavailable ? "danger" : "outline"}
            label={markUnavailable ? "Mark Vehicle UNDER_MAINTENANCE Immediately" : "Keep Vehicle Scheduled Until Garage Drop"}
            onPress={() => setMarkUnavailable((p) => !p)}
          />
          <AppButton variant="primary" loading={saving} label={t("Save")} onPress={() => void createMaint()} />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
