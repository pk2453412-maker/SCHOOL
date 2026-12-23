import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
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
import { useInventoryCapabilities, useInventoryMutation, useInventoryWorkspace } from "../inventory-api";
import { useInventoryStrings } from "../inventory-locale";
import { queueInventoryDraft } from "../inventory-offline";

export function InventoryRequestsScreen({
  mode,
}: {
  mode: "requests" | "requisitions" | "quotations" | "damage";
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const strings = useInventoryStrings();
  const caps = useInventoryCapabilities();
  const isOffline = useNetInfo().isConnected === false;
  const bootstrap = useAuthStore((s) => s.bootstrap);

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string | undefined>(undefined);
  const ws = useInventoryWorkspace(selectedWarehouseId);
  const mut = useInventoryMutation();

  const [deptName, setDeptName] = useState("Science Laboratory");
  const [reqReason, setReqReason] = useState("");
  const [itemId, setItemId] = useState("");
  const [reqQty, setReqQty] = useState("5");

  const [dmgTitle, setDmgTitle] = useState("");
  const [dmgDesc, setDmgDesc] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const items = ws.data?.items ?? [];
  const activeWhId = selectedWarehouseId ?? ws.data?.activeWarehouseId ?? ws.data?.warehouses[0]?.id ?? "";
  const activeItem = items.find((i) => i.id === itemId) ?? items[0];

  async function submitPurchaseRequisition() {
    if (!activeItem) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.procurementRequisitions, {
        departmentName: deptName.trim(),
        reason: reqReason.trim() || "Department replenishment requirement",
        priority: "NORMAL",
        currency: "INR",
        idempotencyKey: createIdempotencyKey("prq"),
        lines: [{ itemId: activeItem.id, description: activeItem.name, quantity: reqQty || "1" }],
      });
      setReqReason("");
      setFeedback(strings.tr("Purchase requisition submitted for approval.", "खरीद अनुरोध स्वीकृति के लिए भेजा गया।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function submitDamagedReport() {
    if (!dmgTitle.trim()) return;
    setBusy(true);
    setError("");
    try {
      if (isOffline) {
        await queueInventoryDraft({
          scope: `${bootstrap?.school?.id ?? "s"}:${bootstrap?.user.id ?? "u"}`,
          operationType: "INVENTORY_MANAGER_DRAFT",
          resourceId: activeWhId || "00000000-0000-4000-8000-000000000001",
          title: dmgTitle.trim(),
          payload: {
            warehouseId: activeWhId || null,
            itemId: activeItem?.id ?? null,
            kind: "DAMAGED_LOST",
            title: dmgTitle.trim(),
            description: dmgDesc.trim() || "Damaged stock incident report",
            priority: "HIGH",
          },
        });
        setFeedback(strings.tr("Damage report saved offline cleanly.", "क्षति रिपोर्ट ऑफलाइन सहेजी गई।"));
      } else {
        await mut.mutateAsync({
          operation: "CREATE_RECORD",
          record: {
            warehouseId: activeWhId || null,
            itemId: activeItem?.id ?? null,
            kind: "DAMAGED_LOST",
            title: dmgTitle.trim(),
            description: dmgDesc.trim() || "Damaged/lost exception awaiting inspection",
            priority: "HIGH",
            data: { financialLiabilityAppliedAutomatically: false },
          },
        });
        setFeedback(strings.tr("Damaged/lost report logged for approval.", "क्षति रिपोर्ट दर्ज की गई।"));
      }
      setDmgTitle("");
      setDmgDesc("");
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <InventoryShell
      activeTab="requests"
      title={
        mode === "requisitions"
          ? strings.actions.requisitions
          : mode === "quotations"
            ? strings.actions.quotations
            : mode === "damage"
              ? strings.actions.damage
              : strings.actions.requests
      }
      showBack={mode !== "requests"}
      data={ws.data}
      selectedWarehouseId={activeWhId}
      onSelectWarehouseId={setSelectedWarehouseId}
      isOffline={isOffline}
    >
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {feedback ? <AppText variant="micro" color="success">{feedback}</AppText> : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <AppButton label={strings.actions.requests} compact variant={mode === "requests" ? "primary" : "secondary"} onPress={() => router.replace("/(roles)/inventory-requests")} />
        <AppButton label={strings.actions.requisitions} compact variant={mode === "requisitions" ? "primary" : "secondary"} onPress={() => router.push("/(roles)/inventory-requisitions")} />
        <AppButton label={strings.actions.quotations} compact variant={mode === "quotations" ? "primary" : "secondary"} onPress={() => router.push("/(roles)/inventory-quotations")} />
        <AppButton label={strings.actions.damage} compact variant={mode === "damage" ? "primary" : "secondary"} onPress={() => router.push("/(roles)/inventory-damage")} />
      </View>

      {mode === "requests" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.requests}</AppText>
          {(ws.data?.issueRequests ?? []).length === 0 ? (
            <EmptyState title={strings.tr("No pending department issue requests.", "कोई लंबित विभाग अनुरोध नहीं।")} />
          ) : (
            (ws.data?.issueRequests ?? []).map((r) => (
              <SurfaceGroup key={r.id} style={{ gap: 4 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <AppText variant="buttonLabel">{r.departmentName}</AppText>
                  <StockStatusBadge status={r.status} compact />
                </View>
                <AppText variant="micro" tone="secondary">{r.reason}</AppText>
              </SurfaceGroup>
            ))
          )}
        </SurfaceGroup>
      ) : null}

      {mode === "requisitions" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.requisitions}</AppText>
          {caps.canManageProcurement ? (
            <>
              <TextInputField label={strings.tr("Department", "विभाग")} value={deptName} onChangeText={setDeptName} />
              <SelectInput
                label={strings.tr("Item", "सामान")}
                value={activeItem?.id ?? ""}
                options={items.map((i) => ({ value: i.id, label: `${i.name} (${i.sku})` }))}
                onSelect={setItemId}
              />
              <TextInputField label={strings.tr("Required Quantity", "आवश्यक मात्रा")} value={reqQty} onChangeText={setReqQty} keyboardType="numeric" />
              <TextInputField label={strings.tr("Purpose / Reason", "उद्देश्य")} value={reqReason} onChangeText={setReqReason} placeholder="Term 2 replenishment" />
              <AppButton label={strings.tr("Submit Requisition", "खरीद अनुरोध भेजें")} loading={busy} onPress={() => void submitPurchaseRequisition()} />
            </>
          ) : null}
          {(ws.data?.requisitions ?? []).map((req) => (
            <View key={req.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 }}>
              <AppText variant="meta" style={{ flex: 1 }}>{req.requisitionNo} · {req.departmentName}</AppText>
              <StockStatusBadge status={req.status} compact />
            </View>
          ))}
        </SurfaceGroup>
      ) : null}

      {mode === "quotations" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.tr("Supplier Quotation Comparison", "कोटेशन तुलना")}</AppText>
          <AppText variant="micro" tone="secondary">
            {strings.tr(
              "Suppliers are never auto-selected or paid without explicit approval.",
              "बिना स्वीकृति कोई आपूर्तिकर्ता या भुगतान स्वतः चयनित नहीं होता।",
            )}
          </AppText>
        </SurfaceGroup>
      ) : null}

      {mode === "damage" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.damage}</AppText>
          <AppText variant="micro" tone="secondary">
            {strings.tr(
              "Reports isolate damaged stock from available balances without imposing automatic fines.",
              "क्षति रिपोर्ट स्टॉक को अलग करती है और स्वतः आर्थिक दंड लागू नहीं करती।",
            )}
          </AppText>
          <TextInputField label={strings.tr("Exception Summary", "क्षति सारांश")} value={dmgTitle} onChangeText={setDmgTitle} placeholder="Damaged lab beakers / Missing tablet" />
          <TextInputField label={strings.tr("Observation Details", "विवरण")} value={dmgDesc} onChangeText={setDmgDesc} />
          <AppButton label={strings.tr("Submit Damage Report", "क्षति रिपोर्ट सहेजें")} loading={busy} onPress={() => void submitDamagedReport()} />
        </SurfaceGroup>
      ) : null}
    </InventoryShell>
  );
}
