import React, { useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { Fuel,
  Plus } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi,
  toConciseErrorMessage } from "@/api/session-client";
import { calculateFuelLogMetrics } from "@arclivo/operations/transport";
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
  createFuelLogApi,
  fetchFuelLogsApi,
  formatTransportMoney,
  hasTransportPermission,
  invalidateTransportManager,
  uploadTransportAsset,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { TransportUploadAndPreview } from "@/features/transport-manager/TransportUploadAndPreview";
import { useAuthStore } from "@/stores/auth.store";

interface FuelRow {
  id: string;
  vehicleId: string;
  vehicleNo?: string;
  fuelType: string;
  fuelDate: string;
  fuelStation: string;
  quantityLitres: number;
  pricePerUnit: number;
  totalAmountMinor: number;
  previousOdometerKm?: number | null;
  currentOdometerKm?: number | null;
  distanceKm?: number | null;
  fuelEfficiencyKmPerLitre?: number | null;
  costPerKmMinor?: number | null;
  calculationStatus: string;
  anomalyFlag: boolean;
  anomalyReason?: string | null;
  currency: string;
}

export default function TransportFuelScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [open, setOpen] = useState(false);
  const [vehicleId, setVehicleId] = useState("");
  const [station, setStation] = useState("");
  const [qty, setQty] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [prevOdo, setPrevOdo] = useState("");
  const [currOdo, setCurrOdo] = useState("");
  const [isFullTank, setIsFullTank] = useState(true);
  const [odometerCorrected, setOdometerCorrected] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [receiptName, setReceiptName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dashQuery = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
  });

  const fuelQuery = useQuery({
    queryKey: ["transport-fuel-logs", bootstrap?.school.id, epoch],
    queryFn: () => fetchFuelLogsApi(),
    enabled: Boolean(bootstrap),
  });

  const logs = (fuelQuery.data?.fuelLogs ?? []) as FuelRow[];
  const canFuel = hasTransportPermission(bootstrap, "transport.manage_fuel");

  const previewMetrics = calculateFuelLogMetrics({
    quantityLitres: Number(qty) || 0,
    pricePerUnit: Number(unitPrice) || 0,
    previousOdometerKm: prevOdo ? Number(prevOdo) : null,
    currentOdometerKm: currOdo ? Number(currOdo) : null,
    isFullTank,
    isPartialRefuel: !isFullTank,
    odometerCorrected,
  });

  const submitFuel = async () => {
    setSaving(true);
    setError(null);
    try {
      await createFuelLogApi({
        vehicleId: vehicleId || dashQuery.data?.vehicles[0]?.id,
        fuelDate: new Date().toISOString(),
        fuelStation: station.trim(),
        quantityLitres: Number(qty),
        pricePerUnit: Number(unitPrice),
        previousOdometerKm: prevOdo ? Number(prevOdo) : null,
        currentOdometerKm: currOdo ? Number(currOdo) : null,
        isFullTank,
        isPartialRefuel: !isFullTank,
        odometerCorrected,
        receiptFileAssetId: receiptId,
      });
      await fuelQuery.refetch();
      invalidateTransportManager(queryClient);
      setOpen(false);
      setStation("");
      setQty("");
      setCurrOdo("");
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Fuel Register")}
        subtitle={`${logs.length} fuel log(s)`}
        rightAction={
          canFuel ? (
            <AppButton
              compact
              variant="primary"
              label={t("Record Fuel")}
              icon={<Plus size={14} color="#FFFFFF" />}
              onPress={() => {
                const firstV = dashQuery.data?.vehicles[0];
                setVehicleId((p) => p || firstV?.id || "");
                setPrevOdo(firstV ? String(firstV.odometerKm) : "");
                setOpen(true);
              }}
            />
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={fuelQuery.isRefetching} onRefresh={() => void fuelQuery.refetch()} />}
      >
        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {fuelQuery.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          logs.map((log) => (
            <SurfaceGroup key={log.id} style={{ padding: spacing.md, gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                  <Fuel size={15} color={colors.accent} />
                  <AppText variant="bodyMedium" color={colors.textPrimary}>
                    {log.vehicleNo ?? "Vehicle"} • {log.fuelStation}
                  </AppText>
                </View>
                <AppText variant="bodyMedium" color={colors.accent} tabular>
                  {formatTransportMoney(log.totalAmountMinor, log.currency)}
                </AppText>
              </View>
              <AppText variant="micro" tone="secondary">
                {`${log.quantityLitres} L @ ${log.pricePerUnit}/L • Distance: ${log.distanceKm ?? "Unavailable"} km`}
              </AppText>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <TransportStatusBadge
                  label={
                    log.calculationStatus === "COMPUTED" && log.fuelEfficiencyKmPerLitre != null
                      ? `${log.fuelEfficiencyKmPerLitre} km/L`
                      : log.calculationStatus.replace(/_/g, " ")
                  }
                  tone={log.calculationStatus === "COMPUTED" ? "green" : "orange"}
                  isDark={isDark}
                />
                {log.anomalyFlag ? (
                  <TransportStatusBadge label="Anomaly Flagged" tone="red" isDark={isDark} />
                ) : null}
              </View>
              {log.anomalyReason ? (
                <AppText variant="micro" color={colors.error}>
                  {log.anomalyReason}
                </AppText>
              ) : null}
            </SurfaceGroup>
          ))
        )}
      </ScrollView>

      <BottomSheet visible={open} title={t("Record Fuel")} onClose={() => setOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(dashQuery.data?.vehicles ?? []).map((v) => (
              <FilterChip
                key={v.id}
                label={v.vehicleNo}
                selected={vehicleId === v.id}
                onPress={() => {
                  setVehicleId(v.id);
                  setPrevOdo(String(v.odometerKm));
                }}
              />
            ))}
          </View>
          <AppInput label="Fuel Station" value={station} onChangeText={setStation} placeholder="IndianOil / HP Pump" />
          <AppInput label="Quantity (Litres)" value={qty} onChangeText={setQty} keyboardType="numeric" placeholder="45" />
          <AppInput label="Price per Litre" value={unitPrice} onChangeText={setUnitPrice} keyboardType="numeric" placeholder="92.5" />
          <AppInput label="Previous Odometer (km)" value={prevOdo} onChangeText={setPrevOdo} keyboardType="numeric" />
          <AppInput label="Current Odometer (km)" value={currOdo} onChangeText={setCurrOdo} keyboardType="numeric" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <FilterChip label={t("Full Tank")} selected={isFullTank} onPress={() => setIsFullTank(true)} />
            <FilterChip label={t("Partial Refuel")} selected={!isFullTank} onPress={() => setIsFullTank(false)} />
            <FilterChip label={t("Odometer Corrected")} selected={odometerCorrected} onPress={() => setOdometerCorrected((p) => !p)} />
          </View>
          <SurfaceGroup style={{ padding: spacing.md, gap: 4 }}>
            <AppText variant="micro" color={colors.textPrimary}>
              Calculated Total: {formatTransportMoney(previewMetrics.totalAmountMinor)}
            </AppText>
            <AppText variant="micro" tone="secondary">
              {previewMetrics.calculationStatus === "COMPUTED"
                ? `Efficiency: ${previewMetrics.fuelEfficiencyKmPerLitre} km/L • Cost/km: ${formatTransportMoney(previewMetrics.costPerKmMinor ?? 0)}`
                : `Efficiency deferred (${previewMetrics.calculationStatus.replace(/_/g, " ")})`}
            </AppText>
          </SurfaceGroup>
          <TransportUploadAndPreview
            bucket="fuel-receipts"
            label="Fuel Receipt Attachment"
            currentFileAssetId={receiptId}
            currentFilename={receiptName}
            uploadFileHandler={(input) => uploadTransportAsset(input)}
            onUploaded={(asset) => {
              setReceiptId(asset.fileAssetId);
              setReceiptName(asset.originalFilename);
            }}
          />
          <AppButton variant="primary" loading={saving} label={t("Save")} onPress={() => void submitFuel()} />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
