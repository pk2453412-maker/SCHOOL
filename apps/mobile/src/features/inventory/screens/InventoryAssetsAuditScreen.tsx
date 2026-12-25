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

  // Assignment fields
  const [assignAssetId, setAssignAssetId] = useState("");
  const [assignLocation, setAssignLocation] = useState("Science Block");
  const [assignEmployeeId, setAssignEmployeeId] = useState("");

  // Maintenance work order fields
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [workTitle, setWorkTitle] = useState("");
  const [workDesc, setWorkDesc] = useState("");
  const [completionNotesByWo, setCompletionNotesByWo] = useState<Record<string, string>>({});

  // Physical stocktake fields
  const [auditRef, setAuditRef] = useState("AUD-2027-Q1");
  const [countsByLine, setCountsByLine] = useState<Record<string, string>>({});

  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const assets = ws.data?.assets ?? [];
  const assignableAssets = assets.filter((a) => ["AVAILABLE", "ASSIGNED"].includes(a.status));
  const activeAsset = assets.find((a) => a.id === selectedAssetId) ?? assets[0];
  const activeAssignAsset = assignableAssets.find((a) => a.id === assignAssetId) ?? assignableAssets[0];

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

  async function assignAsset() {
    if (!activeAssignAsset) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.assetAssignments, {
        assetId: activeAssignAsset.id,
        ...(assignEmployeeId.trim() ? { employeeId: assignEmployeeId.trim() } : {}),
        ...(assignLocation.trim() ? { location: assignLocation.trim() } : {}),
        assignedAt: new Date().toISOString().slice(0, 10),
        idempotencyKey: createIdempotencyKey("astasgn"),
      });
      setAssignEmployeeId("");
      setFeedback(strings.tr("Asset assignment recorded.", "संपत्ति आवंटन दर्ज किया गया।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function returnAssetAssignment(assignmentId: string) {
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.assetReturn(assignmentId), {});
      setFeedback(strings.tr("Asset return recorded.", "संपत्ति वापसी दर्ज की गई।"));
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

  async function updateWorkOrderStatus(woId: string, status: "IN_PROGRESS" | "COMPLETED") {
    setBusy(true);
    setError("");
    try {
      await mobileApi.patch(MOBILE_ENDPOINTS.assetWorkOrderUpdate(woId), {
        status,
        ...(status === "COMPLETED"
          ? { completionNotes: (completionNotesByWo[woId] ?? "").trim() || "Maintenance completed and verified." }
          : {}),
      });
      setFeedback(strings.tr(`Work order marked ${status.toLowerCase().replace(/_/g, " ")}.`, "कार्य आदेश स्थिति सहेजी गई।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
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

  async function saveCount(stocktakeId: string, lineId: string, systemQty: string) {
    const counted = (countsByLine[lineId] ?? systemQty).trim();
    setBusy(true);
    setError("");
    try {
      if (isOffline) {
        await queueInventoryDraft({
          scope: `${bootstrap?.school?.id ?? "s"}:${bootstrap?.user.id ?? "u"}`,
          operationType: "INVENTORY_COUNT_DRAFT",
          resourceId: stocktakeId,
          title: `Count line ${lineId.slice(0, 8)}`,
          payload: { stocktakeId, lineId, countedQuantity: counted },
        });
        setFeedback(strings.tr("Count saved to offline queue.", "गिनती ऑफलाइन सहेजी गई।"));
      } else {
        await mobileApi.patch(MOBILE_ENDPOINTS.inventoryStocktakeCount(stocktakeId, lineId), {
          countedQuantity: counted,
        });
        setFeedback(strings.tr("Physical count saved.", "भौतिक गिनती सहेजी गई।"));
        await qc.invalidateQueries({ queryKey: ["inventory"] });
      }
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function decideStocktake(stocktakeId: string, decision: "SUBMIT" | "APPROVE") {
    setBusy(true);
    setError("");
    try {
      await mobileApi.patch(MOBILE_ENDPOINTS.inventoryStocktakeDecision(stocktakeId), {
        decision,
        ...(decision === "APPROVE" ? { reason: "Physical counts reviewed and approved." } : {}),
      });
      setFeedback(
        strings.tr(
          decision === "SUBMIT" ? "Stocktake submitted for review." : "Stocktake approved; variances posted.",
          decision === "SUBMIT" ? "सत्यापन समीक्षा हेतु भेजा गया।" : "सत्यापन स्वीकृत और समायोजन दर्ज।",
        ),
      );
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
            <>
              <SurfaceGroup style={{ gap: spacing.sm }}>
                <AppText variant="rowTitle">{strings.actions.assets}</AppText>
                <TextInputField label={strings.tr("Asset Tag / Code", "संपत्ति कोड")} value={assetCode} onChangeText={setAssetCode} placeholder="IT-LAB-024" />
                <TextInputField label={strings.tr("Asset Name", "संपत्ति का नाम")} value={assetName} onChangeText={setAssetName} placeholder="Smart Interactive Panel" />
                <TextInputField label={strings.tr("Assigned Location", "स्थान")} value={assetLoc} onChangeText={setAssetLoc} />
                <AppButton label={strings.tr("Register Asset", "संपत्ति दर्ज करें")} loading={busy} onPress={() => void registerAsset()} />
              </SurfaceGroup>

              {assignableAssets.length > 0 ? (
                <SurfaceGroup style={{ gap: spacing.sm }}>
                  <AppText variant="rowTitle">{strings.tr("Assign Asset", "संपत्ति आवंटित करें")}</AppText>
                  <SelectInput
                    label={strings.tr("Available Asset", "उपलब्ध संपत्ति")}
                    value={activeAssignAsset?.id ?? ""}
                    options={assignableAssets.map((a) => ({ value: a.id, label: `${a.assetCode} · ${a.name}` }))}
                    onSelect={setAssignAssetId}
                  />
                  <TextInputField label={strings.tr("Location / Department", "स्थान / विभाग")} value={assignLocation} onChangeText={setAssignLocation} />
                  <TextInputField label={strings.tr("Employee ID (optional)", "कर्मचारी ID (वैकल्पिक)")} value={assignEmployeeId} onChangeText={setAssignEmployeeId} />
                  <AppButton label={strings.tr("Confirm Assignment", "आवंटन सहेजें")} loading={busy} onPress={() => void assignAsset()} />
                </SurfaceGroup>
              ) : null}
            </>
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

          {(ws.data?.assignments ?? []).length > 0 ? (
            <SurfaceGroup style={{ gap: spacing.sm }}>
              <AppText variant="rowTitle">{strings.tr("Active Asset Assignments", "सक्रिय संपत्ति आवंटन")}</AppText>
              {(ws.data?.assignments ?? []).map((asg) => {
                const ast = assets.find((a) => a.id === asg.assetId);
                return (
                  <View key={asg.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8, paddingVertical: 4 }}>
                    <AppText variant="meta" style={{ flex: 1 }}>
                      {ast ? `${ast.assetCode} · ${ast.name}` : asg.assetId} ({asg.location ?? "Assigned"})
                    </AppText>
                    {asg.status === "ACTIVE" && caps.canManageAssets ? (
                      <AppButton compact variant="secondary" label={strings.tr("Return", "वापसी")} loading={busy} onPress={() => void returnAssetAssignment(asg.id)} />
                    ) : (
                      <StockStatusBadge status={asg.status} compact />
                    )}
                  </View>
                );
              })}
            </SurfaceGroup>
          ) : null}
        </>
      ) : null}

      {mode === "maintenance" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.maintenance}</AppText>
          {caps.canManageAssets && assets.length > 0 ? (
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
            <SurfaceGroup key={wo.id} style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <AppText variant="meta" style={{ flex: 1 }}>{wo.workOrderNo} · {wo.title}</AppText>
                <StockStatusBadge status={wo.status} compact />
              </View>
              {caps.canManageAssets && !["COMPLETED", "CANCELLED"].includes(wo.status) ? (
                <View style={{ gap: 6 }}>
                  <TextInputField
                    label={strings.tr("Completion notes", "कार्य पूर्ण होने की टिप्पणी")}
                    value={completionNotesByWo[wo.id] ?? ""}
                    onChangeText={(txt) => setCompletionNotesByWo((prev) => ({ ...prev, [wo.id]: txt }))}
                    placeholder="Parts replaced & tested"
                  />
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    {wo.status !== "IN_PROGRESS" ? (
                      <AppButton compact variant="secondary" label={strings.tr("Start", "शुरू करें")} loading={busy} onPress={() => void updateWorkOrderStatus(wo.id, "IN_PROGRESS")} />
                    ) : null}
                    <AppButton compact label={strings.tr("Complete", "पूर्ण करें")} loading={busy} onPress={() => void updateWorkOrderStatus(wo.id, "COMPLETED")} />
                  </View>
                </View>
              ) : null}
            </SurfaceGroup>
          ))}
        </SurfaceGroup>
      ) : null}

      {mode === "audit" ? (
        <>
          {caps.canStocktake ? (
            <SurfaceGroup style={{ gap: spacing.sm }}>
              <AppText variant="rowTitle">{strings.actions.audit}</AppText>
              <TextInputField label={strings.tr("Stocktake Audit Reference", "सत्यापन संदर्भ")} value={auditRef} onChangeText={setAuditRef} />
              <AppButton label={strings.tr("Start Physical Verification Snapshot", "सत्यापन शुरू करें")} loading={busy} onPress={() => void startAudit()} />
            </SurfaceGroup>
          ) : null}

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.tr("Stocktakes", "भौतिक सत्यापन सत्र")}</AppText>
            {(ws.data?.stocktakes ?? []).length === 0 ? (
              <EmptyState title={strings.tr("No active stocktakes.", "कोई भौतिक सत्यापन सत्र नहीं।")} />
            ) : (
              (ws.data?.stocktakes ?? []).map((st) => {
                const lines = st.items ?? [];
                const allCounted = lines.length > 0 && lines.every((l) => l.countedQuantity !== null);
                return (
                  <SurfaceGroup key={st.id} style={{ gap: 8 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                      <AppText variant="buttonLabel">{st.reference}</AppText>
                      <StockStatusBadge status={st.status} compact />
                    </View>
                    {st.status === "IN_PROGRESS" && caps.canStocktake ? (
                      lines.map((line) => {
                        const itemName = ws.data?.items.find((i) => i.id === line.itemId)?.name ?? line.itemId;
                        return (
                          <View key={line.id} style={{ gap: 4, borderTopWidth: 1, paddingTop: 6 }}>
                            <AppText variant="meta">{itemName} · Expected {line.systemQuantity}</AppText>
                            <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6 }}>
                              <View style={{ flex: 1 }}>
                                <TextInputField
                                  label={strings.tr("Counted Qty", "गिनी गई मात्रा")}
                                  value={countsByLine[line.id] ?? line.countedQuantity ?? ""}
                                  onChangeText={(txt) => setCountsByLine((prev) => ({ ...prev, [line.id]: txt }))}
                                  keyboardType="numeric"
                                />
                              </View>
                              <AppButton compact label={strings.tr("Save Count", "सहेजें")} loading={busy} onPress={() => void saveCount(st.id, line.id, line.systemQuantity)} />
                            </View>
                          </View>
                        );
                      })
                    ) : null}
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      {st.status === "IN_PROGRESS" && caps.canStocktake ? (
                        <AppButton compact disabled={!allCounted} label={strings.tr("Submit for Review", "समीक्षा हेतु भेजें")} loading={busy} onPress={() => void decideStocktake(st.id, "SUBMIT")} />
                      ) : null}
                      {st.status === "SUBMITTED" && caps.canStocktake ? (
                        <AppButton compact label={strings.tr("Approve Counts", "स्वीकृत करें")} loading={busy} onPress={() => void decideStocktake(st.id, "APPROVE")} />
                      ) : null}
                    </View>
                  </SurfaceGroup>
                );
              })
            )}
          </SurfaceGroup>
        </>
      ) : null}
    </InventoryShell>
  );
}
