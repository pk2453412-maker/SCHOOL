import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ClipboardCheck, FileText } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface CourseItem {
  id: string;
  title: string;
  description?: string | null;
  subject?: { name?: string | null } | null;
  progressPercent?: number;
}

interface HomeworkItem {
  id: string;
  title: string;
  subjectName?: string | null;
  dueAt?: string | null;
  submissions?: Array<{ status: string }>;
}

export default function StudentLearningScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const coursesQuery = useQuery({
    queryKey: ["student-courses", epoch],
    queryFn: () => mobileApi.get<{ courses?: CourseItem[]; items?: CourseItem[] }>("/api/v1/school/lms/courses"),
  });

  const homeworkQuery = useQuery({
    queryKey: ["student-homework-preview", epoch],
    queryFn: () => mobileApi.get<{ assignments?: HomeworkItem[]; items?: HomeworkItem[] }>("/api/v1/school/self-service/student/homework"),
  });

  const courses = coursesQuery.data?.courses ?? coursesQuery.data?.items ?? [];
  const assignments = homeworkQuery.data?.assignments ?? homeworkQuery.data?.items ?? [];

  return (
    <AppScreen
      refreshing={coursesQuery.isRefetching || homeworkQuery.isRefetching}
      onRefresh={() => {
        void coursesQuery.refetch();
        void homeworkQuery.refetch();
      }}
      header={<ScreenHeader title={t("Classes")} />}
    >
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <SecondaryButton
            label={t("Homework")}
            compact
            onPress={() => router.push("/(student)/homework")}
            icon={<FileText size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
        <View style={{ flex: 1 }}>
          <SecondaryButton
            label="Quizzes"
            compact
            onPress={() => router.push("/(student)/quizzes")}
            icon={<ClipboardCheck size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
          />
        </View>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Enrolled courses" />
        {coursesQuery.isLoading ? (
          <ListSkeleton rows={4} />
        ) : coursesQuery.isError ? (
          <ApiQueryErrorState error={coursesQuery.error} onRetry={() => void coursesQuery.refetch()} />
        ) : courses.length === 0 ? (
          <EmptyState title="No active courses yet" />
        ) : (
          <SurfaceGroup>
            {courses.map((course, idx) => (
              <ListRow
                key={course.id}
                title={course.title}
                subtitle={[course.subject?.name, course.description].filter(Boolean).join(" · ")}
                leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  typeof course.progressPercent === "number" ? (
                    <StatusIndicator label={`${course.progressPercent}%`} tone="accent" showIcon={false} />
                  ) : undefined
                }
                showChevron
                showDivider={idx < courses.length - 1}
                onPress={() => router.push(`/(student)/courses/${course.id}` as never)}
              />
            ))}
          </SurfaceGroup>
        )}
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader
          title="Recent assignments"
          actionLabel={assignments.length > 0 ? "All" : undefined}
          onActionPress={() => router.push("/(student)/homework")}
        />
        {homeworkQuery.isLoading ? (
          <ListSkeleton rows={3} />
        ) : assignments.length === 0 ? (
          <EmptyState title="No assignments posted" />
        ) : (
          <SurfaceGroup>
            {assignments.slice(0, 5).map((item, idx) => {
              const status = item.submissions?.[0]?.status ?? "PENDING";
              return (
                <ListRow
                  key={item.id}
                  title={item.title}
                  subtitle={[item.subjectName, item.dueAt ? `Due ${item.dueAt.slice(0, 10)}` : null]
                    .filter(Boolean)
                    .join(" · ")}
                  trailing={
                    <StatusIndicator
                      label={status}
                      tone={status === "SUBMITTED" || status === "GRADED" ? "success" : "warning"}
                      showIcon={false}
                    />
                  }
                  showChevron
                  showDivider={idx < Math.min(assignments.length, 5) - 1}
                  onPress={() => router.push(`/(student)/homework/${item.id}` as never)}
                />
              );
            })}
          </SurfaceGroup>
        )}
      </View>
    </AppScreen>
  );
}
