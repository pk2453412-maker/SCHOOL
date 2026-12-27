import { filterLoans, loanFilters, type LoanFilter } from "@arclivo/portal-core";
import React, { useState } from "react";
import { View } from "react-native";
import { toConciseErrorMessage } from "@/api/session-client";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  SegmentedControl,
  TextInputField,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import {
  useParentLibraryOverview,
  useRenewParentLibraryLoan,
  useSwitchParentChild,
} from "@/features/parent/parent-queries";
import { formatMinorCurrency } from "@/features/parent/parent-widgets";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentLibraryScreen() {
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const { spacing } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;
  const currency = bootstrap?.school.currency ?? "INR";

  const libQ = useParentLibraryOverview(activeChild?.id);
  const renewMutation = useRenewParentLibraryLoan(activeChild?.id);
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const [filter, setFilter] = useState<LoanFilter>("All");
  const [search, setSearch] = useState("");
  const all = libQ.data?.loans ?? [],
    loans = filterLoans(all, filter, search);

  return (
    <AppScreen
      refreshing={libQ.isRefetching}
      onRefresh={activeChild ? () => void libQ.refetch() : undefined}
      header={<ScreenHeader title={t("Library")} subtitle={activeChild?.fullName} showBack />}
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} /> : null}

      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : libQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : libQ.isError ? (
        <ApiQueryErrorState error={libQ.error} onRetry={() => void libQ.refetch()} />
      ) : !libQ.data?.hasMembership ? (
        <EmptyState
          title={t("No active library membership")}
          description={t("Library borrowing records appear once a student library card is active.")}
        />
      ) : all.length === 0 ? (
        <EmptyState title={t("No borrowed books")} />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Borrowed Books & History")} />
          <SegmentedControl
            value={filter}
            onChange={(v) => setFilter(v as LoanFilter)}
            options={loanFilters.map((value) => ({ label: t(value), value }))}
          />
          <TextInputField
            label={t("Search title or barcode")}
            value={search}
            onChangeText={setSearch}
          />
          {!loans.length ? <EmptyState title={t("No matching books")} /> : null}
          <SurfaceGroup>
            {loans.map((loan, idx, arr) => {
              const hasFine = Number(loan.fineQuotedMinor) > 0;
              return (
                <ListRow
                  key={loan.id}
                  title={loan.bookTitle}
                  subtitle={[
                    `${t("Issued")}: ${loan.issuedAt} · ${t("Due")}: ${loan.dueAt}`,
                    loan.returnedAt ? `${t("Returned")}: ${loan.returnedAt}` : null,
                    hasFine
                      ? `${t("Fine")}: ${formatMinorCurrency(loan.fineQuotedMinor, currency, formatCurrency)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join("\n")}
                  trailing={
                    <View style={{ alignItems: "flex-end", gap: 6 }}>
                      <StatusIndicator
                        label={loan.isOverdue ? t("Overdue") : loan.status}
                        tone={
                          loan.isOverdue ? "error" : loan.status === "RETURNED" ? "success" : "info"
                        }
                        showIcon={false}
                      />
                      {loan.canRenew ? (
                        <PrimaryButton
                          label={t("Renew")}
                          compact
                          disabled={renewMutation.isPending}
                          onPress={() =>
                            renewMutation.mutate(loan.id, {
                              onSuccess: () =>
                                setToast({
                                  text: t("Loan renewed successfully."),
                                  tone: "success",
                                }),
                              onError: (err) =>
                                setToast({ text: toConciseErrorMessage(err), tone: "error" }),
                            })
                          }
                        />
                      ) : null}
                    </View>
                  }
                  showDivider={idx < arr.length - 1}
                />
              );
            })}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
