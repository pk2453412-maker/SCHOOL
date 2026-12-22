import React, { useState } from "react";
import {
  RefreshControl,
  ScrollView,
  View } from "react-native";
import { useQuery,
  useQueryClient } from "@tanstack/react-query";
import { Plus,
  Receipt } from "lucide-react-native";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  AppButton,
  AppScreen,
  AppText,
  BottomSheet,
  FilterChip,
  ScreenHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import {
  AppInput,
  ErrorBanner,
  SkeletonList,
} from "@/features/transport-manager/TransportDesignAdapters";
import {
  createTransportExpenseExtendedApi,
  fetchTransportExpensesApi,
  formatTransportMoney,
  hasTransportPermission,
  invalidateTransportManager,
  uploadTransportAsset,
} from "@/features/transport-manager/transport-api";
import { useTransportLocale } from "@/features/transport-manager/transport-locale";
import { TransportStatusBadge } from "@/features/transport-manager/TransportStatusBadges";
import { TransportUploadAndPreview } from "@/features/transport-manager/TransportUploadAndPreview";
import { useAuthStore } from "@/stores/auth.store";

interface ExpenseRow {
  id: string;
  expenseNumber: string;
  category: string;
  vendorName: string;
  amountMinor: number;
  currency: string;
  expenseDate: string;
  description: string;
  approvalStatus: string;
  linkedExpenseRecordId?: string | null;
}

export default function TransportExpensesScreen() {
  const { colors, scheme, spacing } = useAppTheme();
  const isDark = scheme === "dark";
  const { t } = useTransportLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("TOLL");
  const [vendorName, setVendorName] = useState("");
  const [amountMajor, setAmountMajor] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [description, setDescription] = useState("");
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [receiptName, setReceiptName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const query = useQuery({
    queryKey: ["transport-expenses-list", bootstrap?.school.id, epoch],
    queryFn: () => fetchTransportExpensesApi(),
    enabled: Boolean(bootstrap),
  });

  const expenses = (query.data?.expenses ?? []) as ExpenseRow[];
  const canCreate = hasTransportPermission(bootstrap, "transport.manage_maintenance", "transport.manage_fuel");

  const submitExpense = async () => {
    setSaving(true);
    setError(null);
    try {
      await createTransportExpenseExtendedApi({
        category,
        expenseDate: new Date().toISOString().slice(0, 10),
        vendorName: vendorName.trim(),
        amountMinor: Math.round((Number(amountMajor) || 0) * 100),
        invoiceNumber: invoiceNumber.trim() || null,
        receiptFileAssetId: receiptId,
        description: description.trim(),
        forwardToFinance: true,
      });
      await query.refetch();
      invalidateTransportManager(queryClient);
      setOpen(false);
      setVendorName("");
      setAmountMajor("");
      setDescription("");
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppScreen>
      <ScreenHeader
        title={t("Expenses")}
        subtitle={`${expenses.length} operational bill(s)`}
        rightAction={
          canCreate ? <AppButton compact variant="primary" label="Add Expense" icon={<Plus size={14} color="#FFFFFF" />} onPress={() => setOpen(true)} /> : null
        }
      />
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />}
      >
        {error ? <ErrorBanner message={error} onRetry={() => setError(null)} /> : null}
        {query.isLoading ? (
          <SkeletonList count={4} />
        ) : (
          expenses.map((ex) => (
            <SurfaceGroup key={ex.id} style={{ padding: spacing.md, gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                  <Receipt size={15} color={colors.accent} />
                  <AppText variant="bodyMedium" color={colors.textPrimary}>
                    {ex.expenseNumber} • {ex.vendorName}
                  </AppText>
                </View>
                <AppText variant="bodyMedium" color={colors.accent} tabular>
                  {formatTransportMoney(ex.amountMinor, ex.currency)}
                </AppText>
              </View>
              <AppText variant="micro" tone="secondary">
                {ex.category.replace(/_/g, " ")} • {ex.expenseDate.slice(0, 10)} • {ex.description}
              </AppText>
              <View style={{ flexDirection: "row", gap: 6 }}>
                <TransportStatusBadge label={ex.approvalStatus} status={ex.approvalStatus} isDark={isDark} />
                {ex.linkedExpenseRecordId ? <TransportStatusBadge label="Finance Synced" tone="blue" isDark={isDark} /> : null}
              </View>
            </SurfaceGroup>
          ))
        )}
      </ScrollView>

      <BottomSheet visible={open} title="Submit Operational Expense" onClose={() => setOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {(["FUEL", "SERVICING", "REPAIRS", "SPARE_PARTS", "TYRES", "INSURANCE", "PERMITS", "ROAD_TAX", "TOLL", "PARKING", "RENTAL", "GPS_SUBSCRIPTION", "CLEANING"] as const).map((cat) => (
              <FilterChip key={cat} label={cat.replace(/_/g, " ")} selected={category === cat} onPress={() => setCategory(cat)} />
            ))}
          </View>
          <AppInput label="Vendor Name" value={vendorName} onChangeText={setVendorName} />
          <AppInput label="Amount (INR)" value={amountMajor} onChangeText={setAmountMajor} keyboardType="numeric" />
          <AppInput label="Invoice / Bill No" value={invoiceNumber} onChangeText={setInvoiceNumber} />
          <AppInput label="Expense Description" value={description} onChangeText={setDescription} />
          <TransportUploadAndPreview
            bucket="maintenance-invoices"
            label="Receipt / Invoice Attachment"
            currentFileAssetId={receiptId}
            currentFilename={receiptName}
            uploadFileHandler={(input) => uploadTransportAsset(input)}
            onUploaded={(asset) => {
              setReceiptId(asset.fileAssetId);
              setReceiptName(asset.originalFilename);
            }}
          />
          <AppButton variant="primary" loading={saving} label="Submit for Accounts Review" onPress={() => void submitExpense()} />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
