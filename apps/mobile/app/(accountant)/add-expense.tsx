import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  EmptyState,
  FilterChip,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  useAccountantExpensesAndIncome,
  useCreateAccountantExpense,
} from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import { useAuthStore } from "@/stores/auth.store";

const METHODS = ["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "CARD", "OTHER"] as const;

export default function AccountantAddExpenseScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAccountantLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const branchId =
    bootstrap?.branch.currentBranch?.id ?? bootstrap?.branch.authorizedBranches[0]?.id ?? "";

  const expQ = useAccountantExpensesAndIncome(true);
  const createM = useCreateAccountantExpense();

  const categories = expQ.data?.categories ?? expQ.data?.expenseCategories ?? [];
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const categoryId = selectedCategoryId || categories[0]?.id || "";
  const [amountDecimal, setAmountDecimal] = useState("");
  const [method, setMethod] = useState<(typeof METHODS)[number]>("CASH");
  const [transactionDate, setTransactionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [billReference, setBillReference] = useState("");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const submit = () => {
    const num = Number(amountDecimal);
    if (!branchId) {
      setNotice({ text: "No authorized branch is selected.", tone: "error" });
      return;
    }
    if (!categoryId) {
      setNotice({ text: "Select an expense category.", tone: "error" });
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setNotice({ text: "Enter a valid positive amount.", tone: "error" });
      return;
    }
    if (description.trim().length < 3) {
      setNotice({ text: "Enter a description of at least 3 characters.", tone: "error" });
      return;
    }

    createM.mutate(
      {
        expenseCategoryId: categoryId,
        branchId,
        transactionDate,
        amountDecimal: num.toFixed(2),
        paymentMethod: method,
        description: description.trim(),
        billReference: billReference.trim() || undefined,
      },
      {
        onSuccess: () => {
          setNotice({ text: "Expense recorded successfully.", tone: "success" });
          setAmountDecimal("");
          setDescription("");
          setBillReference("");
          setTimeout(() => router.back(), 450);
        },
        onError: (err) => {
          setNotice({ text: toConciseErrorMessage(err, "Could not save expense."), tone: "error" });
        },
      },
    );
  };

  return (
    <AppScreen header={<AppHeader title={t("Add Expense")} showBack />}>
      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      {categories.length === 0 && !expQ.isLoading ? (
        <EmptyState
          title="No expense categories configured"
          description="Ask school leadership to configure expense categories on the web ERP before recording mobile expenses."
        />
      ) : (
        <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="micro" tone="secondary">
              {t("Expense Category")}
            </AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {categories.map((cat) => (
                <FilterChip
                  key={cat.id}
                  label={cat.name}
                  selected={categoryId === cat.id}
                  onPress={() => setSelectedCategoryId(cat.id)}
                />
              ))}
            </View>
          </View>

          <TextInputField
            label={t("Amount")}
            keyboardType="decimal-pad"
            value={amountDecimal}
            onChangeText={setAmountDecimal}
            placeholder="0.00"
          />

          <View style={{ gap: spacing.xs }}>
            <AppText variant="micro" tone="secondary">
              {t("Payment Mode")}
            </AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {METHODS.map((m) => (
                <FilterChip
                  key={m}
                  label={m.replace(/_/g, " ")}
                  selected={method === m}
                  onPress={() => setMethod(m)}
                />
              ))}
            </View>
          </View>

          <TextInputField
            label={t("Date (YYYY-MM-DD)")}
            value={transactionDate}
            onChangeText={setTransactionDate}
            placeholder="2026-12-21"
          />

          <TextInputField
            label={t("Description")}
            value={description}
            onChangeText={setDescription}
            placeholder="Stationery, electricity bill, maintenance..."
          />

          <TextInputField
            label={t("Bill / Invoice Ref")}
            value={billReference}
            onChangeText={setBillReference}
            placeholder="Optional invoice number"
          />

          <AppButton
            label={t("Save Expense")}
            loading={createM.isPending}
            disabled={createM.isPending}
            onPress={submit}
          />
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
