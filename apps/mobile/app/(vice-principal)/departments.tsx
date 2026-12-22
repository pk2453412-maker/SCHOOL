import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Building2, Layers } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  DirectorySkeleton,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { hasVpPermission, type DepartmentRow } from "@/features/vice-principal/vp-api";
import { useVpLocale } from "@/features/vice-principal/vp-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface OpsCard {
  key: string;
  label: string;
  href: string;
  permission: string;
  status: "AVAILABLE" | "UNAVAILABLE";
  value?: number;
  subtitle?: string;
}

export default function VicePrincipalDepartmentsScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useVpLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();
  const canViewHrDepartments = hasVpPermission(bootstrap, "hr.view", "hr.departments.manage");

  const deptQ = useQuery({
    queryKey: ["vp-departments", schoolId, epoch],
    enabled: canViewHrDepartments && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ departments?: DepartmentRow[] }>("/api/v1/school/departments", { signal }),
  });

  const opsQ = useQuery({
    queryKey: ["vp-ops-overview", schoolId, epoch],
    enabled: caps.canUseOperationsDesk && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ cards?: OpsCard[] }>("/api/v1/school/operations/dashboard", { signal }),
  });

  if (!canViewHrDepartments && !caps.canUseOperationsDesk) {
    return (
      <AppScreen header={<AppHeader title={t("Department Coordination")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const departments = deptQ.data?.departments ?? [];
  const opsCards = (opsQ.data?.cards ?? []).filter((c) => c.status === "AVAILABLE");

  return (
    <AppScreen
      refreshing={deptQ.isRefetching || opsQ.isRefetching}
      onRefresh={() => {
        if (canViewHrDepartments) void deptQ.refetch();
        if (caps.canUseOperationsDesk) void opsQ.refetch();
      }}
      header={<AppHeader title={t("Department Coordination")} showBack />}
    >
      <View style={{ gap: spacing.lg }}>
        {caps.canUseOperationsDesk && opsCards.length > 0 ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t("Campus Operations")}
              actionLabel="Open desks"
              onActionPress={() => router.push("/(leadership)/operations" as never)}
            />
            <SurfaceGroup>
              {opsCards.map((card, idx) => (
                <ListRow
                  key={card.key}
                  title={card.label}
                  subtitle={card.subtitle}
                  leading={<Layers size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    card.value !== undefined ? (
                      <StatusIndicator label={String(card.value)} tone="neutral" showIcon={false} />
                    ) : undefined
                  }
                  showChevron
                  showDivider={idx < opsCards.length - 1}
                  onPress={() =>
                    router.push({
                      pathname: "/(leadership)/operations",
                      params: { desk: card.key === "library" ? "librarian" : card.key === "front_office" ? "reception" : card.key },
                    } as never)
                  }
                />
              ))}
            </SurfaceGroup>
          </View>
        ) : null}

        {canViewHrDepartments ? (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Departments")} />
            {deptQ.isLoading ? (
              <DirectorySkeleton rows={5} />
            ) : deptQ.isError ? (
              <ApiQueryErrorState error={deptQ.error} onRetry={() => void deptQ.refetch()} />
            ) : departments.length === 0 ? (
              <EmptyState title="No departments configured" />
            ) : (
              <SurfaceGroup>
                {departments.map((dept, idx) => (
                  <ListRow
                    key={dept.id}
                    title={dept.name}
                    subtitle={[
                      dept.code,
                      dept.headName ? `Head: ${dept.headName}` : null,
                      typeof dept.employeeCount === "number" ? `${dept.employeeCount} staff` : null,
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                    leading={<Building2 size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={
                      <StatusIndicator
                        label={dept.isActive === false ? "INACTIVE" : "ACTIVE"}
                        tone={dept.isActive === false ? "neutral" : "success"}
                        showIcon={false}
                      />
                    }
                    showDivider={idx < departments.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        ) : null}
      </View>
    </AppScreen>
  );
}
