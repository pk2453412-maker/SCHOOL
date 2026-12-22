import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { UserPlus } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  Avatar,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  SearchInput,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useHrEmployees } from "@/features/hr/hr-api";
import { useHrLocale } from "@/features/hr/hr-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";

type StaffFilter = "ALL" | "TEACHING" | "NON_TEACHING" | "ACTIVE" | "ONBOARDING";

export default function HrEmployeesScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useHrLocale();

  const [filter, setFilter] = useState<StaffFilter>("ALL");
  const [search, setSearch] = useState("");

  const empQ = useHrEmployees({
    search,
    isTeacher: filter === "TEACHING",
    categoryKey: filter === "NON_TEACHING" ? "NON_TEACHING" : undefined,
    status: filter === "ACTIVE" ? "ACTIVE" : filter === "ONBOARDING" ? "ONBOARDING" : undefined,
    page: 0,
    pageSize: 40,
  });

  const rows = empQ.data?.items ?? [];
  const total = empQ.data?.total ?? rows.length;

  return (
    <AppScreen
      refreshing={empQ.isRefetching}
      onRefresh={() => void empQ.refetch()}
      header={
        <AppHeader
          title={t("Employees")}
          subtitle={t("Employee Directory")}
          rightAction={
            <AppButton
              label={t("Add Employee")}
              compact
              icon={<UserPlus size={14} color="#FFFFFF" strokeWidth={ICON_STROKE_WIDTH} />}
              onPress={() => router.push("/(hr)/add-employee" as never)}
            />
          }
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        <SearchInput
          value={search}
          onChangeText={setSearch}
          placeholder={t("Search by name, code, or email")}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.xs }}
        >
          {(
            [
              ["ALL", "All"],
              ["TEACHING", "Teaching"],
              ["NON_TEACHING", "Non-Teaching"],
              ["ACTIVE", "Active"],
              ["ONBOARDING", "Onboarding"],
            ] as const
          ).map(([key, label]) => (
            <FilterChip
              key={key}
              label={t(label)}
              selected={filter === key}
              onPress={() => setFilter(key)}
            />
          ))}
        </ScrollView>

        <SectionHeader
          title={`${t("Employees")} (${total})`}
          actionLabel={t("Departments")}
          onActionPress={() => router.push("/(hr)/departments" as never)}
        />

        {empQ.isLoading ? (
          <DirectorySkeleton rows={6} />
        ) : empQ.isError ? (
          <ApiQueryErrorState
            error={empQ.error}
            onRetry={() => void empQ.refetch()}
            onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
          />
        ) : rows.length === 0 ? (
          <EmptyState title={t("No employees found")} />
        ) : (
          <SurfaceGroup>
            {rows.map((emp, idx, arr) => {
              const name =
                emp.display_name ||
                [emp.first_name, emp.last_name].filter(Boolean).join(" ") ||
                "Employee";
              return (
                <ListRow
                  key={emp.id}
                  leading={<Avatar name={name} size={38} />}
                  title={name}
                  subtitle={[
                    emp.employee_code,
                    emp.designation_name ?? emp.category_key,
                    emp.department_name,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  trailing={
                    <StatusIndicator
                      label={emp.status ?? "ACTIVE"}
                      tone={
                        emp.status === "ACTIVE"
                          ? "success"
                          : emp.status === "ONBOARDING"
                            ? "warning"
                            : "neutral"
                      }
                      showIcon={false}
                    />
                  }
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() =>
                    router.push({
                      pathname: "/(leadership)/employees/[id]",
                      params: { id: emp.id },
                    } as never)
                  }
                />
              );
            })}
          </SurfaceGroup>
        )}
      </View>
    </AppScreen>
  );
}
