import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  ConfirmationDialog,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ListRow,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import {
  formatMinorMoney,
  useAccountantAccounts,
  useAccountantExpensesAndIncome,
  useAccountantJournals,
  useApproveAccountantExpense,
  usePostJournal,
} from "@/features/accountant/accountant-api";
import { useAccountantLocale } from "@/features/accountant/accountant-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

type AccountsTab = "EXPENSES" | "INCOME" | "JOURNALS" | "COA";

export default function AccountantAccountsScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t, language } = useAccountantLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const caps = useMobileCapabilities();

  const [tab, setTab] = useState<AccountsTab>("EXPENSES");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [pendingDecision, setPendingDecision] = useState<{
    id: string;
    decision: "APPROVE" | "REJECT";
    label: string;
  } | null>(null);

  const expQ = useAccountantExpensesAndIncome(tab === "EXPENSES" || tab === "INCOME");
  const jrnQ = useAccountantJournals(tab === "JOURNALS");
  const coaQ = useAccountantAccounts(tab === "COA");
  const decideM = useApproveAccountantExpense();
  const postM = usePostJournal();

  const currency = expQ.data?.currency ?? bootstrap?.school.currency ?? "INR";
  const fmt = (val?: string | null) => formatMinorMoney(val, currency, language);

  const refreshActive = () => {
    if (tab === "EXPENSES" || tab === "INCOME") void expQ.refetch();
    if (tab === "JOURNALS") void jrnQ.refetch();
    if (tab === "COA") void coaQ.refetch();
  };

  return (
    <AppScreen
      refreshing={expQ.isRefetching || jrnQ.isRefetching || coaQ.isRefetching}
      onRefresh={refreshActive}
      header={
        <AppHeader
          title={t("Accounts")}
          subtitle={t("Accounts & Ledger")}
          rightAction={
            <AppButton
              label={
                tab === "INCOME"
                  ? t("Add Income")
                  : tab === "JOURNALS"
                    ? t("New Journal Voucher")
                    : t("Add Expense")
              }
              compact
              onPress={() =>
                router.push(
                  (tab === "INCOME"
                    ? "/(accountant)/add-income"
                    : tab === "JOURNALS"
                      ? "/(accountant)/journal-create"
                      : "/(accountant)/add-expense") as never,
                )
              }
            />
          }
        />
      }
    >
      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          <FilterChip label={t("Expenses")} selected={tab === "EXPENSES"} onPress={() => setTab("EXPENSES")} />
          <FilterChip label={t("Income")} selected={tab === "INCOME"} onPress={() => setTab("INCOME")} />
          <FilterChip label={t("Journals")} selected={tab === "JOURNALS"} onPress={() => setTab("JOURNALS")} />
          <FilterChip label={t("Chart of Accounts")} selected={tab === "COA"} onPress={() => setTab("COA")} />
        </View>

        {tab === "EXPENSES" ? (
          expQ.isLoading ? (
            <DirectorySkeleton rows={5} />
          ) : expQ.isError ? (
            <ApiQueryErrorState
              error={expQ.error}
              onRetry={() => void expQ.refetch()}
              onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
            />
          ) : (expQ.data?.expenses ?? []).length === 0 ? (
            <EmptyState title={t("No expenses recorded")} />
          ) : (
            <SurfaceGroup>
              {(expQ.data?.expenses ?? []).map((exp, idx, arr) => {
                const canDecide =
                  caps.canApproveExpenses &&
                  (exp.status === "SUBMITTED" || exp.status === "PENDING_ACCOUNTS_APPROVAL");
                return (
                  <ListRow
                    key={exp.id}
                    title={`${exp.expenseNumber} · ${fmt(exp.amountMinor)}`}
                    subtitle={`${exp.category?.name ?? t("Expenses")} · ${exp.description}`}
                    trailing={
                      canDecide ? (
                        <View style={{ flexDirection: "row", gap: 6 }}>
                          <AppButton
                            label={t("Approve")}
                            compact
                            onPress={() =>
                              setPendingDecision({
                                id: exp.id,
                                decision: "APPROVE",
                                label: exp.expenseNumber,
                              })
                            }
                          />
                          <AppButton
                            label={t("Reject")}
                            compact
                            variant="outline"
                            onPress={() =>
                              setPendingDecision({
                                id: exp.id,
                                decision: "REJECT",
                                label: exp.expenseNumber,
                              })
                            }
                          />
                        </View>
                      ) : (
                        <StatusIndicator
                          label={exp.status.replace(/_/g, " ")}
                          tone={exp.status === "APPROVED" || exp.status === "PAID" ? "success" : "warning"}
                          showIcon={false}
                        />
                      )
                    }
                    showDivider={idx < arr.length - 1}
                  />
                );
              })}
            </SurfaceGroup>
          )
        ) : null}

        {tab === "INCOME" ? (
          expQ.isLoading ? (
            <DirectorySkeleton rows={5} />
          ) : expQ.isError ? (
            <ApiQueryErrorState error={expQ.error} onRetry={() => void expQ.refetch()} />
          ) : (expQ.data?.income ?? []).length === 0 ? (
            <EmptyState title={t("No income records")} />
          ) : (
            <SurfaceGroup>
              {(expQ.data?.income ?? []).map((inc, idx, arr) => (
                <ListRow
                  key={inc.id}
                  title={`${inc.category} · ${fmt(inc.amountMinor)}`}
                  subtitle={[inc.payerName, inc.description, inc.transactionDate?.slice(0, 10)]
                    .filter(Boolean)
                    .join(" · ")}
                  trailing={
                    inc.paymentMethod ? (
                      <StatusIndicator label={inc.paymentMethod} tone="success" showIcon={false} />
                    ) : undefined
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )
        ) : null}

        {tab === "JOURNALS" ? (
          jrnQ.isLoading ? (
            <DirectorySkeleton rows={5} />
          ) : jrnQ.isError ? (
            <ApiQueryErrorState error={jrnQ.error} onRetry={() => void jrnQ.refetch()} />
          ) : ((jrnQ.data?.journals ?? jrnQ.data?.items) ?? []).length === 0 ? (
            <EmptyState title={t("No journal entries yet")} />
          ) : (
            <SurfaceGroup>
              {((jrnQ.data?.journals ?? jrnQ.data?.items) ?? []).map((j, idx, arr) => (
                <ListRow
                  key={j.id}
                  title={j.journalNumber ? `${j.journalNumber} · ${j.description}` : j.description}
                  subtitle={[j.transactionDate?.slice(0, 10), j.sourceType].filter(Boolean).join(" · ")}
                  trailing={
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      {j.totalDebitMinor ? (
                        <AppText variant="body" style={{ fontWeight: "600" }}>{fmt(j.totalDebitMinor)}</AppText>
                      ) : null}
                      <StatusIndicator
                        label={j.status}
                        tone={j.status === "POSTED" ? "success" : "warning"}
                        showIcon={false}
                      />
                      {j.status === "DRAFT" ? (
                        <AppButton
                          label={t("Post Journal")}
                          compact
                          variant="outline"
                          loading={postM.isPending}
                          onPress={() =>
                            postM.mutate(j.id, {
                              onSuccess: () =>
                                setNotice({ text: "Journal entry posted.", tone: "success" }),
                              onError: (err) =>
                                setNotice({
                                  text: toConciseErrorMessage(err, "Could not post journal."),
                                  tone: "error",
                                }),
                            })
                          }
                        />
                      ) : null}
                    </View>
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )
        ) : null}

        {tab === "COA" ? (
          coaQ.isLoading ? (
            <DirectorySkeleton rows={6} />
          ) : coaQ.isError ? (
            <ApiQueryErrorState error={coaQ.error} onRetry={() => void coaQ.refetch()} />
          ) : (coaQ.data?.accounts ?? []).length === 0 ? (
            <EmptyState title="No accounts configured" />
          ) : (
            <SurfaceGroup>
              {(coaQ.data?.accounts ?? []).map((acc, idx, arr) => (
                <ListRow
                  key={acc.id}
                  title={`${acc.code} · ${acc.name}`}
                  subtitle={acc.type}
                  trailing={
                    acc.currentBalanceMinor !== undefined ? (
                      <AppText variant="body" style={{ fontWeight: "600" }}>{fmt(acc.currentBalanceMinor)}</AppText>
                    ) : (
                      <StatusIndicator label={acc.type} tone="info" showIcon={false} />
                    )
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )
        ) : null}
      </View>

      <ConfirmationDialog
        visible={Boolean(pendingDecision)}
        title={pendingDecision ? `${pendingDecision.decision} ${pendingDecision.label}?` : ""}
        message="This records an audited decision in the school accounting system."
        confirmLabel={pendingDecision?.decision === "REJECT" ? t("Reject") : t("Approve")}
        destructive={pendingDecision?.decision === "REJECT"}
        busy={decideM.isPending}
        onCancel={() => setPendingDecision(null)}
        onConfirm={() => {
          if (!pendingDecision) return;
          decideM.mutate(
            { id: pendingDecision.id, decision: pendingDecision.decision },
            {
              onSuccess: () => {
                setPendingDecision(null);
                setNotice({ text: "Expense decision recorded.", tone: "success" });
              },
              onError: (err) => {
                setPendingDecision(null);
                setNotice({
                  text: toConciseErrorMessage(err, "Expense action failed."),
                  tone: "error",
                });
              },
            },
          );
        }}
      />
    </AppScreen>
  );
}
