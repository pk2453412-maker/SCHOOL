import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { AlertTriangle, CheckCircle2, ClipboardCheck, ShieldAlert } from "lucide-react-native";
import {
  AppButton,
  TextInputField,
  AppText,
  BottomSheet,
  FilterChip,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { defaultPreTripChecklistTemplate, evaluatePreTripChecklistReadiness } from "@arclivo/operations/transport";
import { useTransportLocale } from "./transport-locale";
import { TransportStatusBadge } from "./TransportStatusBadges";
import { TransportUploadAndPreview, type TransportUploadedAsset } from "./TransportUploadAndPreview";

export interface ChecklistDraftItem {
  code: string;
  label: string;
  mandatory: boolean;
  status: "PASS" | "FAIL" | "NA";
  remarks?: string | null;
}

export function TransportChecklistSheet({
  visible,
  tripLabel,
  vehicleLabel,
  existingItems,
  existingStatus,
  isOffline = false,
  onClose,
  onSubmit,
  uploadFileHandler,
}: {
  visible: boolean;
  tripLabel: string;
  vehicleLabel: string;
  existingItems?: ChecklistDraftItem[] | null;
  existingStatus?: string | null;
  isOffline?: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    items: ChecklistDraftItem[];
    mode: "DRAFT" | "SUBMIT" | "CLEAR" | "FLAG_ISSUE";
    photoFileAssetId: string | null;
    clearanceRemarks: string | null;
  }) => Promise<void>;
  uploadFileHandler?: (input: {
    bucket: string;
    fileName: string;
    mimeType: string;
    base64Data: string;
  }) => Promise<TransportUploadedAsset>;
}) {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();

  const initialItems = useMemo<ChecklistDraftItem[]>(
    () =>
      existingItems && existingItems.length > 0
        ? existingItems
        : defaultPreTripChecklistTemplate.map((item) => ({
            code: item.code,
            label: item.label,
            mandatory: item.mandatory,
            status: "PASS",
            remarks: null,
          })),
    [existingItems],
  );

  const [items, setItems] = useState<ChecklistDraftItem[]>(initialItems);
  const [clearanceRemarks, setClearanceRemarks] = useState("");
  const [photoAssetId, setPhotoAssetId] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [busyMode, setBusyMode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const readiness = evaluatePreTripChecklistReadiness(items);

  const updateStatus = (code: string, status: "PASS" | "FAIL" | "NA") => {
    setItems((prev) => prev.map((it) => (it.code === code ? { ...it, status } : it)));
  };

  const updateRemark = (code: string, remarks: string) => {
    setItems((prev) => prev.map((it) => (it.code === code ? { ...it, remarks } : it)));
  };

  const runAction = async (mode: "DRAFT" | "SUBMIT" | "CLEAR" | "FLAG_ISSUE") => {
    if (mode === "CLEAR" && !readiness.mandatoryPassed) {
      setError("Mandatory safety checklist items failed — human override is blocked by policy.");
      return;
    }
    setBusyMode(mode);
    setError(null);
    try {
      await onSubmit({
        items,
        mode,
        photoFileAssetId: photoAssetId,
        clearanceRemarks: clearanceRemarks.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save pre-trip checklist");
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <BottomSheet visible={visible} title={`${t("Pre-Trip Checklist")} • ${vehicleLabel}`} onClose={onClose}>
      <View style={{ gap: spacing.md }}>
        <SurfaceGroup style={{ padding: spacing.md, gap: 6 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <ClipboardCheck size={16} color={colors.accent} />
              <AppText variant="bodyMedium" color={colors.textPrimary}>
                {tripLabel}
              </AppText>
            </View>
            {existingStatus ? <TransportStatusBadge label={existingStatus} status={existingStatus} isDark={isDark} /> : null}
          </View>
          <AppText variant="micro" tone="secondary">
            All mandatory safety & compliance items require PASS before authorized human clearance.
          </AppText>
        </SurfaceGroup>

        {!readiness.mandatoryPassed ? (
          <SurfaceGroup
            style={{
              padding: spacing.md,
              borderColor: colors.error,
              backgroundColor: colors.errorSoft,
              gap: 4,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <ShieldAlert size={16} color={colors.error} />
              <AppText variant="bodyMedium" color={colors.error}>
                Mandatory Safety Check Blocking Departure
              </AppText>
            </View>
            <AppText variant="micro" color={colors.textPrimary}>
              Failed mandatory items: {readiness.failedMandatoryCodes.join(", ")}
            </AppText>
          </SurfaceGroup>
        ) : null}

        {items.map((item) => (
          <SurfaceGroup key={item.code} style={{ padding: spacing.md, gap: 8 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
              <AppText variant="bodyMedium" color={colors.textPrimary} style={{ flex: 1 }}>
                {item.label}
              </AppText>
              <TransportStatusBadge
                label={item.mandatory ? "Mandatory" : "Optional"}
                tone={item.mandatory ? "blue" : "grey"}
                isDark={isDark}
              />
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {(["PASS", "FAIL", "NA"] as const).map((status) => (
                <FilterChip
                  key={status}
                  label={status}
                  selected={item.status === status}
                  onPress={() => updateStatus(item.code, status)}
                />
              ))}
            </View>
            {item.status === "FAIL" ? (
              <TextInputField
                label="Defect / Action Required"
                value={item.remarks ?? ""}
                onChangeText={(txt) => updateRemark(item.code, txt)}
                placeholder="Describe issue observed during physical inspection"
              />
            ) : null}
          </SurfaceGroup>
        ))}

        <TransportUploadAndPreview
          bucket="checklists"
          label="Supporting Inspection Photograph (Optional)"
          currentFileAssetId={photoAssetId}
          currentFilename={photoName}
          uploadFileHandler={uploadFileHandler}
          onUploaded={(asset) => {
            setPhotoAssetId(asset.fileAssetId);
            setPhotoName(asset.originalFilename);
          }}
        />

        <TextInputField
          label="Inspector Clearance Remarks"
          value={clearanceRemarks}
          onChangeText={setClearanceRemarks}
          placeholder="Notes for driver/conductor or maintenance follow-up"
        />

        {error ? (
          <AppText variant="micro" color={colors.error}>
            {error}
          </AppText>
        ) : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <AppButton
            compact
            variant="outline"
            loading={busyMode === "DRAFT"}
            label={isOffline ? "Save Offline Draft" : "Save Draft"}
            onPress={() => void runAction("DRAFT")}
          />
          <AppButton
            compact
            variant="secondary"
            loading={busyMode === "SUBMIT"}
            label={t("Submit Checklist")}
            onPress={() => void runAction("SUBMIT")}
          />
          <AppButton
            compact
            variant="primary"
            disabled={!readiness.mandatoryPassed || isOffline}
            loading={busyMode === "CLEAR"}
            label={t("Clear for Departure")}
            icon={<CheckCircle2 size={14} color="#FFFFFF" />}
            onPress={() => void runAction("CLEAR")}
          />
          <AppButton
            compact
            variant="danger"
            loading={busyMode === "FLAG_ISSUE"}
            label={t("Flag Issue")}
            icon={<AlertTriangle size={14} color="#FFFFFF" />}
            onPress={() => void runAction("FLAG_ISSUE")}
          />
        </View>
      </View>
    </BottomSheet>
  );
}
