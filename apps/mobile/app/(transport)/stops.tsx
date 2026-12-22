import React, { useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { MapPin,
  Plus } from "lucide-react-native";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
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
  createTransportStopApi,
  fetchTransportStopsApi,
  hasTransportPermission,
  invalidateTransportManager,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { useAuthStore } from "@/stores/auth.store";

interface StopItem {
  id: string;
  code: string;
  name: string;
  landmark?: string | null;
  locality?: string | null;
  address?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  feeCategoryCode?: string | null;
  isActive: boolean;
}

export default function TransportStopsScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [landmark, setLandmark] = useState("");
  const [locality, setLocality] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [feeCode, setFeeCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["transport-stops-list", bootstrap?.school.id, epoch],
    queryFn: () => fetchTransportStopsApi(),
    enabled: Boolean(bootstrap),
  });

  const canManage = hasTransportPermission(bootstrap, "transport.manage_routes");

  const stops = useMemo(() => {
    const all = (query.data?.stops ?? []) as StopItem[];
    const q = search.trim().toLowerCase();
    return q
      ? all.filter(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            s.code.toLowerCase().includes(q) ||
            (s.locality ?? "").toLowerCase().includes(q),
        )
      : all;
  }, [query.data?.stops, search]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await createTransportStopApi({
        code: code.trim(),
        name: name.trim(),
        landmark: landmark.trim() || null,
        locality: locality.trim() || null,
        address: address.trim() || null,
        latitude: lat.trim() ? Number(lat) : null,
        longitude: lng.trim() ? Number(lng) : null,
        feeCategoryCode: feeCode.trim() || null,
      });
      await query.refetch();
      invalidateTransportManager(queryClient);
      setOpen(false);
      setCode("");
      setName("");
      setLandmark("");
      setLocality("");
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Bus Stops")}
        subtitle={`${stops.length} stops`}
        rightAction={
          canManage ? (
            <AppButton compact variant="primary" label={t("Create Bus Stop")} icon={<Plus size={14} color="#FFFFFF" />} onPress={() => setOpen(true)} />
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search stop code, locality or landmark" />
        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          stops.map((st) => (
            <SurfaceGroup key={st.id} style={{ padding: spacing.md, gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                  <MapPin size={15} color={colors.accent} />
                  <AppText variant="bodyMedium" color={colors.textPrimary}>
                    {st.code} • {st.name}
                  </AppText>
                </View>
                <TransportStatusBadge label={st.isActive ? "ACTIVE" : "INACTIVE"} status={st.isActive ? "ACTIVE" : "INACTIVE"} isDark={isDark} />
              </View>
              <AppText variant="micro" tone="secondary">
                {[st.landmark, st.locality, st.address].filter(Boolean).join(" • ") || "Locality / landmark not entered"}
              </AppText>
              <AppText variant="micro" tone="secondary">
                {st.latitude != null && st.longitude != null
                  ? `Coords: ${st.latitude}, ${st.longitude}`
                  : "Coordinates not set (shows unpinned on route map)"}
              </AppText>
            </SurfaceGroup>
          ))
        )}
      </ScrollView>

      <BottomSheet visible={open} title={t("Create Bus Stop")} onClose={() => setOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <AppInput label="Stop Code" value={code} onChangeText={setCode} placeholder="STP-SEC14" />
          <AppInput label="Stop Name" value={name} onChangeText={setName} placeholder="Sector 14 Central Park" />
          <AppInput label="Landmark" value={landmark} onChangeText={setLandmark} placeholder="Near Metro Pillar 42" />
          <AppInput label="Locality" value={locality} onChangeText={setLocality} placeholder="Sector 14" />
          <AppInput label="Full Address" value={address} onChangeText={setAddress} />
          <AppInput label="Latitude (-90 to 90)" value={lat} onChangeText={setLat} keyboardType="numeric" placeholder="28.6139" />
          <AppInput label="Longitude (-180 to 180)" value={lng} onChangeText={setLng} keyboardType="numeric" placeholder="77.2090" />
          <AppInput label="Transport Fee Slab Code (Optional)" value={feeCode} onChangeText={setFeeCode} placeholder="ZONE_A" />
          <AppButton variant="primary" loading={saving} label={t("Save")} onPress={() => void handleSave()} />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
