import React from "react";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";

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
      header={<ScreenHeader title="Quizzes" showBack />}
    >
      {query.isLoading ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <ApiQueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : quizzes.length === 0 ? (
        <EmptyState title="No quizzes published" />
      ) : (
        <SurfaceGroup>
          {quizzes.map((quiz, idx) => {
            const latestAttempt = quiz.attempts?.[0];
            const isSubmitted =
              latestAttempt?.status === "SUBMITTED" || latestAttempt?.status === "GRADED";
            return (
              <ListRow
                key={quiz.id}
                title={quiz.title}
                subtitle={[
                  quiz.subjectName,
                  quiz.durationMinutes ? `${quiz.durationMinutes} min` : null,
                  quiz.dueAt ? `Due ${quiz.dueAt.slice(0, 10)}` : null,
                  typeof latestAttempt?.score === "number" ? `Score ${latestAttempt.score}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                leading={<ClipboardCheck size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                trailing={
                  <StatusIndicator
                    label={isSubmitted ? "Done" : latestAttempt ? "Resume" : "Start"}
                    tone={isSubmitted ? "success" : latestAttempt ? "warning" : "accent"}
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={idx < quizzes.length - 1}
                onPress={() => router.push(`/(student)/quiz/${quiz.id}` as never)}
              />
            );
          })}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
