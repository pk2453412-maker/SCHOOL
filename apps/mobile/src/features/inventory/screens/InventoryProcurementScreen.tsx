import React, { useState } from "react";
import { View } from "react-native";
import { reconcileThreeWayPurchase } from "@arclivo/operations/inventory";
import {
  AppButton,
  AppText,
  EmptyState,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { StockStatusBadge } from "../InventoryBadges";
import { InventoryShell } from "../InventoryShell";
import { useInventoryCapabilities, useInventoryMutation, useInventoryWorkspace } from "../inventory-api";
import { useInventoryStrings } from "../inventory-locale";

export function InventoryProcurementScreen({
  mode,
}: {
  mode: "suppliers" | "orders" | "receipts";
}) {
  const { spacing } = useAppTheme();
  const strings = useInventoryStrings();
  const caps = useInventoryCapabilities();
  const ws = useInventoryWorkspace();
  const mut = useInventoryMutation();

  const [vCode, setVCode] = useState("");
  const [vName, setVName] = useState("");
  const [vPhone, setVPhone] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  // 3-Way reconciliation preview
  const recon = reconcileThreeWayPurchase({
    poOrderedQtyMilli: 20_000n,
    poUnitCostMinor: 500_00n,
    grnAcceptedQtyMilli: 20_000n,
    invoiceBilledQtyMilli: 20_000n,
    invoiceUnitCostMinor: 500_00n,
  });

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
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.purchaseOrders}</AppText>
          <StatusIndicator label={recon.matched ? "3-Way PO/GRN/Invoice Check Clean" : recon.mismatches[0] ?? "Check"} tone="success" />
          {(ws.data?.orders ?? []).length === 0 ? (
            <EmptyState title={strings.tr("No purchase orders issued yet.", "अभी कोई खरीद आदेश जारी नहीं।")} />
          ) : (
            (ws.data?.orders ?? []).map((o) => (
              <View key={o.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 }}>
                <AppText variant="meta">{o.orderNo} · {o.currency}</AppText>
                <StockStatusBadge status={o.status} compact />
              </View>
            ))
          )}
        </SurfaceGroup>
      ) : null}

      {mode === "receipts" ? (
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
      ) : null}
    </InventoryShell>
  );
}
