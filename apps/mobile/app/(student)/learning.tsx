import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ClipboardCheck, FileText } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { HomeworkCard, QuickActionGrid } from "@/components/cards/domain-cards";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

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
  const { colors } = useAppTheme();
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
      header={<AppHeader title={t("Learning")} subtitle="Digital classrooms, homework & quizzes" />}
    >
      <QuickActionGrid
        actions={[
          {
            key: "all-hw",
            label: "All Homework",
            icon: <FileText size={18} color={colors.accent} />,
            onPress: () => router.push("/(student)/homework"),
          },
          {
            key: "quizzes",
            label: "Online Quizzes",
            icon: <ClipboardCheck size={18} color={colors.accent} />,
            onPress: () => router.push("/(student)/quizzes"),
          },
        ]}
      />

      <AppCard title="Enrolled Digital Courses">
        {coursesQuery.isLoading ? (
          <AppSkeleton lines={4} height={36} />
        ) : coursesQuery.isError ? (
          <AppErrorState message="Could not load LMS courses." onRetry={() => void coursesQuery.refetch()} />
        ) : courses.length === 0 ? (
          <AppEmptyState
            title="No active courses yet"
            description="Digital classrooms and study materials published for your section will appear here."
          />
        ) : (
          <View style={{ gap: 10 }}>
            {courses.map((course) => (
              <AppCard
                key={course.id}
                title={course.title}
                subtitle={course.subject?.name ?? "Digital classroom"}
                right={
                  typeof course.progressPercent === "number" ? (
                    <Text style={{ fontSize: 12, fontWeight: "700", color: colors.accent }}>
                      {course.progressPercent}%
                    </Text>
                  ) : undefined
                }
              >
                {course.description ? (
                  <Text numberOfLines={2} style={{ fontSize: 12, color: colors.textSecondary }}>
                    {course.description}
                  </Text>
                ) : null}
                <AppButton
                  label="Open Chapters & Materials"
                  variant="secondary"
                  onPress={() => router.push(`/(student)/courses/${course.id}` as never)}
                  icon={<BookOpen size={15} color={colors.text} />}
                />
              </AppCard>
            ))}
          </View>
        )}
      </AppCard>

      <AppCard title="Recent Assignments">
        {homeworkQuery.isLoading ? (
          <AppSkeleton lines={3} height={42} />
        ) : assignments.length === 0 ? (
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>No assigned homework found.</Text>
        ) : (
          <View style={{ gap: 8 }}>
            {assignments.slice(0, 5).map((item) => (
              <HomeworkCard
                key={item.id}
                title={item.title}
                subjectName={item.subjectName}
                dueDate={item.dueAt ? item.dueAt.slice(0, 10) : null}
                status={item.submissions?.[0]?.status ?? "PENDING"}
                onPress={() => router.push(`/(student)/homework/${item.id}` as never)}
              />
            ))}
          </View>
        )}
      </AppCard>
    </AppScreen>
  );
}
