import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherTasks } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherTasksCenterScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [category, setCategory] = useState("ALL");

  const tasksQ = useTeacherTasks();
  const tasks = useMemo(() => {
    const raw = tasksQ.data?.tasks ?? [];
    if (category === "ALL") return raw;
    return raw.filter((item) => item.category === category);
  }, [tasksQ.data?.tasks, category]);

  return (
    <AppScreen
      refreshing={tasksQ.isRefetching}
      onRefresh={() => void tasksQ.refetch()}
      header={
        <AppHeader
          title={t("Tasks")}
          subtitle={`${tasksQ.data?.totalCount ?? 0} ${t("pending items")}`}
        />
      }
    >
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <PrimaryButton
            label={t("Create Homework")}
            compact
            onPress={() => router.push("/(teacher)/homework-create")}
          />
        </View>
        <View style={{ flex: 1 }}>
          <PrimaryButton
            label={t("Manage Homework")}
            compact
            onPress={() => router.push("/(teacher)/homework")}
          />
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {[
          { key: "ALL", label: t("All") },
          { key: "ATTENDANCE", label: t("Attendance") },
          { key: "HOMEWORK", label: t("Homework") },
          { key: "MARKS", label: t("Marks") },
          { key: "LESSON_PLAN", label: t("Lesson Plans") },
          { key: "LEAVE", label: t("Leave") },
          { key: "MEETING", label: t("PTMs") },
        ].map((f) => (
          <FilterChip
            key={f.key}
            label={f.label}
            selected={category === f.key}
            onPress={() => setCategory(f.key)}
          />
        ))}
      </ScrollView>

      {tasksQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : tasksQ.isError ? (
        <ApiQueryErrorState error={tasksQ.error} onRetry={() => void tasksQ.refetch()} />
      ) : tasks.length === 0 ? (
        <EmptyState
          title={t("All caught up")}
          description={t("No pending teaching tasks match the selected filter.")}
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Pending Work")} />
          <SurfaceGroup>
            {tasks.map((task, idx, arr) => (
              <ListRow
                key={task.id}
                title={task.title}
                subtitle={[task.subtitle, task.dueDate ? `${t("Due")}: ${task.dueDate}` : null]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={task.category.replace(/_/g, " ")}
                    tone={task.priority === "HIGH" ? "warning" : "info"}
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() => router.push(task.route as never)}
              />
            ))}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
