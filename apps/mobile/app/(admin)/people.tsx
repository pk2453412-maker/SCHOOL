import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppCard, AppHeader, AppInput, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

export default function AdminPeopleScreen() {
  const { colors, radius } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"STUDENTS" | "EMPLOYEES">("STUDENTS");
  const [search, setSearch] = useState("");

  const studentsQ = useQuery({
    queryKey: ["admin-students-directory", search, epoch],
    queryFn: () =>
      mobileApi.get<{
        items?: Array<{ id: string; fullName: string; admissionNumber?: string; className?: string | null; status?: string }>;
        students?: Array<{ id: string; fullName: string; admissionNumber?: string; className?: string | null; status?: string }>;
      }>(buildQueryPath("/api/v1/school/students", { search: search.trim() || undefined, pageSize: 25 })),
    enabled: tab === "STUDENTS",
  });

  const employeesQ = useQuery({
    queryKey: ["admin-employees-directory", search, epoch],
    queryFn: () =>
      mobileApi.get<{
        items?: Array<{ id: string; fullName: string; employeeCode?: string; designationName?: string | null; status?: string }>;
        employees?: Array<{ id: string; fullName: string; employeeCode?: string; designationName?: string | null; status?: string }>;
      }>(buildQueryPath("/api/v1/school/employees", { search: search.trim() || undefined, pageSize: 25 })),
    enabled: tab === "EMPLOYEES",
  });

  const activeQuery = tab === "STUDENTS" ? studentsQ : employeesQ;
  const students = studentsQ.data?.items ?? studentsQ.data?.students ?? [];
  const employees = employeesQ.data?.items ?? employeesQ.data?.employees ?? [];

  return (
    <AppScreen
      refreshing={activeQuery.isRefetching}
      onRefresh={() => void activeQuery.refetch()}
      header={<AppHeader title={t("People")} subtitle="Authorized school directory" />}
    >
      <View style={{ flexDirection: "row", gap: 8 }}>
        {(["STUDENTS", "EMPLOYEES"] as const).map((kind) => {
          const active = tab === kind;
          return (
            <Pressable
              key={kind}
              onPress={() => setTab(kind)}
              style={{
                borderWidth: 1,
                borderColor: active ? colors.accent : colors.border,
                backgroundColor: active ? colors.accentSoft : colors.card,
                borderRadius: radius.pill,
                paddingHorizontal: 14,
                paddingVertical: 7,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: active ? colors.accent : colors.text }}>
                {kind}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <AppInput
        value={search}
        onChangeText={setSearch}
        placeholder={`Search ${tab.toLowerCase()} by name or ID...`}
      />

      {activeQuery.isLoading ? (
        <AppSkeleton lines={5} height={46} />
      ) : activeQuery.isError ? (
        <AppErrorState
          message={
            activeQuery.error instanceof Error
              ? activeQuery.error.message
              : "Permission or network error loading directory."
          }
          onRetry={() => void activeQuery.refetch()}
        />
      ) : tab === "STUDENTS" ? (
        students.length === 0 ? (
          <AppEmptyState title="No matching students" description="Try another search filter." />
        ) : (
          students.map((st) => (
            <AppCard
              key={st.id}
              title={st.fullName}
              subtitle={[st.admissionNumber, st.className, st.status].filter(Boolean).join(" • ")}
            >
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                Tenant-isolated student record
              </Text>
            </AppCard>
          ))
        )
      ) : employees.length === 0 ? (
        <AppEmptyState title="No matching employees" description="Try another search filter." />
      ) : (
        employees.map((emp) => (
          <AppCard
            key={emp.id}
            title={emp.fullName}
            subtitle={[emp.employeeCode, emp.designationName, emp.status].filter(Boolean).join(" • ")}
          >
            <Text style={{ fontSize: 11, color: colors.textSecondary }}>
              Salary fields remain protected unless payroll-authorized.
            </Text>
          </AppCard>
        ))
      )}
    </AppScreen>
  );
}
