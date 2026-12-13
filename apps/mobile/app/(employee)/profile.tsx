import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi } from "@/api/session-client";
import { AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function EmployeeProfileScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["employee-profile", epoch],
    queryFn: () =>
      mobileApi.get<{
        fullName?: string;
        employeeCode?: string;
        designationName?: string | null;
        departmentName?: string | null;
        shiftName?: string | null;
        workEmail?: string | null;
      }>("/api/v1/school/self-service/employee/profile"),
  });

  const p = query.data;

  return (
    <AppScreen header={<AppHeader title="Employee ID & Profile" showBack />}>
      {query.isLoading ? (
        <AppSkeleton lines={4} height={36} />
      ) : query.isError ? (
        <AppErrorState message="Could not load employee profile." onRetry={() => void query.refetch()} />
      ) : p ? (
        <View style={{ gap: 14 }}>
          <AppCard
            title={p.fullName ?? "Employee"}
            subtitle={`Employee Code: ${p.employeeCode ?? "-"}`}
          >
            <Text style={{ fontSize: 13, color: colors.text }}>
              Designation: {p.designationName ?? "-"}
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary }}>
              Department: {p.departmentName ?? "-"} • Shift: {p.shiftName ?? "-"}
            </Text>
            {p.workEmail ? (
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>Work Email: {p.workEmail}</Text>
            ) : null}
          </AppCard>
          <AppButton
            label="Verify via Staff QR Scanner"
            variant="secondary"
            onPress={() => router.push("/(shared)/scanner")}
          />
          <AppButton
            label={t("My profile") + " Correction Request"}
            variant="outline"
            onPress={() => router.push("/(shared)/requests")}
          />
        </View>
      ) : null}
    </AppScreen>
  );
}
