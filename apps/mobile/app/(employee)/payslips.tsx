import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface PayslipItem {
  id: string;
  monthLabel?: string;
  payPeriodLabel?: string;
  netPayDecimal?: string;
  paymentStatus?: string;
  publishedAt?: string | null;
}

export default function EmployeePayslipsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["employee-payslips", epoch],
    queryFn: () =>
      mobileApi.get<{ payslips?: PayslipItem[]; items?: PayslipItem[] }>(
        "/api/v1/school/self-service/employee/payslips",
      ),
  });

  const payslips = query.data?.payslips ?? query.data?.items ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={
        <AppHeader
          title={t("Payslips")}
          subtitle="Private personal salary records only"
          showBack
        />
      }
    >
      {query.isLoading ? (
        <AppSkeleton lines={4} height={46} />
      ) : query.isError ? (
        <AppErrorState message="Could not load published payslips." onRetry={() => void query.refetch()} />
      ) : payslips.length === 0 ? (
        <AppEmptyState
          title="No published payslips"
          description="Your monthly salary statements appear here once finalized and published by payroll."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {payslips.map((slip) => (
            <AppCard
              key={slip.id}
              title={slip.payPeriodLabel ?? slip.monthLabel ?? "Salary Statement"}
              subtitle={`Net Pay: ${
                slip.netPayDecimal
                  ? formatCurrency(Number(slip.netPayDecimal), bootstrap?.school.currency)
                  : "Confidential"
              } • ${slip.paymentStatus ?? "PUBLISHED"}`}
            >
              <AppButton
                label="View Private Payslip"
                variant="secondary"
                onPress={() =>
                  router.push({
                    pathname: "/(shared)/document-viewer",
                    params: {
                      title: `Payslip ${slip.payPeriodLabel ?? slip.monthLabel ?? ""}`.trim(),
                      path: `/api/v1/school/self-service/employee/payslips/${slip.id}`,
                      mimeType: "application/pdf",
                      sensitive: "1",
                    },
                  })
                }
                icon={<Receipt size={15} color={colors.accent} />}
              />
            </AppCard>
          ))}
        </View>
      )}
    </AppScreen>
  );
}
