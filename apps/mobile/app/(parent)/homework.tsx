import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useParentHomeworkList, useSwitchParentChild } from "@/features/parent/parent-queries";
import { useAuthStore } from "@/stores/auth.store";

type HomeworkFilter = "ALL" | "DUE_TODAY" | "UPCOMING" | "OVERDUE" | "SUBMITTED" | "REVIEWED";

export default function ParentHomeworkListScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;
  const canAccess = Boolean(activeChild?.can_access_academics);

  const [filter, setFilter] = useState<HomeworkFilter>("ALL");
  const hwQ = useParentHomeworkList(activeChild?.id, canAccess);
  const todayIso = new Date().toISOString().slice(0, 10);

  const items = useMemo(() => {
    const raw = hwQ.data ?? [];
    return raw.filter((item) => {
      const sub = item.submissions?.[0];
      const subStatus = sub?.status ?? "DRAFT";
      const isReviewed = Boolean(sub?.grade?.isFeedbackPublished) || subStatus === "GRADED";
      const isSubmitted = subStatus !== "DRAFT" && subStatus !== "RETURNED";
      const dueDateStr = item.dueAt ? item.dueAt.slice(0, 10) : "";

      switch (filter) {
        case "REVIEWED":
          return isReviewed;
        case "SUBMITTED":
          return isSubmitted;
        case "DUE_TODAY":
          return !isSubmitted && dueDateStr === todayIso;
        case "OVERDUE":
          return !isSubmitted && Boolean(dueDateStr) && dueDateStr < todayIso;
        case "UPCOMING":
          return !isSubmitted && (!dueDateStr || dueDateStr > todayIso);
        default:
          return true;
      }
    });
  }, [hwQ.data, filter, todayIso]);

  return (
    <AppScreen
      refreshing={hwQ.isRefetching}
      onRefresh={() => void hwQ.refetch()}
      header={<ScreenHeader title={t("Homework")} subtitle={activeChild?.fullName} showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : !canAccess ? (
        <PermissionDeniedState message={t("Academic access is disabled for this child.")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
            {(
              [
                { key: "ALL", label: t("All") },
                { key: "DUE_TODAY", label: t("Due Today") },
                { key: "UPCOMING", label: t("Upcoming") },
                { key: "OVERDUE", label: t("Overdue") },
                { key: "SUBMITTED", label: t("Submitted") },
                { key: "REVIEWED", label: t("Reviewed") },
              ] as const
            ).map((opt) => (
              <FilterChip
                key={opt.key}
                label={opt.label}
                selected={filter === opt.key}
                onPress={() => setFilter(opt.key)}
              />
            ))}
          </ScrollView>

          {hwQ.isLoading ? (
            <ListSkeleton rows={5} />
          ) : hwQ.isError ? (
            <ApiQueryErrorState error={hwQ.error} onRetry={() => void hwQ.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState title={t("No matching homework")} description={t("Try selecting another filter.")} />
          ) : (
            <SurfaceGroup>
              {items.map((item, idx, arr) => {
                const sub = item.submissions?.[0];
                const subStatus = sub?.status ?? "PENDING";
                const dueDate = item.dueAt ? item.dueAt.slice(0, 10) : "—";
                const publishedScore =
                  sub?.grade?.isFeedbackPublished && sub.grade.obtainedMarks !== null && sub.grade.obtainedMarks !== undefined
                    ? `${sub.grade.obtainedMarks}`
                    : null;

                return (
                  <ListRow
                    key={item.id}
                    title={item.title}
                    subtitle={[
                      item.subject?.name,
                      item.createdByEmployee?.displayName,
                      `${t("Due")}: ${dueDate}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <StatusIndicator
                        label={publishedScore ? `${publishedScore} pts` : t(subStatus.replace(/_/g, " "))}
                        tone={
                          sub?.grade?.isFeedbackPublished || subStatus === "GRADED"
                            ? "success"
                            : subStatus === "SUBMITTED" || subStatus === "RESUBMITTED"
                              ? "accent"
                              : subStatus === "RETURNED" || (dueDate < todayIso && subStatus === "PENDING")
                                ? "error"
                                : "warning"
                        }
                        showIcon={false}
                      />
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(parent)/homework/[id]",
                        params: { id: item.id },
                      })
                    }
                  />
                );
              })}
            </SurfaceGroup>
          )}
        </View>
      )}
    </AppScreen>
  );
}
