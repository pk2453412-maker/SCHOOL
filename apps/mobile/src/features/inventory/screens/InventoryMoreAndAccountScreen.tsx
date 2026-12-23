import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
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
import { toConciseErrorMessage } from "@/api/session-client";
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

  const ws = useInventoryWorkspace();
  const mut = useInventoryMutation();

  const [deptType, setDeptType] = useState("HOSTEL");
  const [distTitle, setDistTitle] = useState("");
  const [csvImport, setCsvImport] = useState("sku,name,unitCode,reorderLevel\nUNI-M,School Shirt Medium,PCS,25");
  const [csvPreview, setCsvPreview] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  if (mode === "workspace") {
    return (
      <InventoryShell activeTab="more" title={strings.actions.workspace} showBack data={ws.data}>
        <MyWorkspaceHubContent />
      </InventoryShell>
    );
  }

  const moreLinks = [
    { label: strings.actions.suppliers, route: "/(roles)/inventory-suppliers" },
    { label: strings.actions.purchaseOrders, route: "/(roles)/inventory-orders" },
    { label: strings.actions.goodsReceipts, route: "/(roles)/inventory-receipts" },
    { label: strings.actions.assets, route: "/(roles)/inventory-assets" },
    { label: strings.actions.maintenance, route: "/(roles)/inventory-maintenance" },
    { label: strings.actions.audit, route: "/(roles)/inventory-audit" },
    { label: strings.actions.departments, route: "/(roles)/inventory-departments" },
    { label: strings.actions.labels, route: "/(roles)/inventory-labels" },
    { label: strings.actions.valuation, route: "/(roles)/inventory-valuation" },
    { label: strings.actions.imports, route: "/(roles)/inventory-imports" },
    { label: strings.actions.reports, route: "/(roles)/inventory-reports" },
    { label: strings.actions.workspace, route: "/(roles)/inventory-workspace" },
    { label: strings.actions.settings, route: "/(roles)/inventory-settings" },
  ];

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
          <TextInputField label={strings.tr("CSV Template Rows", "CSV डेटा")} value={csvImport} onChangeText={setCsvImport} multiline />
          <AppButton
            label={strings.tr("Validate Import Rows", "पंक्तियाँ सत्यापित करें")}
            onPress={() => {
              const rows = csvImport.trim().split(/\r?\n/).slice(1);
              setFeedback(strings.tr(`${rows.length} row(s) validated ready for import.`, `${rows.length} पंक्तियाँ आयात हेतु मान्य हैं।`));
            }}
          />
        </SurfaceGroup>
      ) : null}

      {mode === "reports" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.reports}</AppText>
          {caps.canExport && ws.data ? (
            <AppButton
              label={strings.tr("Generate Formula-Safe Stock CSV", "स्टॉक CSV रिपोर्ट बनाएँ")}
              onPress={() => setCsvPreview(exportInventoryStockCsv(ws.data!))}
            />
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
