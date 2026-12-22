import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bus, FileCheck, Plus } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SearchInput,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import {
  computeSeatOccupancy,
  hasTransportPermission,
  invalidateTransportManager,
  type TransportManagerDashboardPayload,
  type TransportVehicleDocRow,
  type TransportVehicleRow,
  type TransportVehicleStatus,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { useAuthStore } from "@/stores/auth.store";

const STATUS_FILTERS = ["ALL", "ASSIGNED", "AVAILABLE", "UNDER_MAINTENANCE", "OUT_OF_SERVICE", "RETIRED"] as const;

export default function TransportVehiclesScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useTransportLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const queryClient = useQueryClient();

  const canManageVehicles = hasTransportPermission(bootstrap, "transport.manage_vehicles");
  const canManageDocs = hasTransportPermission(bootstrap, "transport.manage_documents");

  const dashboardQ = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<TransportManagerDashboardPayload>(
        MOBILE_ENDPOINTS.dashboard("transport-manager"),
        { signal },
      ),
  });

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_FILTERS)[number]>("ALL");
  const [selectedVehicle, setSelectedVehicle] = useState<TransportVehicleRow | null>(null);
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [docSheetVehicleId, setDocSheetVehicleId] = useState<string | null>(null);
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    vehicle: TransportVehicleRow;
    status: TransportVehicleStatus;
  } | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  // Add Vehicle form fields
  const [vehicleNo, setVehicleNo] = useState("");
  const [registrationNo, setRegistrationNo] = useState("");
  const [name, setName] = useState("");
  const [vehicleType, setVehicleType] = useState<"BUS" | "VAN" | "CAR" | "OTHER">("BUS");
  const [manufacturer, setManufacturer] = useState("");
  const [model, setModel] = useState("");
  const [capacity, setCapacity] = useState("40");
  const [fuelType, setFuelType] = useState<"DIESEL" | "PETROL" | "CNG" | "ELECTRIC" | "OTHER">("DIESEL");
  const [odometerKm, setOdometerKm] = useState("0");

  // Edit odometer inside selected sheet
  const [editOdo, setEditOdo] = useState("");

  // Add Document form fields
  const [docType, setDocType] = useState("INSURANCE");
  const [docNumber, setDocNumber] = useState("");
  const [docExpiresAt, setDocExpiresAt] = useState("");

  const vehicles = useMemo(() => dashboardQ.data?.vehicles ?? [], [dashboardQ.data?.vehicles]);
  const docs = useMemo(() => dashboardQ.data?.vehicleDocuments ?? [], [dashboardQ.data?.vehicleDocuments]);
  const routes = useMemo(() => dashboardQ.data?.routes ?? [], [dashboardQ.data?.routes]);

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (statusFilter !== "ALL" && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.vehicleNo.toLowerCase().includes(q) ||
        v.registrationNo.toLowerCase().includes(q) ||
        v.name.toLowerCase().includes(q)
      );
    });
  }, [vehicles, search, statusFilter]);

  const createVehicleM = useMutation({
    mutationFn: () =>
      mobileApi.post(MOBILE_ENDPOINTS.transportVehicles, {
        vehicleNo: vehicleNo.trim(),
        registrationNo: registrationNo.trim(),
        name: name.trim(),
        vehicleType,
        manufacturer: manufacturer.trim() || undefined,
        model: model.trim() || undefined,
        passengerCapacity: Number.parseInt(capacity, 10) || 40,
        fuelType,
        odometerKm: Number.parseInt(odometerKm, 10) || 0,
      }),
    onSuccess: () => {
      setShowAddSheet(false);
      setVehicleNo("");
      setRegistrationNo("");
      setName("");
      setToast({ text: "Vehicle registered cleanly.", tone: "success" });
      invalidateTransportManager(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const updateVehicleM = useMutation({
    mutationFn: (input: { vehicleId: string; status?: TransportVehicleStatus; odometerKm?: number }) =>
      mobileApi.patch(MOBILE_ENDPOINTS.transportVehicleById(input.vehicleId), {
        ...(input.status ? { status: input.status } : {}),
        ...(input.odometerKm !== undefined ? { odometerKm: input.odometerKm } : {}),
      }),
    onSuccess: () => {
      setPendingStatusChange(null);
      setSelectedVehicle(null);
      setToast({ text: "Vehicle updated cleanly.", tone: "success" });
      invalidateTransportManager(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const addDocM = useMutation({
    mutationFn: () =>
      mobileApi.post(MOBILE_ENDPOINTS.transportVehicleDocuments, {
        vehicleId: docSheetVehicleId,
        documentType: docType,
        documentNumber: docNumber.trim() || undefined,
        expiresAt: docExpiresAt.trim() || undefined,
      }),
    onSuccess: () => {
      setDocSheetVehicleId(null);
      setDocNumber("");
      setDocExpiresAt("");
      setToast({ text: "Document saved as UNVERIFIED until staff review.", tone: "success" });
      invalidateTransportManager(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const decideDocM = useMutation({
    mutationFn: ({ doc, status }: { doc: TransportVehicleDocRow; status: "VERIFIED" | "REJECTED" }) =>
      mobileApi.patch(MOBILE_ENDPOINTS.transportVehicleDocumentById(doc.id), {
        status,
        reason:
          status === "VERIFIED"
            ? "Verified by Transport Manager after physical document check."
            : "Document copy unclear or invalid details.",
      }),
    onSuccess: () => {
      setToast({ text: "Document verification updated.", tone: "success" });
      invalidateTransportManager(queryClient);
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const selectedDocs = selectedVehicle
    ? docs.filter((d) => d.vehicleId === selectedVehicle.id)
    : [];
  const selectedRoutes = selectedVehicle
    ? routes.filter((r) => r.vehicleId === selectedVehicle.id && r.isActive)
    : [];

  return (
    <AppScreen
      refreshing={dashboardQ.isRefetching}
      onRefresh={() => void dashboardQ.refetch()}
      header={
        <ScreenHeader
          title={t("Vehicles")}
          subtitle={`${filteredVehicles.length} / ${vehicles.length} vehicles`}
          rightAction={
            canManageVehicles ? (
              <AppButton
                label={t("Add Vehicle")}
                compact
                icon={<Plus size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => setShowAddSheet(true)}
              />
            ) : undefined
          }
        />
      }
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search vehicle no., registration, or name"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {STATUS_FILTERS.map((st) => (
          <FilterChip
            key={st}
            label={st.replace(/_/g, " ")}
            selected={statusFilter === st}
            onPress={() => setStatusFilter(st)}
          />
        ))}
      </ScrollView>

      {dashboardQ.isLoading && !dashboardQ.data ? (
        <ListSkeleton rows={4} />
      ) : dashboardQ.isError ? (
        <ApiQueryErrorState error={dashboardQ.error} onRetry={() => void dashboardQ.refetch()} />
      ) : filteredVehicles.length === 0 ? (
        <EmptyState title="No vehicles match filter" />
      ) : (
        <SurfaceGroup>
          {filteredVehicles.map((v, idx) => {
            const occ = computeSeatOccupancy(v.passengerCapacity, v.allocatedSeats);
            const vDocs = docs.filter((d) => d.vehicleId === v.id && (d.isExpired || d.isExpiringSoon));
            return (
              <ListRow
                key={v.id}
                title={`${v.vehicleNo} • ${v.name}`}
                subtitle={`${v.registrationNo} • ${occ.allocatedSeats}/${occ.totalSeats} seats (${occ.occupancyPercent}%)${vDocs.length ? ` • ${vDocs.length} doc alert` : ""}`}
                leading={<Bus size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  <StatusIndicator
                    label={v.status.replace(/_/g, " ")}
                    tone={
                      v.status === "ASSIGNED" || v.status === "AVAILABLE"
                        ? "success"
                        : v.status === "UNDER_MAINTENANCE"
                          ? "warning"
                          : "error"
                    }
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={idx < filteredVehicles.length - 1}
                onPress={() => {
                  setEditOdo(String(v.odometerKm));
                  setSelectedVehicle(v);
                }}
              />
            );
          })}
        </SurfaceGroup>
      )}

      {/* Expiring / Unverified Documents Queue */}
      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Vehicle Documents")} />
        {docs.length === 0 ? (
          <EmptyState title="No vehicle documents recorded" />
        ) : (
          <SurfaceGroup>
            {docs.slice(0, 15).map((doc, idx) => {
              const veh = vehicles.find((v) => v.id === doc.vehicleId);
              return (
                <ListRow
                  key={doc.id}
                  title={`${veh?.vehicleNo ?? "Vehicle"} • ${doc.documentType}`}
                  subtitle={`${doc.documentNumber ?? "No Ref"} • ${doc.expiresAt ? `Exp ${doc.expiresAt}` : "No expiry"} • ${doc.verificationStatus}`}
                  leading={<FileCheck size={16} color={doc.isExpired ? colors.error : colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    <StatusIndicator
                      label={doc.isExpired ? "EXPIRED" : doc.verificationStatus}
                      tone={
                        doc.isExpired || doc.verificationStatus === "REJECTED"
                          ? "error"
                          : doc.verificationStatus === "VERIFIED"
                            ? "success"
                            : "warning"
                      }
                      showIcon={false}
                    />
                  }
                  showDivider={idx < Math.min(docs.length, 15) - 1}
                  onPress={veh ? () => {
                    setEditOdo(String(veh.odometerKm));
                    setSelectedVehicle(veh);
                  } : undefined}
                />
              );
            })}
          </SurfaceGroup>
        )}
      </View>

      {/* Vehicle Detail Sheet */}
      <BottomSheet
        visible={Boolean(selectedVehicle) && !pendingStatusChange && !docSheetVehicleId}
        title={selectedVehicle ? `${selectedVehicle.vehicleNo} • ${selectedVehicle.name}` : ""}
        onClose={() => setSelectedVehicle(null)}
      >
        {selectedVehicle ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="body">
              {selectedVehicle.registrationNo} • {selectedVehicle.vehicleType} • {selectedVehicle.fuelType}
            </AppText>
            <AppText variant="micro" tone="secondary">
              {selectedVehicle.manufacturer ? `${selectedVehicle.manufacturer} ${selectedVehicle.model ?? ""} • ` : ""}
              Capacity {selectedVehicle.allocatedSeats}/{selectedVehicle.passengerCapacity} • Odometer {selectedVehicle.odometerKm} km
            </AppText>
            {selectedRoutes.length > 0 ? (
              <AppText variant="micro" color={colors.accent}>
                Active Routes: {selectedRoutes.map((r) => `${r.code} (${r.name})`).join(", ")}
              </AppText>
            ) : (
              <AppText variant="micro" tone="secondary">No active route assigned</AppText>
            )}

            {canManageVehicles ? (
              <View style={{ gap: spacing.xs }}>
                <TextInputField
                  label={t("Odometer")}
                  value={editOdo}
                  onChangeText={setEditOdo}
                  keyboardType="numeric"
                />
                <AppButton
                  label="Save Odometer"
                  loading={updateVehicleM.isPending}
                  onPress={() =>
                    updateVehicleM.mutate({
                      vehicleId: selectedVehicle.id,
                      odometerKm: Number.parseInt(editOdo, 10) || selectedVehicle.odometerKm,
                    })
                  }
                />
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                  {selectedVehicle.status !== "UNDER_MAINTENANCE" && selectedVehicle.status !== "RETIRED" ? (
                    <AppButton
                      label={t("Schedule Maintenance")}
                      compact
                      variant="outline"
                      onPress={() =>
                        setPendingStatusChange({ vehicle: selectedVehicle, status: "UNDER_MAINTENANCE" })
                      }
                    />
                  ) : null}
                  {selectedVehicle.status !== "AVAILABLE" && selectedVehicle.status !== "RETIRED" ? (
                    <AppButton
                      label={t("Return to Service")}
                      compact
                      variant="outline"
                      onPress={() =>
                        setPendingStatusChange({ vehicle: selectedVehicle, status: "AVAILABLE" })
                      }
                    />
                  ) : null}
                  {selectedVehicle.status !== "RETIRED" ? (
                    <AppButton
                      label={t("Retire Vehicle")}
                      compact
                      variant="outline"
                      onPress={() =>
                        setPendingStatusChange({ vehicle: selectedVehicle, status: "RETIRED" })
                      }
                    />
                  ) : null}
                </View>
              </View>
            ) : null}

            <SectionHeader title={t("Vehicle Documents")} />
            {selectedDocs.map((d) => (
              <View key={d.id} style={{ gap: spacing.xs, paddingBottom: spacing.xs }}>
                <AppText variant="bodyMedium">
                  {d.documentType} • {d.documentNumber ?? "No ref"} ({d.verificationStatus})
                </AppText>
                {canManageDocs && d.verificationStatus !== "VERIFIED" ? (
                  <View style={{ flexDirection: "row", gap: spacing.xs }}>
                    <AppButton
                      label={t("Verify Details")}
                      compact
                      onPress={() => decideDocM.mutate({ doc: d, status: "VERIFIED" })}
                    />
                    <AppButton
                      label={t("Reject")}
                      compact
                      variant="outline"
                      onPress={() => decideDocM.mutate({ doc: d, status: "REJECTED" })}
                    />
                  </View>
                ) : null}
              </View>
            ))}
            {canManageDocs ? (
              <AppButton
                label={t("Add Document")}
                variant="outline"
                onPress={() => {
                  const vid = selectedVehicle.id;
                  setSelectedVehicle(null);
                  setDocSheetVehicleId(vid);
                }}
              />
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      {/* Add Vehicle Sheet */}
      <BottomSheet
        visible={showAddSheet}
        title={t("Add Vehicle")}
        onClose={() => setShowAddSheet(false)}
      >
        <View style={{ gap: spacing.sm }}>
          <TextInputField label="Vehicle No" value={vehicleNo} onChangeText={setVehicleNo} placeholder="BUS-05" />
          <TextInputField label="Registration No" value={registrationNo} onChangeText={setRegistrationNo} placeholder="DL1PC9905" />
          <TextInputField label="Vehicle Name" value={name} onChangeText={setName} placeholder="Ashok Leyland Sunshine" />
          <SelectInput
            label="Type"
            value={vehicleType}
            options={[
              { label: "School Bus", value: "BUS" },
              { label: "Van", value: "VAN" },
              { label: "Car", value: "CAR" },
              { label: "Other", value: "OTHER" },
            ]}
            onSelect={(v) => setVehicleType(v as typeof vehicleType)}
          />
          <TextInputField label="Manufacturer" value={manufacturer} onChangeText={setManufacturer} placeholder="Tata / Ashok Leyland" />
          <TextInputField label="Model" value={model} onChangeText={setModel} placeholder="2025" />
          <TextInputField label={t("Capacity")} value={capacity} onChangeText={setCapacity} keyboardType="numeric" />
          <SelectInput
            label="Fuel Type"
            value={fuelType}
            options={[
              { label: "Diesel", value: "DIESEL" },
              { label: "CNG", value: "CNG" },
              { label: "Petrol", value: "PETROL" },
              { label: "Electric", value: "ELECTRIC" },
              { label: "Other", value: "OTHER" },
            ]}
            onSelect={(v) => setFuelType(v as typeof fuelType)}
          />
          <TextInputField label={t("Odometer")} value={odometerKm} onChangeText={setOdometerKm} keyboardType="numeric" />
          <PrimaryButton
            label={t("Add Vehicle")}
            loading={createVehicleM.isPending}
            disabled={!vehicleNo.trim() || !registrationNo.trim() || !name.trim()}
            onPress={() => createVehicleM.mutate()}
          />
        </View>
      </BottomSheet>

      {/* Add Document Sheet */}
      <BottomSheet
        visible={Boolean(docSheetVehicleId)}
        title={t("Add Document")}
        onClose={() => setDocSheetVehicleId(null)}
      >
        <View style={{ gap: spacing.sm }}>
          <SelectInput
            label="Document Type"
            value={docType}
            options={[
              { label: "Registration (RC)", value: "REGISTRATION" },
              { label: "Insurance", value: "INSURANCE" },
              { label: "Fitness Certificate", value: "FITNESS" },
              { label: "Permit", value: "PERMIT" },
              { label: "Pollution (PUC)", value: "POLLUTION" },
              { label: "Inspection", value: "INSPECTION" },
            ]}
            onSelect={setDocType}
          />
          <TextInputField label="Document Number" value={docNumber} onChangeText={setDocNumber} placeholder="INS-2026-881" />
          <TextInputField label="Expiry Date (YYYY-MM-DD)" value={docExpiresAt} onChangeText={setDocExpiresAt} placeholder="2027-03-31" />
          <PrimaryButton
            label={t("Add Document")}
            loading={addDocM.isPending}
            onPress={() => addDocM.mutate()}
          />
        </View>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(pendingStatusChange)}
        title="Confirm Vehicle Status"
        message={
          pendingStatusChange
            ? `Change ${pendingStatusChange.vehicle.vehicleNo} to ${pendingStatusChange.status.replace(/_/g, " ")}?`
            : ""
        }
        destructive={pendingStatusChange?.status === "RETIRED"}
        busy={updateVehicleM.isPending}
        onCancel={() => setPendingStatusChange(null)}
        onConfirm={() => {
          if (pendingStatusChange) {
            updateVehicleM.mutate({
              vehicleId: pendingStatusChange.vehicle.id,
              status: pendingStatusChange.status,
            });
          }
        }}
      />
    </AppScreen>
  );
}
