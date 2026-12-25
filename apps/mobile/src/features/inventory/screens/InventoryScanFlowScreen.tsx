import React, { useState } from "react";
import { View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { buildOpaqueInventoryQrPayload, validateInventoryBarcode } from "@arclivo/operations/inventory";
import {
  AppButton,
  AppText,
  EmptyState,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { QuantityStepper, StockStatusBadge } from "../InventoryBadges";
import { InventoryScanner, type ScannedInventoryEntity } from "../InventoryScanner";
import { InventoryShell } from "../InventoryShell";
import { useInventoryCapabilities, useInventoryMutation, useInventoryWorkspace } from "../inventory-api";
import { useInventoryStrings } from "../inventory-locale";

export function InventoryScanFlowScreen({
  mode,
}: {
  mode: "scan" | "inward" | "outward" | "returns" | "transfers" | "labels";
}) {
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const strings = useInventoryStrings();
  const caps = useInventoryCapabilities();

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string | undefined>(undefined);
  const ws = useInventoryWorkspace(selectedWarehouseId);
  const mut = useInventoryMutation();

  const [scanOp, setScanOp] = useState("STOCK_INWARD");
  const [scanned, setScanned] = useState<ScannedInventoryEntity | null>(null);
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("5");
  const [sourceRef, setSourceRef] = useState("CHALLAN-2027-01");
  const [reason, setReason] = useState("");

  // Return fields
  const [issueRef, setIssueRef] = useState("ISS-101");
  const [issuedQty, setIssuedQty] = useState("10");
  const [goodQty, setGoodQty] = useState("6");
  const [damagedQty, setDamagedQty] = useState("2");
  const [lostQty, setLostQty] = useState("0");

  // Transfer fields
  const [destWarehouseId, setDestWarehouseId] = useState("");

  // Labels
  const [labelCode, setLabelCode] = useState("STN-CHALK-01");

  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const items = ws.data?.items ?? [];
  const warehouses = ws.data?.warehouses ?? [];
  const activeWhId = selectedWarehouseId ?? ws.data?.activeWarehouseId ?? warehouses[0]?.id ?? "";
  const activeItem = items.find((i) => i.id === (itemId || scanned?.id || items[0]?.id));

  async function postMovement(movementType: "PURCHASE_RECEIPT" | "ADJUSTMENT_OUT") {
    if (!activeItem || !activeWhId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.inventoryMovements, {
        warehouseId: activeWhId,
        itemId: activeItem.id,
        movementType,
        quantity: qty,
        unitCode: activeItem.unitCode,
        sourceType: movementType === "PURCHASE_RECEIPT" ? "DIRECT_INWARD" : "MANUAL_OUTWARD",
        sourceId: sourceRef.trim() || "MANUAL-REF",
        reason: reason.trim() || "Confirmed inventory movement",
        idempotencyKey: createIdempotencyKey("invmv"),
      });
      setFeedback(strings.tr("Stock movement posted to immutable ledger.", "स्टॉक लेज़र में प्रविष्टि सुरक्षित।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function submitReturn() {
    if (!activeItem || !activeWhId) return;
    setError("");
    try {
      const res = (await mut.mutateAsync({
        operation: "RECORD_ITEM_RETURN",
        itemReturn: {
          issueReference: issueRef.trim(),
          itemId: activeItem.id,
          warehouseId: activeWhId,
          issuedQuantity: issuedQty,
          previouslyReturnedQuantity: "0",
          goodReturnQuantity: goodQty,
          damagedReturnQuantity: damagedQty,
          lostQuantity: lostQty,
          remarks: reason.trim() || "Condition inspected at store return",
        },
      })) as { restoredToAvailable?: string; nonRestorableQuarantined?: string };
      setFeedback(
        strings.tr(
          `Return processed: ${res.restoredToAvailable ?? goodQty} restored, ${res.nonRestorableQuarantined ?? damagedQty} quarantined.`,
          `वापसी दर्ज: ${res.restoredToAvailable ?? goodQty} उपलब्ध, ${res.nonRestorableQuarantined ?? damagedQty} क्षतिग्रस्त।`,
        ),
      );
    } catch (e) {
      setError(toConciseErrorMessage(e));
    }
  }

  async function requestTransfer() {
    if (!activeItem || !activeWhId) return;
    setBusy(true);
    setError("");
    try {
      const dest = destWarehouseId || warehouses.find((w) => w.id !== activeWhId)?.id || "";
      if (!dest) throw new Error("A distinct destination warehouse is required.");
      await mobileApi.post(MOBILE_ENDPOINTS.inventoryTransfers, {
        itemId: activeItem.id,
        sourceWarehouseId: activeWhId,
        destinationWarehouseId: dest,
        quantity: qty,
        reason: reason.trim() || "Store replenishment transfer",
        idempotencyKey: createIdempotencyKey("invtrf"),
      });
      setFeedback(strings.tr("Stock transfer requested for approval.", "स्थानांतरण अनुरोध भेजा गया।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function transferAction(
    transferId: string,
    action: "decision" | "dispatch" | "receive",
    body?: Record<string, unknown>,
  ) {
    setBusy(true);
    setError("");
    try {
      if (action === "decision") {
        await mobileApi.patch(MOBILE_ENDPOINTS.inventoryTransferDecision(transferId), body ?? {});
      } else if (action === "dispatch") {
        await mobileApi.post(MOBILE_ENDPOINTS.inventoryTransferDispatch(transferId), {});
      } else {
        await mobileApi.post(MOBILE_ENDPOINTS.inventoryTransferReceive(transferId), {});
      }
      setFeedback(strings.tr(`Transfer ${action} updated.`, `स्थानांतरण ${action} सहेजा गया।`));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const labelQr = buildOpaqueInventoryQrPayload({ entityKind: "ITEM", code: labelCode || "ITEM-01" });
  const labelBarcodeCheck = validateInventoryBarcode(labelCode || "ITEM-01");

  return (
    <InventoryShell
      activeTab="scan"
      title={
        mode === "inward"
          ? strings.actions.inward
          : mode === "outward"
            ? strings.actions.outward
            : mode === "returns"
              ? strings.actions.returns
              : mode === "transfers"
                ? strings.actions.transfers
                : mode === "labels"
                  ? strings.actions.labels
                  : strings.tabs.scan
      }
      showBack={mode !== "scan"}
      data={ws.data}
      selectedWarehouseId={activeWhId}
      onSelectWarehouseId={setSelectedWarehouseId}
    >
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {feedback ? <AppText variant="micro" color="success">{feedback}</AppText> : null}

      {mode === "scan" ? (
        <>
          <SelectInput
            label={strings.tr("Scanner Operation Mode", "स्कैनर कार्य चुनें")}
            value={scanOp}
            options={[
              { value: "FIND_ITEM", label: strings.tr("Identify Item / Asset", "सामान या संपत्ति पहचानें") },
              { value: "STOCK_INWARD", label: strings.actions.inward },
              { value: "STOCK_OUTWARD", label: strings.actions.outward },
              { value: "PHYSICAL_AUDIT", label: strings.actions.audit },
            ]}
            onSelect={setScanOp}
          />
          <InventoryScanner operationLabel={scanOp} onIdentified={setScanned} />
          {scanned ? (
            <SurfaceGroup style={{ gap: spacing.sm }}>
              <AppText variant="rowTitle">{scanned.name} ({scanned.code})</AppText>
              <QuantityStepper value={qty} onChange={setQty} />
              {scanOp === "STOCK_INWARD" && caps.canReceive ? (
                <AppButton label={strings.tr("Confirm Scanned Inward Receipt", "स्कैन प्राप्ति की पुष्टि करें")} loading={busy} onPress={() => void postMovement("PURCHASE_RECEIPT")} />
              ) : null}
              {scanOp === "STOCK_OUTWARD" && caps.canUpdate ? (
                <AppButton label={strings.tr("Confirm Scanned Outward", "स्कैन निर्गमन की पुष्टि करें")} loading={busy} onPress={() => void postMovement("ADJUSTMENT_OUT")} />
              ) : null}
            </SurfaceGroup>
          ) : null}
        </>
      ) : null}

      {mode === "inward" || mode === "outward" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{mode === "inward" ? strings.actions.inward : strings.actions.outward}</AppText>
          <SelectInput
            label={strings.tr("Inventory Item", "सामान")}
            value={activeItem?.id ?? ""}
            options={items.map((i) => ({ value: i.id, label: `${i.name} (${i.sku}) · Avail ${i.available}` }))}
            onSelect={setItemId}
          />
          <QuantityStepper value={qty} onChange={setQty} />
          <TextInputField label={strings.tr("Challan / Document Reference", "चालान / दस्तावेज़ संदर्भ")} value={sourceRef} onChangeText={setSourceRef} />
          <TextInputField label={strings.tr("Remarks", "टिप्पणी")} value={reason} onChangeText={setReason} placeholder="Department or delivery note" />
          <AppButton
            label={mode === "inward" ? strings.tr("Confirm Stock Inward", "प्राप्ति सहेजें") : strings.tr("Confirm Stock Outward", "निर्गमन सहेजें")}
            loading={busy}
            onPress={() => void postMovement(mode === "inward" ? "PURCHASE_RECEIPT" : "ADJUSTMENT_OUT")}
          />
        </SurfaceGroup>
      ) : null}

      {mode === "returns" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.returns}</AppText>
          <SelectInput
            label={strings.tr("Returned Item", "वापस आया सामान")}
            value={activeItem?.id ?? ""}
            options={items.map((i) => ({ value: i.id, label: `${i.name} (${i.sku})` }))}
            onSelect={setItemId}
          />
          <TextInputField label={strings.tr("Issue Reference", "जारी संदर्भ संख्या")} value={issueRef} onChangeText={setIssueRef} />
          <TextInputField label={strings.tr("Originally Issued Qty", "कुल जारी मात्रा")} value={issuedQty} onChangeText={setIssuedQty} keyboardType="numeric" />
          <TextInputField label={strings.tr("Good Return Qty (Restored to Store)", "सही वापसी (उपलब्ध स्टॉक)")} value={goodQty} onChangeText={setGoodQty} keyboardType="numeric" />
          <TextInputField label={strings.tr("Damaged Qty (Quarantined Only)", "क्षतिग्रस्त वापसी (अलग क्वारंटाइन)")} value={damagedQty} onChangeText={setDamagedQty} keyboardType="numeric" />
          <TextInputField label={strings.tr("Lost Qty", "गुम मात्रा")} value={lostQty} onChangeText={setLostQty} keyboardType="numeric" />
          <AppButton label={strings.tr("Inspect & Record Return", "निरीक्षण व वापसी दर्ज करें")} disabled={!activeItem || !activeWhId} loading={mut.isPending} onPress={() => void submitReturn()} />
        </SurfaceGroup>
      ) : null}

      {mode === "transfers" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.transfers}</AppText>
          {caps.canTransfer ? (
            <>
              <SelectInput
                label={strings.tr("Item to Transfer", "स्थानांतरित सामान")}
                value={activeItem?.id ?? ""}
                options={items.map((i) => ({ value: i.id, label: `${i.name} · ${i.available} ${i.unitCode}` }))}
                onSelect={setItemId}
              />
              <SelectInput
                label={strings.tr("Destination Store", "गंतव्य भंडार")}
                value={destWarehouseId || warehouses.find((w) => w.id !== activeWhId)?.id || ""}
                options={warehouses.filter((w) => w.id !== activeWhId).map((w) => ({ value: w.id, label: w.name }))}
                onSelect={setDestWarehouseId}
              />
              <QuantityStepper value={qty} onChange={setQty} />
              <AppButton label={strings.tr("Request Inter-Store Transfer", "स्थानांतरण अनुरोध भेजें")} loading={busy} onPress={() => void requestTransfer()} />
            </>
          ) : null}
          {(ws.data?.transfers ?? []).map((t) => {
            const itName = items.find((i) => i.id === t.itemId)?.name ?? t.itemId;
            return (
              <SurfaceGroup key={t.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <AppText variant="meta" style={{ flex: 1 }}>{itName} · {t.quantity} units · {t.reason}</AppText>
                  <StockStatusBadge status={t.status} compact />
                </View>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {t.status === "REQUESTED" && caps.canApproveTransfers ? (
                    <>
                      <AppButton
                        compact
                        label={strings.tr("Approve", "स्वीकृत करें")}
                        loading={busy}
                        onPress={() => void transferAction(t.id, "decision", { decision: "APPROVE", reason: "Approved for warehouse transfer." })}
                      />
                      <AppButton
                        compact
                        variant="secondary"
                        label={strings.tr("Reject", "अस्वीकार")}
                        loading={busy}
                        onPress={() => void transferAction(t.id, "decision", { decision: "REJECT", reason: "Rejected by inventory manager." })}
                      />
                    </>
                  ) : null}
                  {t.status === "APPROVED" && caps.canTransfer ? (
                    <AppButton
                      compact
                      label={strings.tr("Dispatch", "भेजें")}
                      loading={busy}
                      onPress={() => void transferAction(t.id, "dispatch")}
                    />
                  ) : null}
                  {t.status === "DISPATCHED" && caps.canReceive ? (
                    <AppButton
                      compact
                      label={strings.tr("Receive", "प्राप्त करें")}
                      loading={busy}
                      onPress={() => void transferAction(t.id, "receive")}
                    />
                  ) : null}
                </View>
              </SurfaceGroup>
            );
          })}
        </SurfaceGroup>
      ) : null}

      {mode === "labels" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.labels}</AppText>
          <TextInputField label={strings.tr("Item Code / Barcode", "सामान कोड")} value={labelCode} onChangeText={setLabelCode} />
          <StatusIndicator label={`Opaque QR: ${labelQr} · Barcode Valid: ${labelBarcodeCheck.format}`} tone={labelBarcodeCheck.valid ? "success" : "error"} />
          <AppText variant="micro" tone="secondary">
            {strings.tr("Confidential vendor pricing & personal details are omitted from printable QR labels.", "मुद्रण योग्य QR लेबल में व्यक्तिगत या वित्तीय जानकारी नहीं डाली जाती।")}
          </AppText>
        </SurfaceGroup>
      ) : null}
    </InventoryShell>
  );
}
