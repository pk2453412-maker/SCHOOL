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
  const [issueDept, setIssueDept] = useState("Academic Department");
  const [issueReason, setIssueReason] = useState("");
  const [issueQty, setIssueQty] = useState("2");
  const [quoteTitle, setQuoteTitle] = useState("");
  const [quoteSummary, setQuoteSummary] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const items = ws.data?.items ?? [];
  const activeWhId = selectedWarehouseId ?? ws.data?.activeWarehouseId ?? ws.data?.warehouses[0]?.id ?? "";
  const activeItem = items.find((i) => i.id === itemId) ?? items[0];

  async function submitIssueRequest() {
    if (!activeItem || !activeWhId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.inventoryIssueRequests, {
        warehouseId: activeWhId,
        departmentName: issueDept.trim() || "Academic Department",
        reason: issueReason.trim() || "Department store issue request",
        idempotencyKey: createIdempotencyKey("issreq"),
        lines: [{ itemId: activeItem.id, quantity: issueQty.trim() || "1" }],
      });
      setIssueReason("");
      setFeedback(strings.tr("Department issue request submitted.", "विभाग निर्गमन अनुरोध भेजा गया।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function decideIssue(
    req: NonNullable<typeof ws.data>["issueRequests"][number],
    decision: "APPROVE" | "REJECT",
  ) {
    setBusy(true);
    setError("");
    try {
      await mobileApi.patch(MOBILE_ENDPOINTS.inventoryIssueDecision(req.id), {
        decision,
        reason: decision === "APPROVE" ? "Approved after stock availability review." : "Rejected after review.",
        ...(decision === "APPROVE"
          ? {
              lines: (req.lines ?? []).map((line) => ({
                lineId: line.id,
                approvedQuantity: line.requestedQuantity,
              })),
            }
          : {}),
      });
      setFeedback(strings.tr(`Issue request ${decision.toLowerCase()}d.`, "अनुरोध स्थिति सहेजी गई।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function fulfillIssueLine(
    requestId: string,
    line: NonNullable<NonNullable<typeof ws.data>["issueRequests"][number]["lines"]>[number],
  ) {
    const remaining = Number(line.approvedQuantity ?? 0) - Number(line.issuedQuantity);
    if (!(remaining > 0)) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.inventoryIssueLine(requestId, line.id), {
        quantity: String(remaining),
        idempotencyKey: createIdempotencyKey("issfulfill"),
      });
      setFeedback(strings.tr("Approved issue quantity recorded in ledger.", "जारी मात्रा लेज़र में दर्ज की गई।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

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
        {caps.canViewProcurement ? (
          <>
            <AppButton label={strings.actions.requisitions} compact variant={mode === "requisitions" ? "primary" : "secondary"} onPress={() => router.push("/(roles)/inventory-requisitions")} />
            <AppButton label={strings.actions.quotations} compact variant={mode === "quotations" ? "primary" : "secondary"} onPress={() => router.push("/(roles)/inventory-quotations")} />
          </>
        ) : null}
        {caps.canUpdate ? (
          <AppButton label={strings.actions.damage} compact variant={mode === "damage" ? "primary" : "secondary"} onPress={() => router.push("/(roles)/inventory-damage")} />
        ) : null}
      </View>

      {mode === "requests" ? (
        <>
          {caps.canIssue && items.length > 0 ? (
            <SurfaceGroup style={{ gap: spacing.sm }}>
              <AppText variant="rowTitle">{strings.tr("New Department Issue Request", "नया विभाग निर्गमन अनुरोध")}</AppText>
              <TextInputField label={strings.tr("Department", "विभाग")} value={issueDept} onChangeText={setIssueDept} />
              <SelectInput
                label={strings.tr("Item", "सामान")}
                value={activeItem?.id ?? ""}
                options={items.map((i) => ({ value: i.id, label: `${i.name} (${i.sku}) · Avail ${i.available}` }))}
                onSelect={setItemId}
              />
              <TextInputField label={strings.tr("Quantity", "मात्रा")} value={issueQty} onChangeText={setIssueQty} keyboardType="numeric" />
              <TextInputField label={strings.tr("Reason", "उद्देश्य")} value={issueReason} onChangeText={setIssueReason} placeholder="Lab / classroom requirement" />
              <AppButton label={strings.tr("Request Issue", "निर्गमन अनुरोध भेजें")} loading={busy} onPress={() => void submitIssueRequest()} />
            </SurfaceGroup>
          ) : null}

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.actions.requests}</AppText>
            {(ws.data?.issueRequests ?? []).length === 0 ? (
              <EmptyState title={strings.tr("No pending department issue requests.", "कोई लंबित विभाग अनुरोध नहीं।")} />
            ) : (
              (ws.data?.issueRequests ?? []).map((r) => (
                <SurfaceGroup key={r.id} style={{ gap: 6 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <AppText variant="buttonLabel" style={{ flex: 1 }}>{r.departmentName}</AppText>
                    <StockStatusBadge status={r.status} compact />
                  </View>
                  <AppText variant="micro" tone="secondary">{r.reason}</AppText>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {r.status === "REQUESTED" && caps.canApproveIssues && (r.lines?.length ?? 0) > 0 ? (
                      <>
                        <AppButton
                          compact
                          label={strings.tr("Approve & Reserve", "स्वीकृत व आरक्षित करें")}
                          loading={busy}
                          onPress={() => void decideIssue(r, "APPROVE")}
                        />
                        <AppButton
                          compact
                          variant="secondary"
                          label={strings.tr("Reject", "अस्वीकार")}
                          loading={busy}
                          onPress={() => void decideIssue(r, "REJECT")}
                        />
                      </>
                    ) : null}
                    {(r.status === "APPROVED" || r.status === "PARTIALLY_ISSUED") &&
                    caps.canIssue &&
                    (r.lines ?? []).some((line) => line.approvedQuantity && Number(line.issuedQuantity) < Number(line.approvedQuantity))
                      ? (r.lines ?? [])
                          .filter((line) => line.approvedQuantity && Number(line.issuedQuantity) < Number(line.approvedQuantity))
                          .map((line) => (
                            <AppButton
                              key={line.id}
                              compact
                              label={strings.tr("Issue Remaining", "शेष जारी करें")}
                              loading={busy}
                              onPress={() => void fulfillIssueLine(r.id, line)}
                            />
                          ))
                      : null}
                  </View>
                </SurfaceGroup>
              ))
            )}
          </SurfaceGroup>
        </>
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
          {caps.canManageProcurement ? (
            <>
              <TextInputField label={strings.tr("Comparison Title", "तुलना शीर्षक")} value={quoteTitle} onChangeText={setQuoteTitle} placeholder="Science Lab Supplies Q3 Quotes" />
              <TextInputField label={strings.tr("Supplier Quote Notes", "कोटेशन विवरण")} value={quoteSummary} onChangeText={setQuoteSummary} placeholder="Vendor A ₹12000 vs Vendor B ₹12450" />
              <AppButton
                label={strings.tr("Log Quotation Comparison", "कोटेशन तुलना सहेजें")}
                loading={mut.isPending}
                onPress={() =>
                  void mut
                    .mutateAsync({
                      operation: "CREATE_RECORD",
                      record: {
                        kind: "QUOTATION_COMPARISON",
                        title: quoteTitle.trim() || "Supplier Quotation Review",
                        description: quoteSummary.trim() || "Recorded supplier price comparison",
                        priority: "NORMAL",
                        data: {},
                      },
                    })
                    .then(() => {
                      setQuoteTitle("");
                      setQuoteSummary("");
                      setFeedback(strings.tr("Quotation comparison recorded.", "कोटेशन तुलना सहेजी गई।"));
                    })
                    .catch((e) => setError(toConciseErrorMessage(e)))
                }
              />
            </>
          ) : null}
          {(ws.data?.records ?? [])
            .filter((rec) => rec.kind === "QUOTATION_COMPARISON")
            .map((rec) => (
              <View key={rec.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 }}>
                <AppText variant="meta" style={{ flex: 1 }}>{rec.title}</AppText>
                <StockStatusBadge status={rec.status} compact />
              </View>
            ))}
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
