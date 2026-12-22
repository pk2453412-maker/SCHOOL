import React, { useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { FileWarning,
  Plus,
  Shield } from "lucide-react-native";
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
  createIncidentReportApi,
  fetchIncidentReportsApi,
  invalidateTransportManager,
  updateIncidentReportApi,
  uploadTransportAsset,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { TransportUploadAndPreview } from "@/features/transport-manager/TransportUploadAndPreview";
import { useAuthStore } from "@/stores/auth.store";

interface IncidentRow {
  id: string;
  incidentNumber: string;
  category: string;
  occurredAt: string;
  locationText: string;
  description: string;
  immediateActions?: string | null;
  status: string;
}

export default function TransportIncidentsScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("NEAR_MISS");
  const [vehicleId, setVehicleId] = useState("");
  const [locationText, setLocationText] = useState("");
  const [description, setDescription] = useState("");
  const [immediateActions, setImmediateActions] = useState("");
  const [attachmentId, setAttachmentId] = useState<string | null>(null);
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["transport-incidents-list", bootstrap?.school.id, epoch],
    queryFn: () => fetchIncidentReportsApi(),
    enabled: Boolean(bootstrap),
  });

  const dashQuery = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
  });

  const incidents = (query.data?.incidents ?? []) as IncidentRow[];

  const createIncident = async () => {
    setSaving(true);
    setError(null);
    try {
      await createIncidentReportApi({
        category,
        occurredAt: new Date().toISOString(),
        vehicleId: vehicleId || null,
        locationText: locationText.trim(),
        description: description.trim(),
        immediateActions: immediateActions.trim() || null,
        attachmentFileAssetId: attachmentId,
      });
      await query.refetch();
      invalidateTransportManager(queryClient);
      setOpen(false);
      setLocationText("");
      setDescription("");
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const advanceStatus = async (incidentId: string, status: string) => {
    setError(null);
    try {
      await updateIncidentReportApi(incidentId, { status, note: `Updated to ${status}` });
      await query.refetch();
    } catch (err) {
      setError(toConciseErrorMessage(err));
    }
  };

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Incidents")}
        subtitle={`${incidents.length} confidential log(s)`}
        rightAction={
          <AppButton compact variant="primary" label={t("Report Incident")} icon={<Plus size={14} color="#FFFFFF" />} onPress={() => setOpen(true)} />
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        <SurfaceGroup style={{ padding: spacing.md, gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Shield size={15} color={colors.accent} />
            <AppText variant="bodyMedium" color={colors.textPrimary}>Confidential Safeguarding Record</AppText>
          </View>
          <AppText variant="micro" tone="secondary">
            Student identifiers and sensitive incident details remain restricted to authorized leadership and Transport governance roles.
          </AppText>
        </SurfaceGroup>

        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          incidents.map((inc) => (
            <SurfaceGroup key={inc.id} style={{ padding: spacing.md, gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <FileWarning size={15} color={colors.warningText} />
                    <AppText variant="bodyMedium" color={colors.textPrimary}>
                      {inc.incidentNumber} • {inc.category.replace(/_/g, " ")}
                    </AppText>
                  </View>
                  <AppText variant="micro" tone="secondary">{inc.locationText} • {new Date(inc.occurredAt).toLocaleString()}</AppText>
                  <AppText variant="micro" color={colors.textPrimary}>{inc.description}</AppText>
                </View>
                <TransportStatusBadge label={inc.status} status={inc.status === "RESOLVED" || inc.status === "CLOSED" ? "COMPLETED" : "UNDER_REVIEW"} isDark={isDark} />
              </View>

              {inc.status !== "CLOSED" ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {inc.status === "REPORTED" ? (
                    <AppButton compact variant="outline" label={t("Acknowledge")} onPress={() => void advanceStatus(inc.id, "ACKNOWLEDGED")} />
                  ) : null}
                  {inc.status !== "ESCALATED" ? (
                    <AppButton compact variant="danger" label={t("Escalate")} onPress={() => void advanceStatus(inc.id, "ESCALATED")} />
                  ) : null}
                  <AppButton compact variant="primary" label={t("Resolve")} onPress={() => void advanceStatus(inc.id, "RESOLVED")} />
                </View>
              ) : null}
            </SurfaceGroup>
          ))
        )}
      </ScrollView>

      <BottomSheet visible={open} title={t("Report Incident")} onClose={() => setOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(["ACCIDENT", "NEAR_MISS", "BREAKDOWN_STRANDING", "MEDICAL_EMERGENCY", "HANDOVER_BREACH", "DISCIPLINARY", "ROUTE_HAZARD"] as const).map((cat) => (
              <FilterChip key={cat} label={cat.replace(/_/g, " ")} selected={category === cat} onPress={() => setCategory(cat)} />
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(dashQuery.data?.vehicles ?? []).map((v) => (
              <FilterChip key={v.id} label={v.vehicleNo} selected={vehicleId === v.id} onPress={() => setVehicleId(v.id)} />
            ))}
          </View>
          <AppInput label="Incident Location" value={locationText} onChangeText={setLocationText} />
          <AppInput label="Confidential Description" value={description} onChangeText={setDescription} />
          <AppInput label="Immediate Safety Actions Taken" value={immediateActions} onChangeText={setImmediateActions} />
          <TransportUploadAndPreview
            bucket="incidents"
            label="Supporting Photo / Police / Medical Note"
            currentFileAssetId={attachmentId}
            currentFilename={attachmentName}
            uploadFileHandler={(input) => uploadTransportAsset(input)}
            onUploaded={(asset) => {
              setAttachmentId(asset.fileAssetId);
              setAttachmentName(asset.originalFilename);
            }}
          />
          <AppButton variant="danger" loading={saving} label="Submit Confidential Report" onPress={() => void createIncident()} />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
