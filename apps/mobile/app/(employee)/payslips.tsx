import React from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface PayslipItem {
  id: string;
  payslipNumber?: string;
  period?: { code?: string; name?: string; paymentDate?: string | null };
  currency?: string;
  netSalaryMinor?: string | number;
  paymentStatus?: string;
  pdfAvailable?: boolean;
}

export default function EmployeePayslipsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t, formatCurrency } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["employee-payslips", epoch],
    queryFn: ({ signal }) =>
      mobileApi.get<{ payslips?: PayslipItem[] }>(
        "/api/v1/school/self-service/employee/payslips",
        { signal },
      ),
  });

  const payslips = query.data?.payslips ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<ScreenHeader title={t("Payslips")} showBack />}
    >
      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : payslips.length === 0 ? (
        <EmptyState title={t("No published payslips")} />
      ) : (
        <SurfaceGroup>
          {payslips.map((slip, idx) => {
            const label = slip.period?.name ?? slip.payslipNumber ?? t("Salary statement");
            const cur = slip.currency ?? bootstrap?.school.currency ?? "INR";
            const netMinor = Number(slip.netSalaryMinor ?? 0);
            return (
              <ListRow
                key={slip.id}
                title={label}
                subtitle={
                  Number.isFinite(netMinor)
                    ? formatCurrency(netMinor / 100, cur)
                    : t("Confidential")
                }
                leading={<Receipt size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  <StatusIndicator
                    label={slip.paymentStatus ?? "PUBLISHED"}
                    tone="success"
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={idx < payslips.length - 1}
                onPress={() =>
                  router.push({
                    pathname: "/(shared)/document-viewer",
                    params: {
                      title: `Payslip ${label}`.trim(),
                      path: `/api/v1/school/self-service/employee/payslips/${encodeURIComponent(slip.id)}`,
                      mimeType: "application/pdf",
                      sensitive: "1",
                    },
                  })
                }
              />
            );
          })}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
