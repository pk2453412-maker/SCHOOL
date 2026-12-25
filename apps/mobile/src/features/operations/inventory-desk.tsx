import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Boxes, Package, PackagePlus } from "lucide-react-native";
import { createIdempotencyKey } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  MetricTile,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

interface BalanceRow { id: string; itemId?: string; itemName: string | null; quantity: string; warehouseId?: string; }
interface WarehouseRow { id: string; code: string; name: string; isActive?: boolean; }
interface ItemRow { id: string; sku: string; name: string; unitCode: string; trackingType: string; reorderLevel?: string; status?: string; }
interface MovementRow { id: string; movementType: string; quantity: string; itemId: string; occurredAt?: string; reason?: string | null; }
interface IssueRequestLine { id: string; itemId: string; requestedQuantity: string; requestedQuantityMilli?: string; }
interface IssueRequestRow { id: string; departmentName: string; reason: string; status: string; createdAt?: string; lines?: IssueRequestLine[]; }
interface TransferRow { id: string; itemId: string; sourceWarehouseId: string; destinationWarehouseId: string; quantity: string; reason: string; status: string; }

type InventoryTab = "STOCK" | "RECEIVE" | "REQUESTS" | "TRANSFERS" | "MOVEMENTS" | "ITEMS";

export function InventoryDesk() {
  const { colors, spacing } = useAppTheme();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const queryClient = useQueryClient();
  const permissions = new Set(bootstrap?.capabilities.permissions ?? []);
  const canReceive = permissions.has("inventory.receive");
  const canIssue = permissions.has("inventory.issue");
  const canApprove = permissions.has("inventory.approve_issues");
  const canTransfer = permissions.has("inventory.transfer");
  const canApproveTransfers = permissions.has("inventory.approve_transfers");

  const [tab, setTab] = useState<InventoryTab>("STOCK");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [warehouseId, setWarehouseId] = useState("");
  const [itemId, setItemId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [requestWarehouseId, setRequestWarehouseId] = useState("");
  const [requestItemId, setRequestItemId] = useState("");
  const [requestQuantity, setRequestQuantity] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [transferItemId, setTransferItemId] = useState("");
  const [transferSourceId, setTransferSourceId] = useState("");
  const [transferDestId, setTransferDestId] = useState("");
  const [transferQty, setTransferQty] = useState("");
  const [transferReason, setTransferReason] = useState("");

  const balancesQ = useQuery({
    queryKey: ["ops-inventory-balances", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ balances: BalanceRow[] }>("/api/v1/school/inventory/balances", { signal }),
    enabled: tab === "STOCK",
  });
  const warehousesQ = useQuery({
    queryKey: ["ops-inventory-warehouses", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ warehouses: WarehouseRow[] }>("/api/v1/school/inventory/warehouses?limit=50", { signal }),
    enabled: tab === "RECEIVE" || tab === "REQUESTS" || tab === "TRANSFERS",
  });
  const itemsQ = useQuery({
    queryKey: ["ops-inventory-items", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ items: ItemRow[] }>("/api/v1/school/inventory/items?limit=100", { signal }),
    enabled: tab === "ITEMS" || tab === "RECEIVE" || tab === "REQUESTS" || tab === "TRANSFERS",
  });
  const transfersQ = useQuery({
    queryKey: ["ops-inventory-transfers", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ transfers: TransferRow[] }>("/api/v1/school/inventory/transfers?limit=50", { signal }),
    enabled: tab === "TRANSFERS",
  });
  const movementsQ = useQuery({
    queryKey: ["ops-inventory-movements", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ movements: MovementRow[] }>("/api/v1/school/inventory/movements?limit=25", { signal }),
    enabled: tab === "MOVEMENTS",
  });
  const requestsQ = useQuery({
    queryKey: ["ops-inventory-requests", bootstrap?.school.id, epoch],
    queryFn: ({ signal }) => mobileApi.get<{ requests: IssueRequestRow[] }>("/api/v1/school/inventory/issue-requests?limit=25", { signal }),
    enabled: tab === "REQUESTS",
  });

  const warehouses = warehousesQ.data?.warehouses ?? [];
  const items = itemsQ.data?.items ?? [];
  const balances = balancesQ.data?.balances ?? [];
  const selectedItem = items.find((i) => i.id === itemId);
  const selectedRequestItem = items.find((i) => i.id === requestItemId);
  const warehouseOptions = warehouses.map((w) => ({ label: `${w.name} (${w.code})`, value: w.id }));
  const itemOptions = items.map((i) => ({ label: `${i.name} · ${i.sku} (${i.unitCode})`, value: i.id }));
  const lowStock = balances.filter((b) => Number(b.quantity) <= 0).length;

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["ops-inventory-balances"] });
    void queryClient.invalidateQueries({ queryKey: ["ops-inventory-movements"] });
    void queryClient.invalidateQueries({ queryKey: ["ops-inventory-requests"] });
    void queryClient.invalidateQueries({ queryKey: ["ops-inventory-transfers"] });
  };

  const receiveM = useMutation({
    mutationFn: () => {
      if (!selectedItem) throw new Error("Select an item first.");
      if (!/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/.test(quantity.trim()) || Number(quantity) <= 0) {
        throw new Error("Enter a positive quantity with up to 3 decimals.");
      }
      const key = createIdempotencyKey("stock-receipt");
      return mobileApi.post("/api/v1/school/inventory/movements", {
        warehouseId,
        itemId,
        movementType: "PURCHASE_RECEIPT",
        quantity: quantity.trim(),
        unitCode: selectedItem.unitCode,
        sourceType: "MOBILE_RECEIPT",
        sourceId: key.slice(0, 48),
        idempotencyKey: key,
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
    },
    onSuccess: () => {
      setToast({ text: "Stock receipt posted.", tone: "success" });
      setQuantity("");
      setReason("");
      refresh();
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const requestM = useMutation({
    mutationFn: () => {
      if (!selectedRequestItem) throw new Error("Select an item first.");
      if (!/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/.test(requestQuantity.trim()) || Number(requestQuantity) <= 0) {
        throw new Error("Enter a positive requested quantity.");
      }
      return mobileApi.post("/api/v1/school/inventory/issue-requests", {
        warehouseId: requestWarehouseId,
        departmentName: departmentName.trim(),
        reason: requestReason.trim(),
        idempotencyKey: createIdempotencyKey("stock-issue-request"),
        lines: [{ itemId: requestItemId, quantity: requestQuantity.trim() }],
      });
    },
    onSuccess: () => {
      setToast({ text: "Stock request submitted.", tone: "success" });
      setRequestQuantity("");
      setRequestReason("");
      refresh();
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const decideM = useMutation({
    mutationFn: ({ request, decision }: { request: IssueRequestRow; decision: "APPROVE" | "REJECT" }) =>
      mobileApi.patch(`/api/v1/school/inventory/issue-requests/${encodeURIComponent(request.id)}/decision`, {
        decision,
        reason: decision === "APPROVE" ? "Approved from mobile inventory desk" : "Rejected from mobile inventory desk",
        ...(decision === "APPROVE"
          ? {
              lines: (request.lines ?? []).map((line) => ({
                lineId: line.id,
                approvedQuantity: line.requestedQuantity,
              })),
            }
          : {}),
      }),
    onSuccess: () => { setToast({ text: "Issue request updated.", tone: "success" }); refresh(); },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const createTransferM = useMutation({
    mutationFn: () => {
      if (!/^(0|[1-9]\d{0,11})(\.\d{1,3})?$/.test(transferQty.trim()) || Number(transferQty) <= 0) {
        throw new Error("Enter a positive transfer quantity.");
      }
      return mobileApi.post("/api/v1/school/inventory/transfers", {
        itemId: transferItemId,
        sourceWarehouseId: transferSourceId,
        destinationWarehouseId: transferDestId,
        quantity: transferQty.trim(),
        reason: transferReason.trim(),
        idempotencyKey: createIdempotencyKey("stock-transfer"),
      });
    },
    onSuccess: () => {
      setToast({ text: "Transfer created.", tone: "success" });
      setTransferQty("");
      setTransferReason("");
      refresh();
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const transferDecisionM = useMutation({
    mutationFn: ({ transferId, decision }: { transferId: string; decision: "APPROVE" | "REJECT" }) =>
      mobileApi.patch(`/api/v1/school/inventory/transfers/${encodeURIComponent(transferId)}/decision`, {
        decision,
        reason: decision === "APPROVE" ? "Approved from mobile inventory desk" : "Rejected from mobile inventory desk",
      }),
    onSuccess: () => { setToast({ text: "Transfer updated.", tone: "success" }); refresh(); },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });
  const transferActionM = useMutation({
    mutationFn: ({ transferId, action }: { transferId: string; action: "dispatch" | "receive" }) =>
      mobileApi.post(`/api/v1/school/inventory/transfers/${encodeURIComponent(transferId)}/${action}`, {}),
    onSuccess: () => { setToast({ text: "Transfer updated.", tone: "success" }); refresh(); },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const tabs: Array<{ key: InventoryTab; label: string }> = [
    { key: "STOCK", label: "Stock" },
    { key: "ITEMS", label: "Items" },
    ...(canReceive ? [{ key: "RECEIVE" as const, label: "Receive" }] : []),
    ...(canIssue || canApprove ? [{ key: "REQUESTS" as const, label: "Requests" }] : []),
    ...(canTransfer || canApproveTransfers || canReceive ? [{ key: "TRANSFERS" as const, label: "Transfers" }] : []),
    { key: "MOVEMENTS", label: "Movements" },
  ];

  return (
    <View style={{ gap: spacing.md }}>
      {toast ? <Toast message={toast.text} tone={toast.tone} onDismiss={() => setToast(null)} /> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        <MetricTile label="Stock lines" value={balances.length} hint={`${lowStock} at zero`} tone="accent" />
        <MetricTile label="Items" value={items.length} hint="Active catalogue" tone="primary" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
        {tabs.map((item) => <FilterChip key={item.key} label={item.label} selected={tab === item.key} onPress={() => setTab(item.key)} />)}
      </ScrollView>

      {tab === "STOCK" ? (
        balancesQ.isLoading ? <ListSkeleton rows={4} /> : balancesQ.isError ? (
          <ApiQueryErrorState error={balancesQ.error} onRetry={() => void balancesQ.refetch()} />
        ) : balances.length === 0 ? <EmptyState title="No inventory items" /> : (
          <SurfaceGroup>
            {balances.map((balance, idx, arr) => (
              <ListRow
                key={balance.id}
                title={balance.itemName ?? "Inventory Item"}
                subtitle={warehouses.find((w) => w.id === balance.warehouseId)?.name}
                leading={<Package size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={<StatusIndicator label={balance.quantity} tone={Number(balance.quantity) <= 0 ? "warning" : "success"} showIcon={false} />}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}

      {tab === "ITEMS" ? (
        itemsQ.isLoading ? <ListSkeleton rows={4} /> : itemsQ.isError ? (
          <ApiQueryErrorState error={itemsQ.error} onRetry={() => void itemsQ.refetch()} />
        ) : items.length === 0 ? <EmptyState title="No inventory items" /> : (
          <SurfaceGroup>
            {items.map((item, idx, arr) => (
              <ListRow
                key={item.id}
                title={item.name}
                subtitle={`${item.sku} · ${item.unitCode} · ${item.trackingType}${item.reorderLevel ? ` · reorder ${item.reorderLevel}` : ""}`}
                leading={<Boxes size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={<StatusIndicator label={item.status ?? "ACTIVE"} tone={item.status === "INACTIVE" ? "neutral" : "success"} showIcon={false} />}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}

      {tab === "RECEIVE" && canReceive ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Receive stock" />
          {itemsQ.isError || warehousesQ.isError ? <ApiQueryErrorState error={itemsQ.error ?? warehousesQ.error} /> : null}
          <SelectInput label="Warehouse" value={warehouseId} options={warehouseOptions} onSelect={setWarehouseId} />
          <SelectInput label="Item" value={itemId} options={itemOptions} onSelect={setItemId} />
          <TextInputField label="Quantity" value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" placeholder="10" />
          <TextInputField label="Note (optional)" value={reason} onChangeText={setReason} maxLength={300} />
          <AppButton label="Post stock receipt" loading={receiveM.isPending} disabled={!warehouseId || !itemId || !quantity.trim() || receiveM.isPending} onPress={() => { setToast(null); receiveM.mutate(); }} />
        </View>
      ) : null}

      {tab === "REQUESTS" ? (
        <View style={{ gap: spacing.md }}>
          {canIssue ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="New stock request" />
              <SelectInput label="Warehouse" value={requestWarehouseId} options={warehouseOptions} onSelect={setRequestWarehouseId} />
              <SelectInput label="Item" value={requestItemId} options={itemOptions} onSelect={setRequestItemId} />
              <TextInputField label="Quantity" value={requestQuantity} onChangeText={setRequestQuantity} keyboardType="decimal-pad" placeholder="2" />
              <TextInputField label="Department" value={departmentName} onChangeText={setDepartmentName} placeholder="Science Lab" maxLength={120} />
              <TextInputField label="Reason" value={requestReason} onChangeText={setRequestReason} placeholder="Lab practical stock" maxLength={400} />
              <AppButton label="Submit request" loading={requestM.isPending} disabled={!requestWarehouseId || !requestItemId || !requestQuantity.trim() || departmentName.trim().length < 2 || requestReason.trim().length < 3 || requestM.isPending} onPress={() => { setToast(null); requestM.mutate(); }} />
            </View>
          ) : null}
          <SectionHeader title="Issue requests" />
          {requestsQ.isLoading ? <ListSkeleton rows={3} /> : requestsQ.isError ? (
            <ApiQueryErrorState error={requestsQ.error} onRetry={() => void requestsQ.refetch()} />
          ) : (requestsQ.data?.requests ?? []).length === 0 ? <EmptyState title="No stock requests" /> : (
            <SurfaceGroup>
              {(requestsQ.data?.requests ?? []).map((request, idx, arr) => (
                <ListRow
                  key={request.id}
                  title={`${request.departmentName} · ${request.status}`}
                  subtitle={`${request.reason} • ${(request.lines ?? []).map((line) => `${items.find((i) => i.id === line.itemId)?.name ?? "Item"} × ${line.requestedQuantity}`).join(", ")}`}
                  leading={<PackagePlus size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={canApprove && request.status === "REQUESTED" ? (
                    <View style={{ flexDirection: "row", gap: 4 }}>
                      <AppButton label="Approve" compact loading={decideM.isPending} disabled={decideM.isPending} onPress={() => decideM.mutate({ request, decision: "APPROVE" })} />
                      <AppButton label="Reject" compact variant="outline" loading={decideM.isPending} disabled={decideM.isPending} onPress={() => decideM.mutate({ request, decision: "REJECT" })} />
                    </View>
                  ) : undefined}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "TRANSFERS" ? (
        <View style={{ gap: spacing.md }}>
          {canTransfer ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="New transfer" />
              <SelectInput label="Item" value={transferItemId} options={itemOptions} onSelect={setTransferItemId} />
              <SelectInput label="Source warehouse" value={transferSourceId} options={warehouseOptions} onSelect={setTransferSourceId} />
              <SelectInput label="Destination warehouse" value={transferDestId} options={warehouseOptions.filter((w) => w.value !== transferSourceId)} onSelect={setTransferDestId} />
              <TextInputField label="Quantity" value={transferQty} onChangeText={setTransferQty} keyboardType="decimal-pad" placeholder="5" />
              <TextInputField label="Reason" value={transferReason} onChangeText={setTransferReason} placeholder="Stock rebalancing" maxLength={300} />
              <AppButton label="Transfer stock" loading={createTransferM.isPending} disabled={!transferItemId || !transferSourceId || !transferDestId || !transferQty.trim() || transferReason.trim().length < 3 || createTransferM.isPending} onPress={() => { setToast(null); createTransferM.mutate(); }} />
              {createTransferM.isError ? <ApiQueryErrorState error={createTransferM.error} /> : null}
            </View>
          ) : null}
          <SectionHeader title="Transfers" />
          {transfersQ.isLoading ? <ListSkeleton rows={3} /> : transfersQ.isError ? (
            <ApiQueryErrorState error={transfersQ.error} onRetry={() => void transfersQ.refetch()} />
          ) : (transfersQ.data?.transfers ?? []).length === 0 ? <EmptyState title="No inventory transfers" /> : (
            <SurfaceGroup>
              {(transfersQ.data?.transfers ?? []).map((transfer, idx, arr) => (
                <ListRow
                  key={transfer.id}
                  title={`${items.find((i) => i.id === transfer.itemId)?.name ?? "Item"} · ${transfer.quantity}`}
                  subtitle={`${warehouses.find((w) => w.id === transfer.sourceWarehouseId)?.name ?? "Source"} → ${warehouses.find((w) => w.id === transfer.destinationWarehouseId)?.name ?? "Destination"} • ${transfer.status}`}
                  trailing={transfer.status === "REQUESTED" && canApproveTransfers ? (
                    <View style={{ flexDirection: "row", gap: 4 }}>
                      <AppButton label="Approve" compact loading={transferDecisionM.isPending} disabled={transferDecisionM.isPending} onPress={() => transferDecisionM.mutate({ transferId: transfer.id, decision: "APPROVE" })} />
                      <AppButton label="Reject" compact variant="outline" loading={transferDecisionM.isPending} disabled={transferDecisionM.isPending} onPress={() => transferDecisionM.mutate({ transferId: transfer.id, decision: "REJECT" })} />
                    </View>
                  ) : transfer.status === "APPROVED" && canTransfer ? (
                    <AppButton label="Dispatch" compact loading={transferActionM.isPending} disabled={transferActionM.isPending} onPress={() => transferActionM.mutate({ transferId: transfer.id, action: "dispatch" })} />
                  ) : transfer.status === "DISPATCHED" && canReceive ? (
                    <AppButton label="Receive" compact loading={transferActionM.isPending} disabled={transferActionM.isPending} onPress={() => transferActionM.mutate({ transferId: transfer.id, action: "receive" })} />
                  ) : <StatusIndicator label={transfer.status} tone={transfer.status === "RECEIVED" ? "success" : "warning"} showIcon={false} />}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "MOVEMENTS" ? (
        movementsQ.isLoading ? <ListSkeleton rows={4} /> : movementsQ.isError ? (
          <ApiQueryErrorState error={movementsQ.error} onRetry={() => void movementsQ.refetch()} />
        ) : (movementsQ.data?.movements ?? []).length === 0 ? <EmptyState title="No stock movements" /> : (
          <SurfaceGroup>
            {(movementsQ.data?.movements ?? []).map((movement, idx, arr) => (
              <ListRow
                key={movement.id}
                title={`${movement.movementType.replace(/_/g, " ")} · ${movement.quantity}`}
                subtitle={`${items.find((i) => i.id === movement.itemId)?.name ?? "Item"}${movement.occurredAt ? ` • ${movement.occurredAt.slice(0, 10)}` : ""}${movement.reason ? ` • ${movement.reason}` : ""}`}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )
      ) : null}
    </View>
  );
}
