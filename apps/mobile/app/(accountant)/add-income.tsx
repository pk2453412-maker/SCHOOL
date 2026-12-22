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
  parseDecimalToMinorBigInt,
  useAccountantAccounts,
  useCreateAccountantIncome,
} from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import { useAuthStore } from "@/stores/auth.store";

const METHODS = ["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "CARD", "OTHER"] as const;

export default function AccountantAddIncomeScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAccountantLocale();
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? null);

  const coaQ = useAccountantAccounts(true);
  const createM = useCreateAccountantIncome();

  const accounts = coaQ.data?.accounts ?? [];
  const incomeAccounts = accounts.filter((a) => a.type === "INCOME");
  const depositAccounts = accounts.filter((a) => a.type === "ASSET");

  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [selectedDepositId, setSelectedDepositId] = useState("");
  const accountId = selectedAccountId || incomeAccounts[0]?.id || "";
  const depositAccountId = selectedDepositId || depositAccounts[0]?.id || "";

  const [category, setCategory] = useState("Grant / Miscellaneous");
  const [payerName, setPayerName] = useState("");
  const [description, setDescription] = useState("");
  const [amountDecimal, setAmountDecimal] = useState("");
  const [transactionDate, setTransactionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<(typeof METHODS)[number]>("BANK_TRANSFER");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const submit = () => {
    const minor = parseDecimalToMinorBigInt(amountDecimal);
    if (!accountId) {
      setNotice({ text: "Select an income ledger account.", tone: "error" });
      return;
    }
    if (minor === null || minor <= 0n) {
      setNotice({ text: "Enter a valid positive amount (up to 2 decimals).", tone: "error" });
      return;
    }
    if (category.trim().length < 2 || description.trim().length < 3) {
      setNotice({ text: "Enter category and description (at least 3 chars).", tone: "error" });
      return;
    }

    createM.mutate(
      {
        category: category.trim(),
        payerName: payerName.trim() || undefined,
        description: description.trim(),
        transactionDate,
        amountDecimal: `${minor / 100n}.${String(minor % 100n).padStart(2, "0")}`,
        paymentMethod: method,
        accountId,
        depositAccountId: depositAccountId || null,
        branchId,
      },
      {
        onSuccess: () => {
          setNotice({ text: "Non-fee income recorded.", tone: "success" });
          setAmountDecimal("");
          setDescription("");
          setPayerName("");
          setTimeout(() => router.back(), 450);
        },
        onError: (err) => {
          setNotice({ text: toConciseErrorMessage(err, "Could not record income."), tone: "error" });
        },
      },
    );
  };

  return (
    <AppScreen header={<AppHeader title={t("Add Income")} showBack />}>
      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      {incomeAccounts.length === 0 && !coaQ.isLoading ? (
        <EmptyState
          title="No income accounts configured"
          description="Configure Chart of Accounts income ledgers on the web ERP before recording non-fee income."
        />
      ) : (
        <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="micro" tone="secondary">
              {t("Income Ledger Account")}
            </AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {incomeAccounts.slice(0, 8).map((acc) => (
                <FilterChip
                  key={acc.id}
                  label={`${acc.code} ${acc.name}`}
                  selected={accountId === acc.id}
                  onPress={() => setSelectedAccountId(acc.id)}
                />
              ))}
            </View>
          </View>

          {depositAccounts.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <AppText variant="micro" tone="secondary">
                {t("Deposit Account (Cash / Bank)")}
              </AppText>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {depositAccounts.slice(0, 6).map((acc) => (
                  <FilterChip
                    key={acc.id}
                    label={`${acc.code} ${acc.name}`}
                    selected={depositAccountId === acc.id}
                    onPress={() => setSelectedDepositId(acc.id)}
                  />
                ))}
              </View>
            </View>
          ) : null}

          <TextInputField
            label={t("Category")}
            value={category}
            onChangeText={setCategory}
            placeholder="Grant, Donation, Interest, Other..."
          />

          <TextInputField
            label={t("Payer Name (optional)")}
            value={payerName}
            onChangeText={setPayerName}
            placeholder="Organization or person name"
          />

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
          />

          <TextInputField
            label={t("Description")}
            value={description}
            onChangeText={setDescription}
            placeholder="Brief narration for this income entry"
          />

          <AppButton
            label={t("Add Income")}
            loading={createM.isPending}
            disabled={createM.isPending}
            onPress={submit}
          />
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
