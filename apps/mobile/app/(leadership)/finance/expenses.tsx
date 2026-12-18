import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  ConfirmationDialog,
  DirectorySkeleton,
  EmptyState,
  ListRow,
  PermissionDeniedState,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface ExpenseRow {
  id: string;
  expenseNumber: string;
  description: string;
  amountMinor: string;
  transactionDate: string;
  status: string;
  category?: { name: string } | null;
}

export default function FinanceExpensesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [pendingAction, setPendingAction] = useState<{
    id: string;
    decision: "APPROVE" | "REJECT";
    label: string;
  } | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const q = useQuery({
    queryKey: ["leadership-expenses", schoolId, epoch],
    queryFn: () =>
      mobileApi.get<{ currency: string; expenses: ExpenseRow[] }>("/api/v1/school/finance/expenses"),
    enabled: caps.canManageExpenses,
  });

  const decideM = useMutation({
    mutationFn: (target: NonNullable<typeof pendingAction>) =>
      mobileApi.post(`/api/v1/school/finance/expenses/${target.id}/approve`, {
        decision: target.decision,
      }),
    onSuccess: () => {
      setPendingAction(null);
      setNotice({ text: "Expense decision recorded.", tone: "success" });
      void queryClient.invalidateQueries({ queryKey: ["leadership-expenses"] });
      void queryClient.invalidateQueries({ queryKey: ["leadership-finance-dash"] });
    },
    onError: (err) => {
      setPendingAction(null);
      setNotice({ text: t(toConciseErrorMessage(err, "Expense action failed.")), tone: "error" });
    },
  });

  if (!caps.canManageExpenses) {
    return (
      <AppScreen header={<AppHeader title={t("Expenses")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const currency = q.data?.currency ?? "INR";
  const expenses = q.data?.expenses ?? [];

  return (
    <AppScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={<AppHeader title={t("Expenses")} showBack />}
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      {q.isLoading ? (
        <DirectorySkeleton rows={5} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : expenses.length === 0 ? (
        <EmptyState title="No expenses recorded" />
      ) : (
        <SurfaceGroup>
          {expenses.map((exp, idx) => {
            const canDecide =
              caps.canApproveExpenses &&
              (exp.status === "SUBMITTED" || exp.status === "PENDING_ACCOUNTS_APPROVAL");
            return (
              <ListRow
                key={exp.id}
                title={`${exp.expenseNumber} • ${formatCurrency(Number(exp.amountMinor) / 100, currency)}`}
                subtitle={`${exp.category?.name ?? "Expense"} • ${exp.description}`}
                trailing={
                  canDecide ? (
                    <View style={{ flexDirection: "row", gap: spacing.xs }}>
                      <AppButton
                        label={t("Approve")}
                        compact
                        onPress={() =>
                          setPendingAction({
                            id: exp.id,
                            decision: "APPROVE",
                            label: `Approve expense ${exp.expenseNumber}?`,
                          })
                        }
                      />
                    </View>
                  ) : (
                    <StatusIndicator
                      label={exp.status}
                      tone={exp.status === "APPROVED" || exp.status === "PAID" ? "success" : "neutral"}
                    />
                  )
                }
                showDivider={idx < expenses.length - 1}
              />
            );
          })}
        </SurfaceGroup>
      )}

      <ConfirmationDialog
        visible={Boolean(pendingAction)}
        title="Confirm Expense Decision"
        message={pendingAction?.label ?? ""}
        confirmLabel={pendingAction?.decision === "REJECT" ? t("Reject") : t("Approve")}
        cancelLabel={t("Cancel")}
        busy={decideM.isPending}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => {
          if (pendingAction && !decideM.isPending) decideM.mutate(pendingAction);
        }}
      />
    </AppScreen>
  );
}
