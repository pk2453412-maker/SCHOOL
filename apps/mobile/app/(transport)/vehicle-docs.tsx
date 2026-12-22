import React, { useMemo, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { Check,
  FileCheck,
  Plus,
  X } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { mobileApi,
  toConciseErrorMessage } from "@/api/session-client";
import { classifyDocumentExpiryBucket } from "@arclivo/operations/transport";
import {
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  FilterChip,
  ScreenHeader,
  SegmentedControl,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  AppInput,
  ErrorBanner,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import {
  fetchVehicleDocumentsWithExpiryApi,
  hasTransportPermission,
  invalidateTransportManager,
  uploadTransportAsset,
  uploadVehicleDocumentExtendedApi,
  type TransportManagerDashboardPayload,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { TransportUploadAndPreview } from "@/features/transport-manager/TransportUploadAndPreview";
import { useAuthStore } from "@/stores/auth.store";

interface ExtendedDocRow {
  id: string;
  vehicleId: string;
  vehicleNo?: string;
  vehicleName?: string;
  documentType: string;
  documentNumber?: string | null;
  issuingAuthority?: string | null;
  expiresAt?: string | null;
  version?: number;
  verificationStatus: string;
  fileAssetId?: string | null;
  expiryStatus?: { bucket: string; daysRemaining: number | null };
}

export default function TransportVehicleDocsScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [filter, setFilter] = useState("ALL");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [vehicleId, setVehicleId] = useState("");
  const [docType, setDocType] = useState("INSURANCE_CERTIFICATE");
  const [docNumber, setDocNumber] = useState("");
  const [authority, setAuthority] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [fileAssetId, setFileAssetId] = useState<string | null>(null);
  const [filename, setFilename] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dashQuery = useQuery({
    queryKey: ["transport-manager-dashboard", bootstrap?.school.id, epoch],
    queryFn: () => mobileApi.get<TransportManagerDashboardPayload>(MOBILE_ENDPOINTS.dashboard("transport-manager")),
    enabled: Boolean(bootstrap),
  });

  const docsQuery = useQuery({
    queryKey: ["transport-vehicle-docs-extended", bootstrap?.school.id, epoch],
    queryFn: () => fetchVehicleDocumentsWithExpiryApi(),
    enabled: Boolean(bootstrap),
  });

  const rawDocs: ExtendedDocRow[] = useMemo(() => {
    const fetched = (docsQuery.data?.documents ?? []) as ExtendedDocRow[];
    if (fetched.length > 0) return fetched;
    return (dashQuery.data?.vehicleDocuments ?? []).map((d) => ({
      ...d,
      expiryStatus: classifyDocumentExpiryBucket(d.expiresAt),
    }));
  }, [dashQuery.data?.vehicleDocuments, docsQuery.data?.documents]);

  const filteredDocs = useMemo(() => {
    if (filter === "EXPIRING") {
      return rawDocs.filter((d) =>
        ["REMINDER_1D", "REMINDER_7D", "REMINDER_15D", "REMINDER_30D"].includes(d.expiryStatus?.bucket ?? ""),
      );
    }
    if (filter === "EXPIRED") return rawDocs.filter((d) => d.expiryStatus?.bucket === "EXPIRED");
    if (filter === "UNVERIFIED") return rawDocs.filter((d) => d.verificationStatus === "UNVERIFIED");
    return rawDocs;
  }, [filter, rawDocs]);

  const canManageDocs = hasTransportPermission(bootstrap, "transport.manage_documents");

  const handleUploadDoc = async () => {
    setSaving(true);
    setError(null);
    try {
      await uploadVehicleDocumentExtendedApi({
        vehicleId: vehicleId || dashQuery.data?.vehicles[0]?.id,
        documentType: docType,
        documentNumber: docNumber.trim() || null,
        issuingAuthority: authority.trim() || null,
        expiresAt: expiresAt.trim() || null,
        fileAssetId,
        reminderDays: [30, 15, 7, 1],
      });
      await docsQuery.refetch();
      invalidateTransportManager(queryClient);
      setSheetOpen(false);
      setDocNumber("");
      setAuthority("");
      setExpiresAt("");
      setFileAssetId(null);
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async (docId: string, status: "VERIFIED" | "REJECTED") => {
    setError(null);
    try {
      await mobileApi.patch(MOBILE_ENDPOINTS.transportVehicleDocumentById(docId), {
        status,
        reason: status === "VERIFIED" ? "Verified in transport document center" : "Renewal or clearer scan required",
      });
      await docsQuery.refetch();
      invalidateTransportManager(queryClient);
    } catch (err) {
      setError(toConciseErrorMessage(err));
    }
  };

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Vehicle Documents")}
        subtitle={`${filteredDocs.length} record(s)`}
        rightAction={
          canManageDocs ? (
            <AppButton
              compact
              variant="primary"
              label={t("Add Document")}
              icon={<Plus size={14} color="#FFFFFF" />}
              onPress={() => {
                setVehicleId((p) => p || dashQuery.data?.vehicles[0]?.id || "");
                setSheetOpen(true);
              }}
            />
          ) : null
        }
      />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={
          <RefreshControl refreshing={docsQuery.isRefetching} onRefresh={() => void docsQuery.refetch()} />
        }
      >
        <SegmentedControl
          value={filter}
          onChange={setFilter}
          options={[
            { label: t("All"), value: "ALL" },
            { label: "30/15/7/1d", value: "EXPIRING" },
            { label: "Expired", value: "EXPIRED" },
            { label: "Pending", value: "UNVERIFIED" },
          ]}
        />

        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}

        {docsQuery.isLoading && dashQuery.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          filteredDocs.map((doc) => {
            const vNo =
              doc.vehicleNo ?? dashQuery.data?.vehicles.find((v) => v.id === doc.vehicleId)?.vehicleNo ?? "Bus";
            const expBucket = doc.expiryStatus?.bucket ?? "NO_EXPIRY";
            return (
              <SurfaceGroup key={doc.id} style={{ padding: spacing.md, gap: 8 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <FileCheck size={15} color={colors.accent} />
                      <AppText variant="bodyMedium" color={colors.textPrimary}>
                        {vNo} • {doc.documentType.replace(/_/g, " ")} (v{doc.version ?? 1})
                      </AppText>
                    </View>
                    <AppText variant="micro" tone="secondary">
                      {[
                        doc.documentNumber ? `#${doc.documentNumber}` : null,
                        doc.issuingAuthority ?? null,
                        doc.expiresAt ? `Exp: ${String(doc.expiresAt).slice(0, 10)}` : "No expiry",
                      ]
                        .filter(Boolean)
                        .join(" • ")}
                    </AppText>
                  </View>
                  <TransportStatusBadge label={doc.verificationStatus} status={doc.verificationStatus} isDark={isDark} />
                </View>

                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <TransportStatusBadge
                    label={expBucket === "EXPIRED" ? "EXPIRED" : expBucket.startsWith("REMINDER_") ? `${expBucket} (${doc.expiryStatus?.daysRemaining}d)` : expBucket}
                    tone={expBucket === "EXPIRED" ? "red" : expBucket.startsWith("REMINDER_") ? "orange" : "green"}
                    isDark={isDark}
                  />
                  {doc.fileAssetId ? (
                    <TransportStatusBadge label="Attachment Linked" tone="blue" isDark={isDark} />
                  ) : null}
                </View>

                {canManageDocs && doc.verificationStatus === "UNVERIFIED" ? (
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <AppButton
                      compact
                      variant="primary"
                      label={t("Verify Details")}
                      icon={<Check size={14} color="#FFFFFF" />}
                      onPress={() => void handleVerify(doc.id, "VERIFIED")}
                    />
                    <AppButton
                      compact
                      variant="danger"
                      label={t("Reject")}
                      icon={<X size={14} color="#FFFFFF" />}
                      onPress={() => void handleVerify(doc.id, "REJECTED")}
                    />
                  </View>
                ) : null}
              </SurfaceGroup>
            );
          })
        )}
      </ScrollView>

      <BottomSheet visible={sheetOpen} title={t("Add Document")} onClose={() => setSheetOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(dashQuery.data?.vehicles ?? []).map((v) => (
              <FilterChip key={v.id} label={v.vehicleNo} selected={vehicleId === v.id} onPress={() => setVehicleId(v.id)} />
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(
              [
                "REGISTRATION_CERTIFICATE",
                "INSURANCE_CERTIFICATE",
                "FITNESS_CERTIFICATE",
                "POLLUTION_CERTIFICATE",
                "TRANSPORT_PERMIT",
                "ROAD_TAX_RECEIPT",
                "MAINTENANCE_CERTIFICATE",
                "GPS_INSTALLATION_DOC",
                "CONTRACT_DOCUMENT",
              ] as const
            ).map((dt) => (
              <FilterChip key={dt} label={dt.replace(/_CERTIFICATE|_DOCUMENT/g, "")} selected={docType === dt} onPress={() => setDocType(dt)} />
            ))}
          </View>
          <AppInput label="Document Number" value={docNumber} onChangeText={setDocNumber} placeholder="e.g. INS-2026-991" />
          <AppInput label="Issuing Authority" value={authority} onChangeText={setAuthority} placeholder="e.g. RTO / Insurance Co" />
          <AppInput label="Expiry Date (YYYY-MM-DD)" value={expiresAt} onChangeText={setExpiresAt} placeholder="2027-06-30" />
          <TransportUploadAndPreview
            bucket="vehicle-documents"
            label="Certificate Scan (PDF / Camera Photo)"
            currentFileAssetId={fileAssetId}
            currentFilename={filename}
            uploadFileHandler={(input) => uploadTransportAsset(input)}
            onUploaded={(asset) => {
              setFileAssetId(asset.fileAssetId);
              setFilename(asset.originalFilename);
            }}
          />
          <AppButton variant="primary" loading={saving} label={t("Save")} onPress={() => void handleUploadDoc()} />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
