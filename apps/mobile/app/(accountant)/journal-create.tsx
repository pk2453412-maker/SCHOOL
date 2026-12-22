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
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  formatMinorMoney,
  useAccountantAccounts,
  useCreateJournalDraft,
  validateBalancedJournal,
} from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import { useAuthStore } from "@/stores/auth.store";

export default function AccountantJournalCreateScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t, language } = useAccountantLocale();
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? null);
  const currency = useAuthStore((s) => s.bootstrap?.school.currency ?? "INR");

  const coaQ = useAccountantAccounts(true);
  const createM = useCreateJournalDraft();
  const accounts = coaQ.data?.accounts ?? [];

  const [debitAccountSel, setDebitAccountSel] = useState("");
  const [creditAccountSel, setCreditAccountSel] = useState("");
  const debitAccountId = debitAccountSel || accounts[0]?.id || "";
  const creditAccountId = creditAccountSel || accounts[1]?.id || accounts[0]?.id || "";

  const [transactionDate, setTransactionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [amountDecimal, setAmountDecimal] = useState("");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const lines = [
    { accountId: debitAccountId, debitDecimal: amountDecimal, description: description.trim() || undefined },
    { accountId: creditAccountId, creditDecimal: amountDecimal, description: description.trim() || undefined },
  ];
  const balance = validateBalancedJournal(lines);

  const submit = () => {
    if (!debitAccountId || !creditAccountId || debitAccountId === creditAccountId) {
      setNotice({ text: "Select two different ledger accounts for debit and credit.", tone: "error" });
      return;
    }
    if (!balance.valid) {
      setNotice({ text: balance.error ?? "Journal must balance.", tone: "error" });
      return;
    }
    if (description.trim().length < 3) {
      setNotice({ text: "Enter a narration of at least 3 characters.", tone: "error" });
      return;
    }

    createM.mutate(
      {
        transactionDate,
        branchId,
        description: description.trim(),
        lines: [
          {
            accountId: debitAccountId,
            debitDecimal: `${balance.totalDebitMinor / 100n}.${String(balance.totalDebitMinor % 100n).padStart(2, "0")}`,
          },
          {
            accountId: creditAccountId,
            creditDecimal: `${balance.totalCreditMinor / 100n}.${String(balance.totalCreditMinor % 100n).padStart(2, "0")}`,
          },
        ],
      },
      {
        onSuccess: () => {
          setNotice({ text: "Balanced journal draft created.", tone: "success" });
          setAmountDecimal("");
          setDescription("");
          setTimeout(() => router.back(), 450);
        },
        onError: (err) => {
          setNotice({ text: toConciseErrorMessage(err, "Could not create journal."), tone: "error" });
        },
      },
    );
  };

  return (
    <AppScreen header={<AppHeader title={t("New Journal Voucher")} showBack />}>
      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      {accounts.length < 2 && !coaQ.isLoading ? (
        <EmptyState title="At least two ledger accounts are required to create a journal voucher." />
      ) : (
        <SurfaceGroup style={{ padding: spacing.md, gap: spacing.md }}>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="micro" tone="secondary">
              {t("Debit Account (Dr)")}
            </AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {accounts.slice(0, 8).map((acc) => (
                <FilterChip
                  key={`dr-${acc.id}`}
                  label={`${acc.code} ${acc.name}`}
                  selected={debitAccountId === acc.id}
                  onPress={() => setDebitAccountSel(acc.id)}
                />
              ))}
            </View>
          </View>

          <View style={{ gap: spacing.xs }}>
            <AppText variant="micro" tone="secondary">
              {t("Credit Account (Cr)")}
            </AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {accounts.slice(0, 8).map((acc) => (
                <FilterChip
                  key={`cr-${acc.id}`}
                  label={`${acc.code} ${acc.name}`}
                  selected={creditAccountId === acc.id}
                  onPress={() => setCreditAccountSel(acc.id)}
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

          <TextInputField
            label={t("Date (YYYY-MM-DD)")}
            value={transactionDate}
            onChangeText={setTransactionDate}
          />

          <TextInputField
            label={t("Description")}
            value={description}
            onChangeText={setDescription}
            placeholder="Narration for double-entry voucher"
          />

          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <AppText variant="micro" tone="secondary">
              Dr {formatMinorMoney(balance.totalDebitMinor, currency, language)} = Cr{" "}
              {formatMinorMoney(balance.totalCreditMinor, currency, language)}
            </AppText>
            <StatusIndicator
              label={balance.valid ? t("BALANCED") : t("UNBALANCED")}
              tone={balance.valid ? "success" : "warning"}
              showIcon={false}
            />
          </View>

          <AppButton
            label={t("Save Journal Draft")}
            loading={createM.isPending}
            disabled={createM.isPending || !balance.valid}
            onPress={submit}
          />
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
