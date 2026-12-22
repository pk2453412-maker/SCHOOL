import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { FileText, Receipt } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  DashboardSkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  MetricTile,
  PermissionDeniedState,
  SectionHeader,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { formatMinorMoney } from "@/features/accountant/accountant-api";
import { useAppLocale } from "@/localization/i18n";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface FinanceDashboardRes {
  currency: string;
  feesCollectedTodayMinor: string;
  feesCollectedThisMonthMinor: string;
  totalOutstandingMinor: string;
  totalOverdueMinor: string;
  collectionPercentage: number;
}

interface OutstandingRes {
  currency: string;
  totalOutstandingMinor: string;
  items: Array<{
    invoiceId: string;
    invoiceNumber: string;
    studentId: string;
    studentName: string;
    admissionNumber: string;
    outstandingMinor: string;
    daysOverdue: number;
    status: string;
  }>;
}

export default function FinanceDashboardScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, language } = useAppLocale();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const branchId = useAuthStore((s) => s.bootstrap?.branch.currentBranch?.id ?? "ALL");
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const dashQ = useQuery({
    queryKey: ["leadership-finance-dash", schoolId, branchId, epoch],
    queryFn: () => mobileApi.get<FinanceDashboardRes>("/api/v1/school/finance/dashboard"),
    enabled: caps.canViewFinanceDashboard,
  });

  const outQ = useQuery({
    queryKey: ["leadership-finance-outstanding", schoolId, branchId, epoch],
    queryFn: () => mobileApi.get<OutstandingRes>("/api/v1/school/fees/outstanding"),
    enabled: caps.canViewFinanceDashboard,
  });

  if (!caps.canViewFinanceDashboard) {
    return (
      <AppScreen header={<AppHeader title={t("Finance")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const d = dashQ.data;
  const currency = d?.currency ?? "INR";
  const fmtMinor = (val?: string | null) => formatMinorMoney(val, currency, language);
  const outstandingItems = outQ.data?.items ?? [];

  return (
    <AppScreen
      refreshing={dashQ.isRefetching || outQ.isRefetching}
      onRefresh={() => {
        void dashQ.refetch();
        void outQ.refetch();
      }}
      header={<AppHeader title={t("Finance")} showBack />}
    >
      <LeadershipContextBar />

      {dashQ.isLoading ? (
        <DashboardSkeleton />
      ) : dashQ.isError ? (
        <ApiQueryErrorState
          error={dashQ.error}
          onRetry={() => void dashQ.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label="Collected Today"
                value={fmtMinor(d?.feesCollectedTodayMinor)}
                tone="success"
              />
            </View>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label="Collected This Month"
                value={fmtMinor(d?.feesCollectedThisMonthMinor)}
                tone="accent"
              />
            </View>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label={t("Outstanding Fees")}
                value={fmtMinor(d?.totalOutstandingMinor)}
                tone="warning"
              />
            </View>
            <View style={{ flexBasis: "48%", flexGrow: 1 }}>
              <MetricTile
                label="Overdue Balance"
                value={fmtMinor(d?.totalOverdueMinor)}
                hint={`${d?.collectionPercentage ?? 0}% collected`}
              />
            </View>
          </View>

          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            {caps.canCollectFees ? (
              <View style={{ flex: 1 }}>
                <AppButton
                  label={t("Collect Fee")}
                  icon={<Receipt size={16} color="#FFFFFF" strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => router.push("/(leadership)/finance/collect" as never)}
                />
              </View>
            ) : null}
            {caps.canManageExpenses ? (
              <View style={{ flex: 1 }}>
                <AppButton
                  label={t("Expenses")}
                  variant="outline"
                  icon={<FileText size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => router.push("/(leadership)/finance/expenses" as never)}
                />
              </View>
            ) : null}
          </View>

          <AppButton
            label="Financial Reports & Statements"
            variant="outline"
            onPress={() => router.push("/(leadership)/finance/reports" as never)}
          />

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Outstanding Fees")} />
            {outstandingItems.length === 0 ? (
              <EmptyState title="No outstanding student balances" />
            ) : (
              <SurfaceGroup>
                {outstandingItems.slice(0, 15).map((item, idx, arr) => (
                  <ListRow
                    key={item.invoiceId}
                    title={item.studentName}
                    subtitle={`${item.admissionNumber} • ${item.invoiceNumber}${item.daysOverdue > 0 ? ` • ${item.daysOverdue}d overdue` : ""}`}
                    trailing={fmtMinor(item.outstandingMinor)}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({ pathname: "/(leadership)/finance/ledger/[studentId]", params: { studentId: item.studentId } } as never)
                    }
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
