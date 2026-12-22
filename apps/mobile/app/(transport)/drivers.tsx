import React, { useMemo, useState } from "react";
import {
  Linking,
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { BadgeCheck,
  Phone,
  UserCheck } from "lucide-react-native";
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
  fetchTransportStaffApi,
  hasTransportPermission,
  invalidateTransportManager,
  upsertStaffVerificationApi,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { TransportUploadAndPreview } from "@/features/transport-manager/TransportUploadAndPreview";
import { uploadTransportAsset } from "@/features/transport-manager/transport-api";
import { useAuthStore } from "@/stores/auth.store";

interface DriverDirectoryRow {
  id: string;
  employeeCode: string;
  displayName: string;
  personalPhone?: string | null;
  employmentType: string;
  staffRole: string;
  attendanceTodayStatus: string;
  onLeave: boolean;
  assignedVehicleNo?: string | null;
  licenceExpiryStatus?: { bucket: string; daysRemaining: number | null } | null;
  verification?: {
    licenceNumber?: string | null;
    licenceCategory?: string | null;
    licenceExpiresAt?: string | null;
    identityVerificationStatus: string;
    schoolVerificationStatus: string;
    medicalFitnessStatus: string;
    trainingCompleted: boolean;
    dutyScheduleLabel?: string | null;
    documentFileAssetId?: string | null;
  } | null;
}

export default function TransportDriversScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<DriverDirectoryRow | null>(null);
  const [licenceNumber, setLicenceNumber] = useState("");
  const [licenceCategory, setLicenceCategory] = useState("HMV / Heavy Passenger");
  const [licenceExpiresAt, setLicenceExpiresAt] = useState("");
  const [medicalStatus, setMedicalStatus] = useState("FIT");
  const [docAssetId, setDocAssetId] = useState<string | null>(null);
  const [docName, setDocName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["transport-staff-directory", bootstrap?.school.id, epoch],
    queryFn: () => fetchTransportStaffApi(),
    enabled: Boolean(bootstrap),
  });

  const drivers = useMemo(() => {
    const all = (query.data?.staff ?? []) as DriverDirectoryRow[];
    const list = all.filter((s) => s.staffRole !== "CONDUCTOR");
    const q = search.trim().toLowerCase();
    return q ? list.filter((d) => d.displayName.toLowerCase().includes(q) || d.employeeCode.toLowerCase().includes(q)) : list;
  }, [query.data?.staff, search]);

  const canManageDrivers = hasTransportPermission(bootstrap, "transport.manage_drivers");
  const canVerifyDocs = hasTransportPermission(bootstrap, "transport.manage_documents");

  const saveDriverProfile = async (verifyNow: boolean) => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      await upsertStaffVerificationApi({
        employeeId: selected.id,
        staffRole: "DRIVER",
        licenceNumber: licenceNumber.trim() || null,
        licenceCategory: licenceCategory.trim() || null,
        licenceExpiresAt: licenceExpiresAt.trim() || null,
        medicalFitnessStatus: medicalStatus,
        documentFileAssetId: docAssetId,
        verifyNow,
      });
      await query.refetch();
      invalidateTransportManager(queryClient);
      setSelected(null);
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen>
      <ScreenHeader title={t("Driver Directory")} subtitle={`${drivers.length} active driver(s)`} />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search driver name or employee code" />

        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          drivers.map((d) => (
            <SurfaceGroup key={d.id} style={{ padding: spacing.md, gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMedium" color={colors.textPrimary}>
                    {d.displayName} ({d.employeeCode})
                  </AppText>
                  <AppText variant="micro" tone="secondary">
                    {`Vehicle: ${d.assignedVehicleNo ?? "Standby"} • ${d.employmentType} • Licence: ${d.verification?.licenceNumber ?? "Pending"}`}
                  </AppText>
                </View>
                <TransportStatusBadge
                  label={d.onLeave ? "ON LEAVE" : d.attendanceTodayStatus}
                  status={d.onLeave ? "CRITICAL" : "AVAILABLE"}
                  isDark={isDark}
                />
              </View>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <TransportStatusBadge
                  label={`Verification: ${d.verification?.schoolVerificationStatus ?? "PENDING"}`}
                  status={d.verification?.schoolVerificationStatus ?? "PENDING"}
                  isDark={isDark}
                />
                {d.licenceExpiryStatus ? (
                  <TransportStatusBadge
                    label={`Licence ${d.licenceExpiryStatus.bucket}`}
                    tone={d.licenceExpiryStatus.bucket === "EXPIRED" ? "red" : d.licenceExpiryStatus.bucket.startsWith("REMINDER_") ? "orange" : "green"}
                    isDark={isDark}
                  />
                ) : null}
              </View>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {d.personalPhone ? (
                  <AppButton
                    compact
                    variant="outline"
                    label={t("Call")}
                    icon={<Phone size={14} color={colors.accent} />}
                    onPress={() => void Linking.openURL(`tel:${d.personalPhone}`)}
                  />
                ) : null}
                {(canManageDrivers || canVerifyDocs) ? (
                  <AppButton
                    compact
                    variant="secondary"
                    label="Documents & Verification"
                    icon={<BadgeCheck size={14} color={colors.textPrimary} />}
                    onPress={() => {
                      setSelected(d);
                      setLicenceNumber(d.verification?.licenceNumber ?? "");
                      setLicenceCategory(d.verification?.licenceCategory ?? "HMV / Heavy Passenger");
                      setLicenceExpiresAt(d.verification?.licenceExpiresAt ? String(d.verification.licenceExpiresAt).slice(0, 10) : "");
                      setMedicalStatus(d.verification?.medicalFitnessStatus ?? "FIT");
                      setDocAssetId(d.verification?.documentFileAssetId ?? null);
                    }}
                  />
                ) : null}
              </View>
            </SurfaceGroup>
          ))
        )}
      </ScrollView>

      <BottomSheet
        visible={Boolean(selected)}
        title={`Driver Verification • ${selected?.displayName ?? ""}`}
        onClose={() => setSelected(null)}
      >
        <View style={{ gap: spacing.md }}>
          <AppInput label="Driving Licence Number" value={licenceNumber} onChangeText={setLicenceNumber} placeholder="DL-0120200012345" />
          <AppInput label="Licence Category" value={licenceCategory} onChangeText={setLicenceCategory} placeholder="HMV / Commercial Bus" />
          <AppInput label="Licence Expiry (YYYY-MM-DD)" value={licenceExpiresAt} onChangeText={setLicenceExpiresAt} placeholder="2028-10-15" />
          <TransportUploadAndPreview
            bucket="driver-documents"
            label="Licence / Medical Certificate"
            currentFileAssetId={docAssetId}
            currentFilename={docName}
            uploadFileHandler={(input) => uploadTransportAsset(input)}
            onUploaded={(asset) => {
              setDocAssetId(asset.fileAssetId);
              setDocName(asset.originalFilename);
            }}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <AppButton variant="outline" loading={saving} label={t("Save")} onPress={() => void saveDriverProfile(false)} />
            {canVerifyDocs ? (
              <AppButton
                variant="primary"
                loading={saving}
                label={t("Verify Details")}
                icon={<UserCheck size={14} color="#FFFFFF" />}
                onPress={() => void saveDriverProfile(true)}
              />
            ) : null}
          </View>
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
