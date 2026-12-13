import React from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

interface QuizListItem {
  id: string;
  title: string;
  subjectName?: string | null;
  durationMinutes?: number | null;
  dueAt?: string | null;
  attempts?: Array<{ id: string; status: string; score?: number | null }>;
}

export default function StudentQuizzesScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const query = useQuery({
    queryKey: ["student-quizzes", epoch],
    queryFn: () =>
      mobileApi.get<{ quizzes?: QuizListItem[]; items?: QuizListItem[] }>(
        "/api/v1/school/self-service/student/quizzes",
      ),
  });

  const quizzes = query.data?.quizzes ?? query.data?.items ?? [];

  return (
    <AppScreen
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
      header={<AppHeader title="Online Quizzes" subtitle="Server-enforced timing & answers" showBack />}
    >
      {query.isLoading ? (
        <AppSkeleton lines={4} height={46} />
      ) : query.isError ? (
        <AppErrorState message="Could not load quizzes." onRetry={() => void query.refetch()} />
      ) : quizzes.length === 0 ? (
        <AppEmptyState
          title="No quizzes published"
          description="Active classroom quizzes for your enrolled batch will appear here."
        />
      ) : (
        quizzes.map((quiz) => {
          const latestAttempt = quiz.attempts?.[0];
          const isSubmitted = latestAttempt?.status === "SUBMITTED" || latestAttempt?.status === "GRADED";
          return (
            <AppCard
              key={quiz.id}
              title={quiz.title}
              subtitle={[
                quiz.subjectName,
                quiz.durationMinutes ? `${quiz.durationMinutes} min` : null,
                quiz.dueAt ? `Closes ${quiz.dueAt.slice(0, 10)}` : null,
              ]
                .filter(Boolean)
                .join(" • ")}
            >
              <View style={{ gap: 8 }}>
                {latestAttempt ? (
                  <Text style={{ fontSize: 12, fontWeight: "600", color: colors.textSecondary }}>
                    Attempt status: {latestAttempt.status}
                    {typeof latestAttempt.score === "number" ? ` • Score: ${latestAttempt.score}` : ""}
                  </Text>
                ) : null}
                <AppButton
                  label={isSubmitted ? "View Published Result" : latestAttempt ? "Resume Timed Attempt" : "Start Quiz"}
                  variant={isSubmitted ? "secondary" : "primary"}
                  onPress={() => router.push(`/(student)/quiz/${quiz.id}` as never)}
                  icon={
                    <ClipboardCheck
                      size={16}
                      color={isSubmitted ? colors.text : colors.accentForeground}
                    />
                  }
                />
              </View>
            </AppCard>
          );
        })
      )}
    </AppScreen>
  );
}
