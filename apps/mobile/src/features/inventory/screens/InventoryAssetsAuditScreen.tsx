import React, { useState } from "react";
import { View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useNetInfo } from "@react-native-community/netinfo";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import {
  AppButton,
  AppText,
  EmptyState,
  SelectInput,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";
import { StockStatusBadge } from "../InventoryBadges";
import { InventoryShell } from "../InventoryShell";
import { useInventoryCapabilities, useInventoryWorkspace } from "../inventory-api";
import { useInventoryStrings } from "../inventory-locale";
import { queueInventoryDraft } from "../inventory-offline";

export function InventoryAssetsAuditScreen({
  mode,
}: {
  mode: "assets" | "maintenance" | "audit";
}) {
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const strings = useInventoryStrings();
  const caps = useInventoryCapabilities();
  const isOffline = useNetInfo().isConnected === false;
  const bootstrap = useAuthStore((s) => s.bootstrap);

  const ws = useInventoryWorkspace();
  const [assetCode, setAssetCode] = useState("");
  const [assetName, setAssetName] = useState("");
  const [assetLoc, setAssetLoc] = useState("Computer Lab 1");

  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [workTitle, setWorkTitle] = useState("");
  const [workDesc, setWorkDesc] = useState("");

  const [auditRef, setAuditRef] = useState("AUD-2027-Q1");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const assets = ws.data?.assets ?? [];
  const activeAsset = assets.find((a) => a.id === selectedAssetId) ?? assets[0];

  async function registerAsset() {
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.assets, {
        assetCode: assetCode.trim(),
        name: assetName.trim(),
        location: assetLoc.trim(),
        condition: "GOOD",
      });
      setAssetCode("");
      setAssetName("");
      setFeedback(strings.tr("Asset registered with opaque QR tag.", "संपत्ति अपारदर्शी QR टैग सहित सहेजी गई।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function createWorkOrder() {
    if (!activeAsset || !workTitle.trim()) return;
    setBusy(true);
    setError("");
    try {
      if (isOffline) {
        await queueInventoryDraft({
          scope: `${bootstrap?.school?.id ?? "s"}:${bootstrap?.user.id ?? "u"}`,
          operationType: "INVENTORY_MAINTENANCE_DRAFT",
          resourceId: activeAsset.id,
          title: workTitle.trim(),
          payload: {
            assetId: activeAsset.id,
            title: workTitle.trim(),
            description: workDesc.trim() || "Offline maintenance request",
          },
        });
        setFeedback(strings.tr("Maintenance draft saved offline.", "रखरखाव मसौदा ऑफलाइन सहेजा गया।"));
      } else {
        await mobileApi.post(MOBILE_ENDPOINTS.assetWorkOrders, {
          assetId: activeAsset.id,
          title: workTitle.trim(),
          description: workDesc.trim() || "Scheduled preventive maintenance",
          idempotencyKey: createIdempotencyKey("astwo"),
        });
        setFeedback(strings.tr("Maintenance work order created.", "रखरखाव कार्य आदेश बनाया गया।"));
        await qc.invalidateQueries({ queryKey: ["inventory"] });
      }
      setWorkTitle("");
      setWorkDesc("");
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function startAudit() {
    const whId = ws.data?.activeWarehouseId ?? ws.data?.warehouses[0]?.id;
    if (!whId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.inventoryStocktakes, {
        warehouseId: whId,
        reference: auditRef.trim(),
        idempotencyKey: createIdempotencyKey("stktake"),
      });
      setFeedback(strings.tr("Physical stocktake snapshot started.", "भौतिक सत्यापन स्नैपशॉट शुरू किया गया।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <InventoryShell
      activeTab="more"
      title={
        mode === "maintenance"
          ? strings.actions.maintenance
          : mode === "audit"
            ? strings.actions.audit
            : strings.actions.assets
      }
      showBack
      data={ws.data}
      isOffline={isOffline}
    >
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {feedback ? <AppText variant="micro" color="success">{feedback}</AppText> : null}

      {mode === "assets" ? (
        <>
          {caps.canManageAssets ? (
            <SurfaceGroup style={{ gap: spacing.sm }}>
              <AppText variant="rowTitle">{strings.actions.assets}</AppText>
              <TextInputField label={strings.tr("Asset Tag / Code", "संपत्ति कोड")} value={assetCode} onChangeText={setAssetCode} placeholder="IT-LAB-024" />
              <TextInputField label={strings.tr("Asset Name", "संपत्ति का नाम")} value={assetName} onChangeText={setAssetName} placeholder="Smart Interactive Panel" />
              <TextInputField label={strings.tr("Assigned Location", "स्थान")} value={assetLoc} onChangeText={setAssetLoc} />
              <AppButton label={strings.tr("Register Asset", "संपत्ति दर्ज करें")} loading={busy} onPress={() => void registerAsset()} />
            </SurfaceGroup>
          ) : null}
          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.tr(`Registered Assets (${assets.length})`, "पंजीकृत संपत्तियाँ")}</AppText>
            {assets.map((a) => (
              <View key={a.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 }}>
                <AppText variant="meta" style={{ flex: 1 }}>{a.assetCode} · {a.name} ({a.location ?? "Store"})</AppText>
                <StockStatusBadge status={a.status} compact />
              </View>
            ))}
          </SurfaceGroup>
        </>
      ) : null}

      {mode === "maintenance" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.maintenance}</AppText>
          {assets.length > 0 ? (
            <>
              <SelectInput
                label={strings.tr("Asset", "संपत्ति")}
                value={activeAsset?.id ?? ""}
                options={assets.map((a) => ({ value: a.id, label: `${a.assetCode} · ${a.name}` }))}
                onSelect={setSelectedAssetId}
              />
              <TextInputField label={strings.tr("Work Order Title", "रखरखाव कार्य")} value={workTitle} onChangeText={setWorkTitle} placeholder="Projector lamp service" />
              <TextInputField label={strings.tr("Problem Description", "समस्या विवरण")} value={workDesc} onChangeText={setWorkDesc} />
              <AppButton label={strings.tr("Create Work Order", "कार्य आदेश बनाएँ")} loading={busy} onPress={() => void createWorkOrder()} />
            </>
          ) : null}
          {(ws.data?.workOrders ?? []).map((wo) => (
            <View key={wo.id} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
              <AppText variant="meta">{wo.workOrderNo} · {wo.title}</AppText>
              <StockStatusBadge status={wo.status} compact />
            </View>
          ))}
        </SurfaceGroup>
      ) : null}

      {mode === "audit" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.audit}</AppText>
          <TextInputField label={strings.tr("Stocktake Audit Reference", "सत्यापन संदर्भ")} value={auditRef} onChangeText={setAuditRef} />
          <AppButton label={strings.tr("Start Physical Verification Snapshot", "सत्यापन शुरू करें")} loading={busy} onPress={() => void startAudit()} />
          {(ws.data?.stocktakes ?? []).length === 0 ? (
            <EmptyState title={strings.tr("No active stocktakes.", "कोई भौतिक सत्यापन सत्र नहीं।")} />
          ) : (
            (ws.data?.stocktakes ?? []).map((st) => (
              <View key={st.id} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
                <AppText variant="meta">{st.reference}</AppText>
                <StockStatusBadge status={st.status} compact />
              </View>
            ))
          )}
        </SurfaceGroup>
      ) : null}
    </InventoryShell>
  );
}
