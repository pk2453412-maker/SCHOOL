import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Fuel, Plus, Wrench } from "lucide-react-native";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  BottomSheet,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import {
  formatTransportMoney,
  hasTransportPermission,
  invalidateTransportManager,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportMaintenanceFuelScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const queryClient = useQueryClient();

  const canLogFuel = hasTransportPermission(bootstrap, "transport.manage_fuel");
  const canLogMaint = hasTransportPermission(bootstrap, "transport.manage_maintenance");

  const dashboardQ = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<TransportManagerDashboardPayload>(
        MOBILE_ENDPOINTS.dashboard("transport-manager"),
        { signal },
      ),
  });

  const data = dashboardQ.data;
  const vehicles = useMemo(() => data?.vehicles ?? [], [data]);
  const expenses = useMemo(() => data?.expenses ?? [], [data]);

  const [showExpenseSheet, setShowExpenseSheet] = useState(false);
  const [expenseType, setExpenseType] = useState<"FUEL" | "MAINTENANCE">(
    canLogFuel ? "FUEL" : "MAINTENANCE",
  );
  const [vehicleId, setVehicleId] = useState("");
  const [amountMajor, setAmountMajor] = useState("");
  const [odometerKm, setOdometerKm] = useState("");
  const [transactionDate, setTransactionDate] = useState(
    data?.todayIso ?? new Date().toISOString().slice(0, 10),
  );
  const [description, setDescription] = useState("");
  const [markMaintenance, setMarkMaintenance] = useState<"NO" | "YES">("NO");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const submitM = useMutation({
    mutationFn: () => {
      const parsed = Math.round(Number.parseFloat(amountMajor) * 100);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error("Enter a valid positive amount.");
      }
      return mobileApi.post(MOBILE_ENDPOINTS.transportExpenses, {
        vehicleId,
        expenseType,
        amountMinor: parsed,
        transactionDate: transactionDate.trim(),
        ...(odometerKm.trim() ? { odometerKm: Number.parseInt(odometerKm, 10) } : {}),
        markUnderMaintenance: expenseType === "MAINTENANCE" && markMaintenance === "YES",
        description: description.trim(),
        idempotencyKey: createIdempotencyKey("tm-exp"),
      });
    },
    onSuccess: () => {
      setShowExpenseSheet(false);
      setAmountMajor("");
      setOdometerKm("");
      setDescription("");
      setToast({
        text: "Expense submitted for Accountant approval (no duplicate ledger created).",
        tone: "success",
      });
      invalidateTransportManager(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const fuelTotal = expenses
    .filter((e) => e.expenseType === "FUEL")
    .reduce((sum, e) => sum + e.amountMinor, 0);
  const maintTotal = expenses
    .filter((e) => e.expenseType === "MAINTENANCE")
    .reduce((sum, e) => sum + e.amountMinor, 0);

  return (
    <AppScreen
      refreshing={dashboardQ.isRefetching}
      onRefresh={() => void dashboardQ.refetch()}
      header={
        <ScreenHeader
          title={t("Maintenance & Fuel")}
          showBack
          subtitle="Pending Accountant expense workflow + odometer updates"
          rightAction={
            canLogFuel || canLogMaint ? (
              <AppButton
                label="Add Entry"
                compact
                icon={<Plus size={14} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => setShowExpenseSheet(true)}
              />
            ) : undefined
          }
        />
      }
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <SurfaceGroup>
        <ListRow
          title={`Fuel Total (Loaded): ${formatTransportMoney(fuelTotal, data?.currency)}`}
          subtitle="Dedicated km/L mileage requires fuel-volume schema; odometer deltas are saved cleanly per vehicle."
          leading={<Fuel size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
        />
        <ListRow
          title={`Maintenance Total (Loaded): ${formatTransportMoney(maintTotal, data?.currency)}`}
          subtitle={`${data?.counts.maintenanceVehicles ?? 0} vehicle(s) currently UNDER_MAINTENANCE`}
          leading={<Wrench size={16} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
          showDivider={false}
        />
      </SurfaceGroup>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Submitted Fuel & Service Entries" />
        {dashboardQ.isLoading && !data ? (
          <ListSkeleton rows={4} />
        ) : dashboardQ.isError ? (
          <ApiQueryErrorState error={dashboardQ.error} onRetry={() => void dashboardQ.refetch()} />
        ) : expenses.length === 0 ? (
          <EmptyState title="No fuel or maintenance entries yet" />
        ) : (
          <SurfaceGroup>
            {expenses.map((ex, idx) => (
              <ListRow
                key={ex.id}
                title={`${ex.expenseNumber} • ${ex.expenseType} • ${formatTransportMoney(ex.amountMinor, ex.currency)}`}
                subtitle={`${ex.transactionDate} • ${ex.description}`}
                leading={
                  ex.expenseType === "FUEL" ? (
                    <Fuel size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                  ) : (
                    <Wrench size={15} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />
                  )
                }
                trailing={
                  <StatusIndicator
                    label={ex.status.replace(/_/g, " ")}
                    tone={ex.status === "PAID" || ex.status === "APPROVED" ? "success" : "warning"}
                    showIcon={false}
                  />
                }
                showDivider={idx < expenses.length - 1}
              />
            ))}
          </SurfaceGroup>
        )}
      </View>

      <BottomSheet
        visible={showExpenseSheet}
        title={expenseType === "FUEL" ? t("Log Fuel Entry") : t("Log Maintenance")}
        onClose={() => setShowExpenseSheet(false)}
      >
        <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={{ gap: spacing.sm }}>
          <SelectInput
            label="Category"
            value={expenseType}
            options={[
              ...(canLogFuel ? [{ label: "Fuel", value: "FUEL" }] : []),
              ...(canLogMaint ? [{ label: "Maintenance / Service", value: "MAINTENANCE" }] : []),
            ]}
            onSelect={(v) => setExpenseType(v as typeof expenseType)}
          />
          <SelectInput
            label="Vehicle"
            value={vehicleId}
            options={vehicles.map((v) => ({
              label: `${v.vehicleNo} • Odo ${v.odometerKm} km`,
              value: v.id,
            }))}
            onSelect={setVehicleId}
          />
          <TextInputField
            label={`Amount (${data?.currency ?? "INR"})`}
            value={amountMajor}
            onChangeText={setAmountMajor}
            keyboardType="decimal-pad"
            placeholder="4500.00"
          />
          <TextInputField
            label="Odometer Reading (km, optional)"
            value={odometerKm}
            onChangeText={setOdometerKm}
            keyboardType="numeric"
          />
          <TextInputField label="Date (YYYY-MM-DD)" value={transactionDate} onChangeText={setTransactionDate} />
          <TextInputField
            label="Description / Vendor Note"
            value={description}
            onChangeText={setDescription}
            placeholder="Diesel refill / brake inspection"
          />
          {expenseType === "MAINTENANCE" ? (
            <SelectInput
              label="Move Vehicle to UNDER_MAINTENANCE?"
              value={markMaintenance}
              options={[
                { label: "No (routine inspection)", value: "NO" },
                { label: "Yes (remove from scheduling pool)", value: "YES" },
              ]}
              onSelect={(v) => setMarkMaintenance(v as typeof markMaintenance)}
            />
          ) : null}
          <PrimaryButton
            label="Submit to Accounting"
            loading={submitM.isPending}
            disabled={!vehicleId || !amountMajor.trim() || description.trim().length < 3}
            onPress={() => submitM.mutate()}
          />
        </ScrollView>
      </BottomSheet>
    </AppScreen>
  );
}
