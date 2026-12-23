import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarOff, Users } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchInput,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface TeacherRow {
  id: string;
  display_name?: string;
  fullName?: string;
  employee_code?: string;
  designation_name?: string;
  subjectsCount?: number;
  classesCount?: number;
  status?: string;
}

interface LeaveTypeRow {
  id: string;
  code: string;
  name: string;
  defaultDays?: number;
  paid?: boolean;
}

interface LeavePolicyRow {
  id: string;
  name: string;
  requiresApproval?: boolean;
}

export default function PrincipalHrTeachersLeaveScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [tab, setTab] = useState<"TEACHERS" | "LEAVE">("TEACHERS");
  const [search, setSearch] = useState("");

  const teachersQ = useQuery({
    queryKey: ["principal-hr-teachers-list", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewEmployees && tab === "TEACHERS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: TeacherRow[]; teachers?: TeacherRow[] } | TeacherRow[]>(
        "/api/v1/school/teachers",
        { signal },
      ),
  });

  const leaveTypesQ = useQuery({
    queryKey: ["principal-hr-leave-types", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewLeaveApprovals && tab === "LEAVE",
    queryFn: ({ signal }) =>
      mobileApi.get<{ leaveTypes?: LeaveTypeRow[]; items?: LeaveTypeRow[] } | LeaveTypeRow[]>(
        "/api/v1/school/leave/types",
        { signal },
      ),
  });

  const leavePoliciesQ = useQuery({
    queryKey: ["principal-hr-leave-policies", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewLeaveApprovals && tab === "LEAVE",
    queryFn: ({ signal }) =>
      mobileApi.get<{ policies?: LeavePolicyRow[]; items?: LeavePolicyRow[] } | LeavePolicyRow[]>(
        "/api/v1/school/leave/policies",
        { signal },
      ),
  });

  const teachers = useMemo(() => {
    const raw = Array.isArray(teachersQ.data)
      ? teachersQ.data
      : teachersQ.data?.items ?? teachersQ.data?.teachers ?? [];
    const term = search.trim().toLowerCase();
    return term
      ? raw.filter((tr) =>
          `${tr.display_name ?? tr.fullName ?? ""} ${tr.employee_code ?? ""}`.toLowerCase().includes(term),
        )
      : raw;
  }, [teachersQ.data, search]);

  const leaveTypes = Array.isArray(leaveTypesQ.data)
    ? leaveTypesQ.data
    : leaveTypesQ.data?.leaveTypes ?? leaveTypesQ.data?.items ?? [];

  const leavePolicies = Array.isArray(leavePoliciesQ.data)
    ? leavePoliciesQ.data
    : leavePoliciesQ.data?.policies ?? leavePoliciesQ.data?.items ?? [];

  if (!caps.canViewEmployees && !caps.canViewLeaveApprovals) {
    return (
      <AppScreen header={<AppHeader title={t("Teachers")} showBack />}>
        <PermissionDeniedState />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={teachersQ.isRefetching || leaveTypesQ.isRefetching}
      onRefresh={() => (tab === "TEACHERS" ? void teachersQ.refetch() : void leaveTypesQ.refetch())}
      header={<AppHeader title="Teachers & Leave Policies" subtitle={t("Principal")} showBack />}
    >
      <LeadershipContextBar />

      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: "TEACHERS", label: t("Teachers") },
          { value: "LEAVE", label: t("Leave Policies") },
        ]}
      />

      {tab === "TEACHERS" ? (
        <View style={{ gap: spacing.md }}>
          <SearchInput value={search} onChangeText={setSearch} placeholder="Search teacher name or code" />
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            <View style={{ flex: 1 }}>
              <AppButton
                label="Teacher Allocation"
                variant="secondary"
                compact
                onPress={() => router.push("/(leadership)/academics/allocations" as never)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AppButton
                label="Teacher Workload"
                variant="outline"
                compact
                onPress={() => router.push("/(leadership)/academics/workload" as never)}
              />
            </View>
          </View>

          {teachersQ.isLoading ? (
            <ListSkeleton rows={5} />
          ) : teachersQ.isError ? (
            <ApiQueryErrorState
              error={teachersQ.error}
              onRetry={() => void teachersQ.refetch()}
              onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
            />
          ) : teachers.length === 0 ? (
            <EmptyState title="No teachers found" />
          ) : (
            <SurfaceGroup>
              {teachers.map((tr, idx, arr) => (
                <ListRow
                  key={tr.id}
                  title={tr.display_name ?? tr.fullName ?? "Teacher"}
                  subtitle={[tr.employee_code, tr.designation_name].filter(Boolean).join(" • ")}
                  leading={<Users size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={<StatusIndicator label={tr.status ?? "ACTIVE"} tone="success" showIcon={false} />}
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() =>
                    router.push({ pathname: "/(leadership)/employees/[id]", params: { id: tr.id } } as never)
                  }
                />
              ))}
            </SurfaceGroup>
          )}
        </View>
      ) : (
        <View style={{ gap: spacing.md }}>
          <AppButton
            label="Review Pending Leave Requests"
            onPress={() => router.push("/(principal)/approvals" as never)}
            icon={<CalendarOff size={16} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
          />

          <SectionHeader title="Configured Leave Types" />
          {leaveTypesQ.isLoading ? (
            <ListSkeleton rows={4} />
          ) : leaveTypes.length === 0 ? (
            <EmptyState title="No leave types configured" />
          ) : (
            <SurfaceGroup>
              {leaveTypes.map((lt, idx, arr) => (
                <ListRow
                  key={lt.id}
                  title={lt.name}
                  subtitle={lt.code}
                  trailing={lt.defaultDays !== undefined ? `${lt.defaultDays} days` : undefined}
                  showDivider={idx < arr.length - 1}
                />
              ))}
            </SurfaceGroup>
          )}

          {leavePolicies.length > 0 ? (
            <View style={{ gap: spacing.xs }}>
              <SectionHeader title="Leave Policies" />
              <SurfaceGroup>
                {leavePolicies.map((lp, idx, arr) => (
                  <ListRow
                    key={lp.id}
                    title={lp.name}
                    subtitle={lp.requiresApproval ? "Requires approval" : "Standard policy"}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
