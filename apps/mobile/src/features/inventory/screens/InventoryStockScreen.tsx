import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { convertPurchaseToBaseMilli, formatQuantityMilli } from "@arclivo/operations/inventory";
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

export function InventoryStockScreen({
  mode,
}: {
  mode: "items" | "categories" | "stores" | "low-stock" | "expiry";
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const strings = useInventoryStrings();
  const caps = useInventoryCapabilities();

  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string | undefined>(undefined);
  const ws = useInventoryWorkspace(selectedWarehouseId);
  const mut = useInventoryMutation();

  const [search, setSearch] = useState("");
  const [sku, setSku] = useState("");
  const [itemName, setItemName] = useState("");
  const [unitCode, setUnitCode] = useState("PCS");
  const [reorderLevel, setReorderLevel] = useState("10");
  const [convQty, setConvQty] = useState("5");
  const [convFactor, setConvFactor] = useState("10");

  // Category & Store / Rack states
  const [catCode, setCatCode] = useState("");
  const [catName, setCatName] = useState("");
  const [storeCode, setStoreCode] = useState("");
  const [storeName, setStoreName] = useState("");
  const [locCode, setLocCode] = useState("");
  const [locName, setLocName] = useState("");
  const [locLevel, setLocLevel] = useState<"SECTION" | "RACK" | "SHELF" | "BIN">("RACK");

  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (ws.data?.items ?? []).filter(
      (i) => !q || i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q),
    );
  }, [search, ws.data?.items]);

  const convertedPreview = useMemo(() => {
    try {
      const m = convertPurchaseToBaseMilli({
        quantity: convQty || "1",
        conversionFactorMilli: BigInt(Math.max(1, Math.round(Number(convFactor || 1) * 1000))),
      });
      return `${formatQuantityMilli(m)} Base Units`;
    } catch {
      return "Invalid conversion";
    }
  }, [convFactor, convQty]);

  async function createItem() {
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.inventoryItems, {
        sku: sku.trim(),
        name: itemName.trim(),
        unitCode: unitCode.trim().toUpperCase(),
        trackingType: "CONSUMABLE",
        reorderLevel: reorderLevel.trim() || "0",
        batchTracked: false,
      });
      setSku("");
      setItemName("");
      setFeedback(strings.tr("Inventory item created.", "सामान सफलतापूर्वक जोड़ा गया।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function createStore() {
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.inventoryWarehouses, {
        code: storeCode.trim(),
        name: storeName.trim(),
      });
      setStoreCode("");
      setStoreName("");
      setFeedback(strings.tr("Store created.", "भंडार कक्ष बनाया गया।"));
      await qc.invalidateQueries({ queryKey: ["inventory"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <InventoryShell
      activeTab="inventory"
      title={
        mode === "categories"
          ? strings.actions.categories
          : mode === "stores"
            ? strings.actions.stores
            : mode === "low-stock"
              ? strings.actions.lowStock
              : mode === "expiry"
                ? strings.actions.expiry
                : strings.actions.items
      }
      showBack={mode !== "items"}
      data={ws.data}
      selectedWarehouseId={selectedWarehouseId}
      onSelectWarehouseId={setSelectedWarehouseId}
    >
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {feedback ? <AppText variant="micro" color="success">{feedback}</AppText> : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <AppButton label={strings.actions.items} compact variant={mode === "items" ? "primary" : "secondary"} onPress={() => router.replace("/(roles)/inventory-items")} />
        <AppButton label={strings.actions.categories} compact variant={mode === "categories" ? "primary" : "secondary"} onPress={() => router.push("/(roles)/inventory-categories")} />
        <AppButton label={strings.actions.stores} compact variant={mode === "stores" ? "primary" : "secondary"} onPress={() => router.push("/(roles)/inventory-stores")} />
        <AppButton label={strings.actions.lowStock} compact variant={mode === "low-stock" ? "primary" : "secondary"} onPress={() => router.push("/(roles)/inventory-low-stock")} />
        <AppButton label={strings.actions.expiry} compact variant={mode === "expiry" ? "primary" : "secondary"} onPress={() => router.push("/(roles)/inventory-expiry")} />
      </View>

      {mode === "items" ? (
        <>
          <TextInputField label={strings.tr("Search Item or SKU", "सामान या SKU खोजें")} value={search} onChangeText={setSearch} placeholder="CHALK / INK" />
          {caps.canCreate ? (
            <SurfaceGroup style={{ gap: spacing.sm }}>
              <AppText variant="rowTitle">{strings.tr("Add Item & Unit Conversion Preview", "नया सामान व इकाई रूपांतरण")}</AppText>
              <TextInputField label="SKU" value={sku} onChangeText={setSku} placeholder="STN-101" />
              <TextInputField label={strings.tr("Item Name", "सामान का नाम")} value={itemName} onChangeText={setItemName} placeholder="Whiteboard Marker Set" />
              <TextInputField label={strings.tr("Base Unit Code", "आधार इकाई")} value={unitCode} onChangeText={setUnitCode} />
              <TextInputField label={strings.tr("Reorder Level", "पुनः आदेश स्तर")} value={reorderLevel} onChangeText={setReorderLevel} keyboardType="numeric" />
              <View style={{ flexDirection: "row", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <TextInputField label={strings.tr("Pack Qty", "पैकेट संख्या")} value={convQty} onChangeText={setConvQty} keyboardType="numeric" />
                </View>
                <View style={{ flex: 1 }}>
                  <TextInputField label={strings.tr("Units / Pack", "प्रति पैकेट")} value={convFactor} onChangeText={setConvFactor} keyboardType="numeric" />
                </View>
              </View>
              <AppText variant="micro" tone="secondary">{strings.tr("Converted Total", "कुल आधार इकाइयाँ")}: {convertedPreview}</AppText>
              <AppButton label={strings.tr("Create Item", "सामान सहेजें")} loading={busy} onPress={() => void createItem()} />
            </SurfaceGroup>
          ) : null}

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.tr(`Stock Catalog (${filteredItems.length})`, `सामान सूची (${filteredItems.length})`)}</AppText>
            {filteredItems.map((it) => {
              const zero = Number(it.available) <= 0;
              const low = !zero && Number(it.available) <= Number(it.reorderLevel) && Number(it.reorderLevel) > 0;
              return (
                <SurfaceGroup key={it.id} style={{ gap: 4 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <AppText variant="buttonLabel" style={{ flex: 1 }}>{it.name} ({it.sku})</AppText>
                    <StockStatusBadge status={zero ? "OUT_OF_STOCK" : low ? "LOW_STOCK" : "AVAILABLE"} compact />
                  </View>
                  <AppText variant="micro" tone="secondary">
                    {strings.tr("Available", "उपलब्ध")}: {it.available} {it.unitCode} · {strings.tr("Reorder at", "न्यूनतम")}: {it.reorderLevel}
                  </AppText>
                </SurfaceGroup>
              );
            })}
          </SurfaceGroup>
        </>
      ) : null}

      {mode === "categories" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.categories}</AppText>
          {caps.canCreate ? (
            <>
              <TextInputField label={strings.tr("Category Code", "श्रेणी कोड")} value={catCode} onChangeText={setCatCode} placeholder="LAB-EQ" />
              <TextInputField label={strings.tr("Category Name", "श्रेणी नाम")} value={catName} onChangeText={setCatName} placeholder="Laboratory Equipment" />
              <AppButton
                label={strings.tr("Create Category", "श्रेणी बनाएँ")}
                loading={mut.isPending}
                onPress={() =>
                  void mut.mutateAsync({ operation: "CREATE_CATEGORY", code: catCode, name: catName })
                    .then(() => { setCatCode(""); setCatName(""); setFeedback(strings.tr("Category created.", "श्रेणी बनाई गई।")); })
                    .catch((e) => setError(toConciseErrorMessage(e)))
                }
              />
            </>
          ) : null}
          {(ws.data?.categories ?? []).map((c) => (
            <AppText key={c.id} variant="bodyMedium">• {c.name} ({c.code})</AppText>
          ))}
        </SurfaceGroup>
      ) : null}

      {mode === "stores" ? (
        <>
          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.tr("Stores & Warehouses", "भंडार व गोदाम")}</AppText>
            {caps.canCreate ? (
              <>
                <TextInputField label={strings.tr("Store Code", "भंडार कोड")} value={storeCode} onChangeText={setStoreCode} placeholder="HOSTEL-ST" />
                <TextInputField label={strings.tr("Store Name", "भंडार का नाम")} value={storeName} onChangeText={setStoreName} placeholder="Hostel Store" />
                <AppButton label={strings.tr("Create Store", "भंडार बनाएँ")} loading={busy} onPress={() => void createStore()} />
              </>
            ) : null}
            {(ws.data?.warehouses ?? []).map((w) => (
              <AppText key={w.id} variant="meta">• {w.name} ({w.code})</AppText>
            ))}
          </SurfaceGroup>

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.tr("Rack, Shelf & Bin Locations", "रैक, शेल्फ व बिन स्थान")}</AppText>
            <SelectInput
              label={strings.tr("Hierarchy Level", "स्तर")}
              value={locLevel}
              options={[
                { value: "SECTION", label: "Section" },
                { value: "RACK", label: "Rack" },
                { value: "SHELF", label: "Shelf" },
                { value: "BIN", label: "Bin" },
              ]}
              onSelect={(v) => setLocLevel(v as "SECTION" | "RACK" | "SHELF" | "BIN")}
            />
            <TextInputField label={strings.tr("Location Code", "स्थान कोड")} value={locCode} onChangeText={setLocCode} placeholder="RACK-A1" />
            <TextInputField label={strings.tr("Location Name", "स्थान नाम")} value={locName} onChangeText={setLocName} placeholder="Stationery Rack A1" />
            <AppButton
              label={strings.tr("Add Storage Location", "स्थान जोड़ें")}
              onPress={() => {
                const whId = selectedWarehouseId ?? ws.data?.activeWarehouseId ?? ws.data?.warehouses[0]?.id;
                if (!whId) return;
                void mut.mutateAsync({
                  operation: "CREATE_STORAGE_LOCATION",
                  location: { warehouseId: whId, code: locCode, name: locName, hierarchyLevel: locLevel },
                })
                  .then(() => { setLocCode(""); setLocName(""); setFeedback(strings.tr("Storage location saved.", "रैक स्थान सहेजा गया।")); })
                  .catch((e) => setError(toConciseErrorMessage(e)));
              }}
            />
            {(ws.data?.storageLocations ?? []).map((l) => (
              <AppText key={l.id} variant="micro" tone="secondary">• {l.code} — {l.name}</AppText>
            ))}
          </SurfaceGroup>
        </>
      ) : null}

      {mode === "low-stock" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.lowStock}</AppText>
          {(ws.data?.lowStockAlerts ?? []).length === 0 ? (
            <EmptyState title={strings.dashboard.noAlerts} />
          ) : (
            (ws.data?.lowStockAlerts ?? []).map((al) => (
              <SurfaceGroup key={al.itemId} style={{ gap: 4 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <AppText variant="buttonLabel">{al.itemName} ({al.sku})</AppText>
                  <StockStatusBadge status={al.status} compact />
                </View>
                <AppText variant="micro" tone="secondary">
                  {strings.tr("Available", "उपलब्ध")}: {al.available} · {strings.tr("Reorder Threshold", "पुनः आदेश सीमा")}: {al.reorderLevel}
                </AppText>
              </SurfaceGroup>
            ))
          )}
        </SurfaceGroup>
      ) : null}

      {mode === "expiry" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.expiry}</AppText>
          {(ws.data?.batches ?? []).length === 0 ? (
            <EmptyState title={strings.tr("No expiring batches recorded.", "कोई समाप्ति बैच दर्ज नहीं है।")} />
          ) : (
            (ws.data?.batches ?? []).map((b) => (
              <View key={b.id} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
                <AppText variant="meta">{b.batchNumber}</AppText>
                <StockStatusBadge status={b.expiresAt && b.expiresAt.slice(0, 10) < new Date().toISOString().slice(0, 10) ? "EXPIRED" : "EXPIRING"} compact />
              </View>
            ))
          )}
        </SurfaceGroup>
      ) : null}
    </InventoryShell>
  );
}
