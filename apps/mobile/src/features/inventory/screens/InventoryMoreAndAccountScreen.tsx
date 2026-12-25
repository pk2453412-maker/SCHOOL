import React, { useState } from "react";
import { Pressable, Share, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { buildInventoryCsvExport } from "@arclivo/operations/inventory";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  AppButton,
  AppText,
  ChartContainer,
  EmptyState,
  MetricTile,
  SelectInput,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { MyWorkspaceHubContent } from "@/components/workspace/RoleWorkspaceShell";
import { usePreferencesStore } from "@/stores/preferences.store";
import { InventoryShell } from "../InventoryShell";
import { exportInventoryStockCsv, useInventoryCapabilities, useInventoryMutation, useInventoryWorkspace } from "../inventory-api";
import { useInventoryStrings } from "../inventory-locale";

export function InventoryMoreAndAccountScreen({
  mode,
}: {
  mode:
    | "more"
    | "departments"
    | "valuation"
    | "imports"
    | "reports"
    | "notifications"
    | "workspace"
    | "settings";
}) {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const strings = useInventoryStrings();
  const caps = useInventoryCapabilities();
  const themeMode = usePreferencesStore((s) => s.themeMode);
  const setThemeMode = usePreferencesStore((s) => s.setThemeMode);

  const qc = useQueryClient();
  const ws = useInventoryWorkspace();
  const mut = useInventoryMutation();

  const [deptType, setDeptType] = useState("HOSTEL");
  const [distTitle, setDistTitle] = useState("");
  const [csvImport, setCsvImport] = useState("sku,name,unitCode,reorderLevel\nUNI-M,School Shirt Medium,PCS,25");
  const [reportCat, setReportCat] = useState<"STOCK" | "LOW_STOCK" | "MOVEMENTS" | "TRANSFERS" | "ASSETS">("STOCK");
  const [csvPreview, setCsvPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  async function importCsvItems() {
    const lines = csvImport.trim().split(/\r?\n/).slice(1).filter((l) => l.trim().length > 0);
    if (lines.length === 0) {
      setError(strings.tr("Provide at least one CSV item row below the header.", "कम से कम एक पंक्ति दर्ज करें।"));
      return;
    }
    setBusy(true);
    setError("");
    setFeedback("");
    let created = 0;
    try {
      for (const rawLine of lines) {
        const [skuCol = "", nameCol = "", unitCol = "PCS", reorderCol = "0"] = rawLine.split(",").map((c) => c.trim());
        if (skuCol.length < 2 || nameCol.length < 2) {
          throw new Error(`Invalid CSV row: "${rawLine}". Need sku,name,unitCode,reorderLevel.`);
        }
        await mobileApi.post(MOBILE_ENDPOINTS.inventoryItems, {
          sku: skuCol,
          name: nameCol,
          unitCode: unitCol.toUpperCase() || "PCS",
          trackingType: "CONSUMABLE",
          reorderLevel: /^(0|[1-9]\d{0,11})(\.\d{1,3})?$/.test(reorderCol) ? reorderCol : "0",
          batchTracked: false,
        });
        created += 1;
      }
      setFeedback(strings.tr(`${created} item(s) imported into catalog.`, `${created} सामान सूची में आयात किए गए।`));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(`${created} imported before error: ${toConciseErrorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  }

  function buildSelectedReportCsv(): string {
    if (!ws.data) return "";
    if (reportCat === "LOW_STOCK") {
      return buildInventoryCsvExport({
        headers: ["SKU", "Item Name", "Available", "Reorder Level", "Status"],
        rows: ws.data.lowStockAlerts.map((a) => [a.sku, a.itemName, a.available, a.reorderLevel, a.status]),
      });
    }
    if (reportCat === "MOVEMENTS") {
      return buildInventoryCsvExport({
        headers: ["Occurred At", "Item ID", "Movement Type", "Quantity", "Unit", "Reason"],
        rows: ws.data.movements.map((m) => [m.occurredAt, m.itemId, m.movementType, m.quantity, m.unitCode, m.reason ?? ""]),
      });
    }
    if (reportCat === "TRANSFERS") {
      return buildInventoryCsvExport({
        headers: ["Transfer ID", "Item ID", "Quantity", "Status", "Reason"],
        rows: ws.data.transfers.map((t) => [t.id, t.itemId, t.quantity, t.status, t.reason]),
      });
    }
    if (reportCat === "ASSETS") {
      return buildInventoryCsvExport({
        headers: ["Asset Code", "Name", "Status", "Condition", "Location"],
        rows: ws.data.assets.map((a) => [a.assetCode, a.name, a.status, a.condition, a.location ?? ""]),
      });
    }
    return exportInventoryStockCsv(ws.data);
  }

  if (mode === "workspace") {
    return (
      <InventoryShell activeTab="more" title={strings.actions.workspace} showBack data={ws.data}>
        <MyWorkspaceHubContent />
      </InventoryShell>
    );
  }

  const moreLinks = [
    { label: strings.actions.suppliers, route: "/(roles)/inventory-suppliers", visible: caps.canViewProcurement },
    { label: strings.actions.purchaseOrders, route: "/(roles)/inventory-orders", visible: caps.canViewProcurement },
    { label: strings.actions.goodsReceipts, route: "/(roles)/inventory-receipts", visible: caps.canReceiveProcurement },
    { label: strings.actions.assets, route: "/(roles)/inventory-assets", visible: caps.canViewAssets },
    { label: strings.actions.maintenance, route: "/(roles)/inventory-maintenance", visible: caps.canViewAssets },
    { label: strings.actions.audit, route: "/(roles)/inventory-audit", visible: caps.canStocktake },
    { label: strings.actions.departments, route: "/(roles)/inventory-departments", visible: caps.canIssue },
    { label: strings.actions.labels, route: "/(roles)/inventory-labels", visible: caps.canView },
    { label: strings.actions.valuation, route: "/(roles)/inventory-valuation", visible: caps.canView },
    { label: strings.actions.imports, route: "/(roles)/inventory-imports", visible: caps.canCreate },
    { label: strings.actions.reports, route: "/(roles)/inventory-reports", visible: caps.canExport },
    { label: strings.actions.notifications, route: "/(roles)/inventory-notifications", visible: caps.canView },
    { label: strings.actions.workspace, route: "/(roles)/inventory-workspace", visible: true },
    { label: strings.actions.settings, route: "/(roles)/inventory-settings", visible: true },
  ].filter((l) => l.visible);

  return (
    <InventoryShell
      activeTab="more"
      title={
        mode === "more"
          ? strings.tabs.more
          : mode === "departments"
            ? strings.actions.departments
            : mode === "valuation"
              ? strings.actions.valuation
              : mode === "imports"
                ? strings.actions.imports
                : mode === "reports"
                  ? strings.actions.reports
                  : mode === "notifications"
                    ? strings.actions.notifications
                    : strings.actions.settings
      }
      showBack={mode !== "more"}
      data={ws.data}
    >
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {feedback ? <AppText variant="micro" color="success">{feedback}</AppText> : null}

      {mode === "more" ? (
        <View style={{ gap: 8 }}>
          {moreLinks.map((lnk) => (
            <Pressable
              key={lnk.route}
              onPress={() => router.push(lnk.route as never)}
              style={{
                minHeight: 48,
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surfaceElevated,
                justifyContent: "center",
              }}
            >
              <AppText variant="buttonLabel">{lnk.label}</AppText>
            </Pressable>
          ))}
        </View>
      ) : null}

      {mode === "departments" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.departments}</AppText>
          <SelectInput
            label={strings.tr("Synchronized Wing / Module", "संबद्ध विभाग")}
            value={deptType}
            options={[
              { value: "CLASSROOM", label: "Classroom & Furniture" },
              { value: "IT_LAB", label: "Computer & IT Assets" },
              { value: "SCIENCE_LAB", label: "Laboratory Equipment" },
              { value: "SPORTS", label: "Sports Equipment" },
              { value: "UNIFORM_BOOK", label: "Uniforms & Book Sets" },
              { value: "HOSTEL", label: "Hostel Inventory (Phase 12)" },
              { value: "TRANSPORT", label: "Transport Spare Parts (Phase 10)" },
              { value: "EXAMINATION", label: "Exam Stationery & Booklets (Phase 13)" },
            ]}
            onSelect={setDeptType}
          />
          <TextInputField
            label={strings.tr("Allocation / Kit Reference", "आवंटन विवरण")}
            value={distTitle}
            onChangeText={setDistTitle}
            placeholder="Hostel Block B Bedsheets / Exam Answer Booklets"
          />
          <AppButton
            label={strings.tr("Log Department Stock Allocation", "विभाग आवंटन दर्ज करें")}
            loading={mut.isPending}
            onPress={() =>
              void mut.mutateAsync({
                operation: "CREATE_RECORD",
                record: {
                  kind: deptType === "UNIFORM_BOOK" ? "UNIFORM_BOOK_DISTRIBUTION" : "CLASSROOM_INVENTORY",
                  title: distTitle.trim() || `${deptType} Allocation`,
                  description: `Synchronized dispatch for ${deptType} without duplicate stock balances`,
                  priority: "NORMAL",
                  data: { targetModule: deptType },
                },
              })
                .then(() => { setDistTitle(""); setFeedback(strings.tr("Synchronized allocation saved.", "आवंटन सहेजा गया।")); })
                .catch((e) => setError(toConciseErrorMessage(e)))
            }
          />
        </SurfaceGroup>
      ) : null}

      {mode === "valuation" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.valuation}</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <MetricTile label={strings.tr("Assets Cost Valuation", "संपत्ति लागत")} value={String(Number(ws.data?.overview.assetValuationMinor ?? "0") / 100)} />
          </View>
          {(ws.data?.warehouses ?? []).length > 0 ? (
            <ChartContainer
              title={strings.tr("Stock lines by store", "भंडार के अनुसार स्टॉक पंक्तियाँ")}
              data={(ws.data?.warehouses ?? []).map((w) => ({
                label: w.name,
                value: ws.data?.balances.filter((b) => b.warehouseId === w.id).length ?? 0,
              }))}
            />
          ) : null}
        </SurfaceGroup>
      ) : null}

      {mode === "imports" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.imports}</AppText>
          <TextInputField label={strings.tr("CSV Rows (sku,name,unitCode,reorderLevel)", "CSV डेटा")} value={csvImport} onChangeText={setCsvImport} multiline />
          <AppButton
            label={strings.tr("Import Items to Catalog", "सामान सूची में आयात करें")}
            loading={busy}
            disabled={!caps.canCreate || busy}
            onPress={() => void importCsvItems()}
          />
        </SurfaceGroup>
      ) : null}

      {mode === "reports" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.reports}</AppText>
          <SelectInput
            label={strings.tr("Report Type", "रिपोर्ट प्रकार")}
            value={reportCat}
            options={[
              { value: "STOCK", label: strings.tr("Available Stock Catalog", "स्टॉक सूची") },
              { value: "LOW_STOCK", label: strings.actions.lowStock },
              { value: "MOVEMENTS", label: strings.tr("Stock Ledger Movements", "स्टॉक लेज़र") },
              { value: "TRANSFERS", label: strings.actions.transfers },
              ...(caps.canViewAssets ? [{ value: "ASSETS", label: strings.actions.assets }] : []),
            ]}
            onSelect={(v) => setReportCat(v as typeof reportCat)}
          />
          {caps.canExport && ws.data ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <AppButton
                label={strings.tr("Generate Formula-Safe CSV", "CSV रिपोर्ट बनाएँ")}
                onPress={() => setCsvPreview(buildSelectedReportCsv())}
              />
              <AppButton
                variant="secondary"
                label={strings.tr("Share / Export CSV", "साझा / निर्यात करें")}
                onPress={() => {
                  const csv = csvPreview || buildSelectedReportCsv();
                  setCsvPreview(csv);
                  void Share.share({ message: csv, title: `inventory-${reportCat.toLowerCase()}.csv` });
                }}
              />
            </View>
          ) : null}
          {csvPreview ? <AppText variant="micro" tone="secondary">{csvPreview}</AppText> : null}
        </SurfaceGroup>
      ) : null}

      {mode === "notifications" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.notifications}</AppText>
          {(ws.data?.alerts ?? []).length === 0 ? (
            <EmptyState title={strings.dashboard.noAlerts} />
          ) : (
            (ws.data?.alerts ?? []).map((a) => (
              <AppText key={a.id} variant="meta">• {a.title} — {a.detail}</AppText>
            ))
          )}
        </SurfaceGroup>
      ) : null}

      {mode === "settings" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.settings}</AppText>
          <SelectInput
            label={strings.tr("Theme", "थीम")}
            value={themeMode}
            options={[
              { value: "system", label: strings.tr("System", "सिस्टम") },
              { value: "light", label: strings.tr("Premium White", "उजली थीम") },
              { value: "dark", label: strings.tr("Dark Slate", "गहरी थीम") },
            ]}
            onSelect={(v) => void setThemeMode(v as "system" | "light" | "dark")}
          />
          <SelectInput
            label={strings.tr("Language", "भाषा")}
            value={strings.language}
            options={[
              { value: "en", label: "English" },
              { value: "hi", label: "हिन्दी (Hindi)" },
            ]}
            onSelect={(v) => void strings.setLanguage(v as "en" | "hi")}
          />
        </SurfaceGroup>
      ) : null}
    </InventoryShell>
  );
}
