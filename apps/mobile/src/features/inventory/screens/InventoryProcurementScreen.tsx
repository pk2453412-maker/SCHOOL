import React, { useState } from "react";
import { View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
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
import { StockStatusBadge } from "../InventoryBadges";
import { InventoryShell } from "../InventoryShell";
import { useInventoryCapabilities, useInventoryMutation, useInventoryWorkspace } from "../inventory-api";
import { useInventoryStrings } from "../inventory-locale";

export function InventoryProcurementScreen({
  mode,
}: {
  mode: "suppliers" | "orders" | "receipts";
}) {
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const strings = useInventoryStrings();
  const caps = useInventoryCapabilities();
  const ws = useInventoryWorkspace();
  const mut = useInventoryMutation();

  const [vCode, setVCode] = useState("");
  const [vName, setVName] = useState("");
  const [vPhone, setVPhone] = useState("");

  // Goods Receipt inputs
  const [orderId, setOrderId] = useState("");
  const [acceptedQty, setAcceptedQty] = useState("");
  const [damagedQty, setDamagedQty] = useState("0");
  const [batchNumber, setBatchNumber] = useState("");

  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const receivableOrders = (ws.data?.orders ?? []).filter((o) =>
    ["ISSUED", "PARTIALLY_RECEIVED"].includes(o.status),
  );
  const selectedOrder = receivableOrders.find((o) => o.id === orderId) ?? receivableOrders[0];
  const selectedOrderLine = selectedOrder?.lines?.[0];
  const activeWhId = ws.data?.activeWarehouseId ?? ws.data?.warehouses[0]?.id ?? "";

  async function decideRequisition(requisitionId: string, decision: "APPROVE" | "REJECT") {
    setBusy(true);
    setError("");
    try {
      await mobileApi.patch(MOBILE_ENDPOINTS.procurementRequisitionDecision(requisitionId), {
        decision,
        reason: decision === "APPROVE" ? "Approved after procurement review." : "Rejected after review.",
      });
      setFeedback(strings.tr(`Requisition ${decision.toLowerCase()}d.`, "खरीद अनुरोध स्थिति अपडेट की गई।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function submitGoodsReceipt() {
    if (!selectedOrder || !selectedOrderLine || !activeWhId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.procurementReceipts, {
        orderId: selectedOrder.id,
        warehouseId: activeWhId,
        idempotencyKey: createIdempotencyKey("grn"),
        lines: [
          {
            purchaseOrderLineId: selectedOrderLine.id,
            acceptedQuantity: acceptedQty.trim() || "0",
            damagedQuantity: damagedQty.trim() || "0",
            ...(batchNumber.trim() ? { batchNumber: batchNumber.trim() } : {}),
          },
        ],
      });
      setAcceptedQty("");
      setDamagedQty("0");
      setBatchNumber("");
      setFeedback(strings.tr("Goods receipt posted; accepted quantity added to store ledger.", "माल प्राप्ति दर्ज और स्वीकृत स्टॉक जोड़ा गया।"));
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
        mode === "orders"
          ? strings.actions.purchaseOrders
          : mode === "receipts"
            ? strings.actions.goodsReceipts
            : strings.actions.suppliers
      }
      showBack
      data={ws.data}
    >
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {feedback ? <AppText variant="micro" color="success">{feedback}</AppText> : null}

      {mode === "suppliers" ? (
        <>
          {caps.canManageProcurement ? (
            <SurfaceGroup style={{ gap: spacing.sm }}>
              <AppText variant="rowTitle">{strings.tr("Register Supplier", "नया आपूर्तिकर्ता जोड़ें")}</AppText>
              <TextInputField label={strings.tr("Supplier Code", "कोड")} value={vCode} onChangeText={setVCode} placeholder="SUP-105" />
              <TextInputField label={strings.tr("Company / Supplier Name", "नाम")} value={vName} onChangeText={setVName} placeholder="Vidya Stationery Pvt Ltd" />
              <TextInputField label={strings.tr("Official Phone", "फ़ोन")} value={vPhone} onChangeText={setVPhone} placeholder="+919876543210" />
              <AppButton
                label={strings.tr("Save Supplier", "आपूर्तिकर्ता सहेजें")}
                loading={mut.isPending}
                onPress={() =>
                  void mut.mutateAsync({
                    operation: "CREATE_VENDOR",
                    vendor: { vendorCode: vCode, name: vName, phone: vPhone || null, paymentTermsDays: 30 },
                  })
                    .then(() => { setVCode(""); setVName(""); setVPhone(""); setFeedback(strings.tr("Supplier registered.", "आपूर्तिकर्ता सहेजा गया।")); })
                    .catch((e) => setError(toConciseErrorMessage(e)))
                }
              />
            </SurfaceGroup>
          ) : null}
          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.tr(`Active Suppliers (${ws.data?.vendors.length ?? 0})`, "सक्रिय आपूर्तिकर्ता")}</AppText>
            {(ws.data?.vendors ?? []).map((v) => (
              <AppText key={v.id} variant="meta">• {v.name} ({v.vendorCode}) · {v.paymentTermsDays}d terms</AppText>
            ))}
          </SurfaceGroup>
        </>
      ) : null}

      {mode === "orders" ? (
        <>
          {caps.canApproveProcurement && (ws.data?.requisitions ?? []).some((r) => r.status === "SUBMITTED") ? (
            <SurfaceGroup style={{ gap: spacing.sm }}>
              <AppText variant="rowTitle">{strings.tr("Submitted Requisitions Awaiting Decision", "लंबित खरीद अनुरोध")}</AppText>
              {(ws.data?.requisitions ?? [])
                .filter((r) => r.status === "SUBMITTED")
                .map((req) => (
                  <SurfaceGroup key={req.id} style={{ gap: 6 }}>
                    <AppText variant="buttonLabel">{req.requisitionNo} · {req.departmentName}</AppText>
                    <AppText variant="micro" tone="secondary">{req.reason}</AppText>
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      <AppButton compact label={strings.tr("Approve", "स्वीकृत")} loading={busy} onPress={() => void decideRequisition(req.id, "APPROVE")} />
                      <AppButton compact variant="secondary" label={strings.tr("Reject", "अस्वीकार")} loading={busy} onPress={() => void decideRequisition(req.id, "REJECT")} />
                    </View>
                  </SurfaceGroup>
                ))}
            </SurfaceGroup>
          ) : null}

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.actions.purchaseOrders}</AppText>
            {(ws.data?.orders ?? []).length === 0 ? (
              <EmptyState title={strings.tr("No purchase orders issued yet.", "अभी कोई खरीद आदेश जारी नहीं।")} />
            ) : (
              (ws.data?.orders ?? []).map((o) => {
                const vendorName = (ws.data?.vendors ?? []).find((v) => v.id === o.vendorId)?.name ?? o.vendorId;
                return (
                  <SurfaceGroup key={o.id} style={{ gap: 4 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                      <AppText variant="buttonLabel" style={{ flex: 1 }}>{o.orderNo} · {vendorName}</AppText>
                      <StockStatusBadge status={o.status} compact />
                    </View>
                    <AppText variant="micro" tone="secondary">
                      {o.currency} {(Number(o.totalMinor) / 100).toFixed(2)}
                      {(o.lines ?? []).length ? ` · ${o.lines!.map((l) => `${l.receivedQuantity}/${l.quantity}`).join(", ")} received` : ""}
                    </AppText>
                  </SurfaceGroup>
                );
              })
            )}
          </SurfaceGroup>
        </>
      ) : null}

      {mode === "receipts" ? (
        <>
          {caps.canReceiveProcurement && receivableOrders.length > 0 && selectedOrderLine ? (
            <SurfaceGroup style={{ gap: spacing.sm }}>
              <AppText variant="rowTitle">{strings.tr("Receive Delivered Goods (GRN)", "प्राप्त माल दर्ज करें (GRN)")}</AppText>
              <SelectInput
                label={strings.tr("Open Purchase Order", "खरीद आदेश")}
                value={selectedOrder?.id ?? ""}
                options={receivableOrders.map((o) => ({ value: o.id, label: `${o.orderNo} (${o.status})` }))}
                onSelect={setOrderId}
              />
              <AppText variant="micro" tone="secondary">
                {strings.tr("Outstanding Qty", "शेष मात्रा")}: {Math.max(0, Number(selectedOrderLine.quantity) - Number(selectedOrderLine.receivedQuantity))}
              </AppText>
              <TextInputField label={strings.tr("Accepted Quantity", "स्वीकृत मात्रा")} value={acceptedQty} onChangeText={setAcceptedQty} keyboardType="numeric" placeholder="10" />
              <TextInputField label={strings.tr("Damaged / Rejected Qty", "क्षतिग्रस्त मात्रा")} value={damagedQty} onChangeText={setDamagedQty} keyboardType="numeric" />
              <TextInputField label={strings.tr("Batch Number (if batch-tracked)", "बैच संख्या")} value={batchNumber} onChangeText={setBatchNumber} />
              <AppButton label={strings.tr("Record Goods Receipt", "माल प्राप्ति सहेजें")} loading={busy} onPress={() => void submitGoodsReceipt()} />
            </SurfaceGroup>
          ) : null}
          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.actions.goodsReceipts}</AppText>
            {(ws.data?.receipts ?? []).length === 0 ? (
              <EmptyState title={strings.tr("No goods receipt notes recorded yet.", "कोई माल प्राप्ति नोट दर्ज नहीं।")} />
            ) : (
              (ws.data?.receipts ?? []).map((grn) => (
                <AppText key={grn.id} variant="meta">• {grn.receiptNo} · {grn.receivedAt.slice(0, 10)}</AppText>
              ))
            )}
          </SurfaceGroup>
        </>
      ) : null}
    </InventoryShell>
  );
}
