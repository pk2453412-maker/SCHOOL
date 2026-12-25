import React, { useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { Bus,
  FileCheck,
  Plus,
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
  SearchBar,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import {
  createVehicleExtendedApi,
  hasTransportPermission,
  invalidateTransportManager,
  updateVehicleExtendedApi,
  uploadTransportAsset,
  type TransportManagerDashboardPayload,
  type TransportVehicleRow,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { TransportUploadAndPreview } from "@/features/transport-manager/TransportUploadAndPreview";
import { useAuthStore } from "@/stores/auth.store";

export default function TransportVehiclesScreen() {
  const router = useRouter();
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<TransportVehicleRow | null>(null);

  const [vehicleNo, setVehicleNo] = useState("");
  const [registrationNo, setRegistrationNo] = useState("");
  const [name, setName] = useState("");
  const [vehicleType, setVehicleType] = useState("BUS");
  const [manufacturer, setManufacturer] = useState("");
  const [model, setModel] = useState("");
  const [mfgYear, setMfgYear] = useState("2023");
  const [ownershipType, setOwnershipType] = useState("SCHOOL_OWNED");
  const [capacity, setCapacity] = useState("40");
  const [gpsRef, setGpsRef] = useState("");
  const [odometerKm, setOdometerKm] = useState("0");
  const [photoAssetId, setPhotoAssetId] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
  });

  const canManage = hasTransportPermission(bootstrap, "transport.manage_vehicles");

  const vehicles = useMemo(() => {
    const list = query.data?.vehicles ?? [];
    const q = search.trim().toLowerCase();
    return list.filter((v) => {
      if (statusFilter !== "ALL" && v.status !== statusFilter) return false;
      if (!q) return true;
      return v.vehicleNo.toLowerCase().includes(q) || v.name.toLowerCase().includes(q) || v.registrationNo.toLowerCase().includes(q);
    });
  }, [query.data?.vehicles, search, statusFilter]);

  const handleCreate = async () => {
    setSaving(true);
    setError(null);
    try {
      await createVehicleExtendedApi({
        vehicleNo: vehicleNo.trim(),
        registrationNo: registrationNo.trim(),
        name: name.trim(),
        vehicleType,
        manufacturer: manufacturer.trim() || null,
        model: model.trim() || null,
        manufacturingYear: mfgYear ? Number(mfgYear) : null,
        ownershipType,
        passengerCapacity: Number(capacity) || 40,
        approvedStudentCapacity: Number(capacity) || 40,
        odometerKm: Number(odometerKm) || 0,
        gpsDeviceRef: gpsRef.trim() || null,
        photoFileAssetId: photoAssetId,
      });
      invalidateTransportManager(queryClient);
      setCreateOpen(false);
      setVehicleNo("");
      setRegistrationNo("");
      setName("");
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const changeVehicleStatus = async (vehicleId: string, status: string) => {
    setError(null);
    try {
      await updateVehicleExtendedApi(vehicleId, { status });
      invalidateTransportManager(queryClient);
      setSelectedVehicle(null);
    } catch (err) {
      setError(toConciseErrorMessage(err));
    }
  };

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Vehicles")}
        subtitle={`${vehicles.length} vehicles`}
        rightAction={
          canManage ? (
            <AppButton compact variant="primary" label={t("Add Vehicle")} icon={<Plus size={14} color="#FFFFFF" />} onPress={() => setCreateOpen(true)} />
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search vehicle number, name or reg #" />

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {["ALL", "AVAILABLE", "ASSIGNED", "ON_TRIP", "UNDER_MAINTENANCE", "BREAKDOWN", "OUT_OF_SERVICE"].map((st) => (
            <FilterChip key={st} label={st.replace(/_/g, " ")} selected={statusFilter === st} onPress={() => setStatusFilter(st)} />
          ))}
        </View>

        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          vehicles.map((v) => (
            <SurfaceGroup key={v.id} style={{ padding: spacing.md, gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Bus size={16} color={colors.accent} />
                    <AppText variant="bodyMedium" color={colors.textPrimary}>
                      {v.vehicleNo} • {v.name}
                    </AppText>
                  </View>
                  <AppText variant="micro" tone="secondary">
                    {`Reg: ${v.registrationNo} • ${v.vehicleType} • ${v.allocatedSeats}/${v.passengerCapacity} seats • Odo: ${v.odometerKm} km`}
                  </AppText>
                </View>
                <TransportStatusBadge label={t(v.status)} status={v.status} isDark={isDark} />
              </View>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <AppButton compact variant="outline" label="Profile & Actions" onPress={() => setSelectedVehicle(v)} />
                <AppButton
                  compact
                  variant="secondary"
                  label={t("Vehicle Documents")}
                  icon={<FileCheck size={14} color={colors.textPrimary} />}
                  onPress={() => router.push("/(transport)/vehicle-docs")}
                />
                <AppButton
                  compact
                  variant="secondary"
                  label={t("Maintenance")}
                  icon={<Wrench size={14} color={colors.textPrimary} />}
                  onPress={() => router.push("/(transport)/maintenance")}
                />
              </View>
            </SurfaceGroup>
          ))
        )}
      </ScrollView>

      {/* Register Vehicle Sheet */}
      <BottomSheet visible={createOpen} title={t("Add Vehicle")} onClose={() => setCreateOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {["BUS", "MINI_BUS", "VAN", "CAB", "CONTRACT_VEHICLE", "OTHER"].map((vt) => (
              <FilterChip key={vt} label={vt.replace(/_/g, " ")} selected={vehicleType === vt} onPress={() => setVehicleType(vt)} />
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {["SCHOOL_OWNED", "LEASED", "CONTRACTED"].map((own) => (
              <FilterChip key={own} label={own.replace(/_/g, " ")} selected={ownershipType === own} onPress={() => setOwnershipType(own)} />
            ))}
          </View>
          <AppInput label="Vehicle Number" value={vehicleNo} onChangeText={setVehicleNo} placeholder="BUS-01" />
          <AppInput label="Registration Number" value={registrationNo} onChangeText={setRegistrationNo} placeholder="DL1PC4021" />
          <AppInput label="Display Name" value={name} onChangeText={setName} placeholder="North Express 40-Seater" />
          <AppInput label="Manufacturer" value={manufacturer} onChangeText={setManufacturer} placeholder="Tata / Ashok Leyland" />
          <AppInput label="Model" value={model} onChangeText={setModel} placeholder="Starbus Ultra" />
          <AppInput label="Manufacturing Year" value={mfgYear} onChangeText={setMfgYear} keyboardType="numeric" />
          <AppInput label="Authorized Student Capacity" value={capacity} onChangeText={setCapacity} keyboardType="numeric" />
          <AppInput label="Current Odometer (km)" value={odometerKm} onChangeText={setOdometerKm} keyboardType="numeric" />
          <AppInput label="GPS Device Reference (Optional)" value={gpsRef} onChangeText={setGpsRef} placeholder="Device Serial / IMEI ref" />
          <TransportUploadAndPreview
            bucket="vehicles"
            label="Vehicle Photograph"
            currentFileAssetId={photoAssetId}
            currentFilename={photoName}
            uploadFileHandler={(input) => uploadTransportAsset(input)}
            onUploaded={(asset) => {
              setPhotoAssetId(asset.fileAssetId);
              setPhotoName(asset.originalFilename);
            }}
          />
          <AppButton variant="primary" loading={saving} label={t("Add Vehicle")} onPress={() => void handleCreate()} />
        </View>
      </BottomSheet>

      {/* Vehicle Profile & Status Transitions */}
      <BottomSheet
        visible={Boolean(selectedVehicle)}
        title={selectedVehicle ? `${selectedVehicle.vehicleNo} • ${selectedVehicle.name}` : ""}
        onClose={() => setSelectedVehicle(null)}
      >
        {selectedVehicle ? (
          <View style={{ gap: spacing.md }}>
            <SurfaceGroup style={{ padding: spacing.md, gap: 4 }}>
              <AppText variant="bodyMedium" color={colors.textPrimary}>
                Basic Information & Allocation
              </AppText>
              <AppText variant="micro" tone="secondary">
                Reg: {selectedVehicle.registrationNo} • Fuel: {selectedVehicle.fuelType} • Seats: {selectedVehicle.allocatedSeats}/{selectedVehicle.passengerCapacity}
              </AppText>
              <AppText variant="micro" tone="secondary">
                GPS: {selectedVehicle.gpsStatus} • Device: {selectedVehicle.gpsDeviceRef ?? "Not configured"}
              </AppText>
            </SurfaceGroup>
            {canManage ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <AppButton compact variant="outline" label="Mark Available" onPress={() => void changeVehicleStatus(selectedVehicle.id, "AVAILABLE")} />
                <AppButton compact variant="outline" label="Temporarily Unavailable" onPress={() => void changeVehicleStatus(selectedVehicle.id, "TEMPORARILY_UNAVAILABLE")} />
                <AppButton compact variant="danger" label={t("Breakdown")} onPress={() => void changeVehicleStatus(selectedVehicle.id, "BREAKDOWN")} />
              </View>
            ) : null}
          </View>
        ) : null}
      </BottomSheet>
    </AppScreen>
  );
}
