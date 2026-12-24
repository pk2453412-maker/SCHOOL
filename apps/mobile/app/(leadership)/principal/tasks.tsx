import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ClipboardList } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  StatusIndicator,
} from "@/design-system";
import { usePrincipalTheme } from "@/features/principal/PrincipalTheme";
import {
  PrincipalHeader,
  PrincipalScreen,
  PrincipalSectionCard,
  PrincipalSectionHeader,
} from "@/features/principal/PrincipalUi";
import { usePrincipalLocale } from "@/features/principal/principal-locale";
import { getFallbackRouteForUnauthenticated } from "@/navigation/guards";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface TaskItem {
  id: string;
  category: string;
  title: string;
  description: string;
  priority: string;
  actionHref: string;
  actionLabel: string;
  createdAt?: string | null;
}

function mapActionHrefToNative(href: string): string {
  if (href.includes("/admissions")) return "/(leadership)/admissions";
  if (href.includes("/cms/notices")) return "/(leadership)/notices";
  if (href.includes("/website")) return "/(leadership)/principal/website-cms";
  if (href.includes("/support")) return "/(leadership)/support";
  if (href.includes("/leave") || href.includes("/approvals")) return "/(principal)/approvals";
  if (href.includes("/attendance/corrections")) return "/(leadership)/principal/attendance-ops";
  if (href.includes("/examinations")) return "/(leadership)/principal/exams-center";
  if (href.includes("/setup")) return "/(leadership)/principal/setup";
  if (href.includes("/lesson-plans")) return "/(leadership)/academics/homework-plans";
  return "/(principal)/approvals";
}

export default function PrincipalTasksScreen() {
  const router = useRouter();
  const { colors, spacing } = usePrincipalTheme();
  const { t } = usePrincipalLocale();
  const caps = useMobileCapabilities();
  const schoolId = useAuthStore((s) => s.bootstrap?.school.id);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const q = useQuery({
    queryKey: ["principal-tasks", schoolId, epoch],
    enabled: Boolean(schoolId) && caps.canViewTasks,
    queryFn: ({ signal }) =>
      mobileApi.get<{ items?: TaskItem[]; plannedWorkflows?: Array<{ label: string; description?: string }> }>(
        "/api/v1/school/tasks",
        { signal },
      ),
  });

  const categories = useMemo(() => {
    const set = new Set((q.data?.items ?? []).map((item) => item.category));
    return ["ALL", ...Array.from(set)];
  }, [q.data?.items]);

  const items = useMemo(() => {
    const raw = q.data?.items ?? [];
    if (categoryFilter === "ALL") return raw;
    return raw.filter((it) => it.category === categoryFilter);
  }, [q.data?.items, categoryFilter]);

  if (!caps.canViewTasks) {
    return (
      <PrincipalScreen header={<PrincipalHeader title={t("My Tasks")} showBack />}>
        <PermissionDeniedState />
      </PrincipalScreen>
    );
  }

  return (
    <PrincipalScreen
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      header={
        <PrincipalHeader
          title={t("My Tasks")}
          subtitle={t("Principal")}
          badgeText={items.length > 0 ? String(items.length) : undefined}
          showBack
        />
      }
    >
      <LeadershipContextBar />

      {categories.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          {categories.map((cat) => (
            <FilterChip
              key={cat}
              label={cat === "ALL" ? "All" : cat.replace(/_/g, " ")}
              selected={categoryFilter === cat}
              onPress={() => setCategoryFilter(cat)}
            />
          ))}
        </ScrollView>
      ) : null}

      {q.isLoading ? (
        <ListSkeleton rows={5} />
      ) : q.isError ? (
        <ApiQueryErrorState
          error={q.error}
          onRetry={() => void q.refetch()}
          onSignIn={() => router.replace(getFallbackRouteForUnauthenticated())}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={t("All caught up")}
          description="No pending tasks across admissions, approvals, LMS, or setup."
        />
      ) : (
        <PrincipalSectionCard>
          {items.map((item, idx, arr) => (
            <ListRow
              key={item.id}
              title={item.title}
              subtitle={`${item.category.replace(/_/g, " ")} • ${item.description}`}
              leading={
                <ClipboardList
                  size={17}
                  color={item.priority === "HIGH" ? colors.warning : colors.primary}
                  strokeWidth={ICON_STROKE_WIDTH}
                />
              }
              trailing={
                <StatusIndicator
                  label={item.priority === "HIGH" ? "Priority" : "Open"}
                  tone={item.priority === "HIGH" ? "warning" : "info"}
                  showIcon={false}
                />
              }
              showChevron
              showDivider={idx < arr.length - 1}
              onPress={() => router.push(mapActionHrefToNative(item.actionHref) as never)}
            />
          ))}
        </PrincipalSectionCard>
      )}

      {(q.data?.plannedWorkflows?.length ?? 0) > 0 ? (
        <View style={{ gap: spacing.xs }}>
          <PrincipalSectionHeader title="Quick Workspace Check" />
          <PrincipalSectionCard>
            {q.data!.plannedWorkflows!.slice(0, 5).map((pw, idx, arr) => (
              <ListRow
                key={`${pw.label}-${idx}`}
                title={pw.label}
                subtitle={pw.description}
                leading={<CheckCircle2 size={16} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                showDivider={idx < arr.length - 1}
              />
            ))}
          </PrincipalSectionCard>
        </View>
      ) : null}

      <AppButton
        label="Open Approvals Inbox"
        variant="secondary"
        onPress={() => router.push("/(principal)/approvals" as never)}
      />
    </PrincipalScreen>
  );
}
