import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { QuizQuestion, QuizTimer } from "@/components/forms/learning-attendance-widgets";
import {
  AppScreen,
  AppText,
  DetailHeader,
  ErrorState,
  ListSkeleton,
  PrimaryButton,
  ProgressIndicator,
  SecondaryButton,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";

interface QuizAttemptSession {
  attemptId: string;
  quizTitle: string;
  instructions?: string | null;
  serverDeadlineAt: string;
  status: string;
  questions: Array<{
    id: string;
    prompt: string;
    options: Array<{ id: string; label: string }>;
    selectedOptionId?: string | null;
  }>;
}

export default function StudentQuizRunnerScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [session, setSession] = useState<QuizAttemptSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [submittedResult, setSubmittedResult] = useState<{
    score?: number | null;
    maxScore?: number | null;
    released: boolean;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const startOrResume = useMutation({
    mutationFn: async () => {
      const res = await mobileApi.post<{ attemptSession: QuizAttemptSession }>(
        `/api/v1/school/lms/quizzes/${id}/start`,
        {},
      );
      return res.attemptSession;
    },
    onSuccess: (attemptSession) => {
      setSession(attemptSession);
      const prefill: Record<string, string> = {};
      for (const q of attemptSession.questions) {
        if (q.selectedOptionId) prefill[q.id] = q.selectedOptionId;
      }
      setAnswers(prefill);
      setActionError(null);
    },
    onError: (err) => {
      setActionError(err instanceof MobileApiError ? err.message : "Could not start quiz.");
    },
  });

  const resultQuery = useQuery({
    queryKey: ["quiz-attempt-result", session?.attemptId],
    queryFn: () =>
      mobileApi.get<{ score?: number | null; maxScore?: number | null; released: boolean }>(
        `/api/v1/school/self-service/student/quizzes/attempts/${session!.attemptId}/result`,
      ),
    enabled: Boolean(session?.attemptId && submittedResult),
  });

  const handleSelectAnswer = async (questionId: string, optionId: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
    if (!session) return;
    try {
      await mobileApi.post(`/api/v1/school/lms/quiz-attempts/${session.attemptId}/autosave`, {
        questionId,
        selectedOptionId: optionId,
      });
    } catch (err) {
      setActionError(err instanceof MobileApiError ? err.message : "Autosave failed.");
    }
  };

  const submitAttempt = useMutation({
    mutationFn: () =>
      mobileApi.post<{ result: { score?: number | null; maxScore?: number | null; released?: boolean } }>(
        `/api/v1/school/lms/quiz-attempts/${session!.attemptId}/submit`,
        {},
      ),
    onSuccess: (res) => {
      setSubmittedResult({
        score: res.result.score ?? null,
        maxScore: res.result.maxScore ?? null,
        released: Boolean(res.result.released),
      });
    },
    onError: (err) => {
      setActionError(err instanceof MobileApiError ? err.message : "Submission rejected.");
    },
  });

  const currentQuestion = session?.questions[currentIdx];

  return (
    <AppScreen
      header={
        <DetailHeader
          title={session?.quizTitle ?? "Quiz"}
          rightAction={
            session && !submittedResult ? (
              <QuizTimer
                serverDeadlineIso={session.serverDeadlineAt}
                onExpired={() => {
                  if (!submitAttempt.isPending && !submittedResult) {
                    submitAttempt.mutate();
                  }
                }}
              />
            ) : undefined
          }
        />
      }
    >
      {actionError ? <ErrorState title={actionError} /> : null}

      {!session ? (
        <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
          <AppText variant="rowTitle">Timed assessment</AppText>
          <AppText variant="meta" tone="secondary">
            Deadline is enforced by the school server once started.
          </AppText>
          <PrimaryButton
            label={startOrResume.isPending ? "Starting..." : "Start / Resume"}
            onPress={() => startOrResume.mutate()}
            loading={startOrResume.isPending}
          />
        </SurfaceGroup>
      ) : submittedResult ? (
        <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
          <AppText variant="sectionTitle">Submitted</AppText>
          {resultQuery.isLoading ? (
            <ListSkeleton rows={2} />
          ) : (
            <AppText variant="body" tabular>
              {resultQuery.data?.released || submittedResult.released
                ? `Score: ${resultQuery.data?.score ?? submittedResult.score ?? 0} / ${resultQuery.data?.maxScore ?? submittedResult.maxScore ?? "–"}`
                : "Submitted. Scores appear once released by your teacher."}
            </AppText>
          )}
          <SecondaryButton label="Back to quizzes" onPress={() => router.back()} />
        </SurfaceGroup>
      ) : currentQuestion ? (
        <View style={{ gap: spacing.lg }}>
          <ProgressIndicator
            label={`Question ${currentIdx + 1} of ${session.questions.length}`}
            value={Math.round(((currentIdx + 1) / session.questions.length) * 100)}
          />
          <QuizQuestion
            index={currentIdx}
            prompt={currentQuestion.prompt}
            options={currentQuestion.options}
            selectedOptionId={answers[currentQuestion.id] ?? null}
            onSelectOption={(optId) => void handleSelectAnswer(currentQuestion.id, optId)}
          />
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <SecondaryButton
                label="Previous"
                disabled={currentIdx === 0}
                onPress={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              />
            </View>
            {currentIdx < session.questions.length - 1 ? (
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label="Next"
                  onPress={() =>
                    setCurrentIdx((i) => Math.min(session.questions.length - 1, i + 1))
                  }
                />
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label={submitAttempt.isPending ? "Submitting..." : "Submit quiz"}
                  onPress={() => submitAttempt.mutate()}
                  loading={submitAttempt.isPending}
                />
              </View>
            )}
          </View>
        </View>
      ) : null}
    </AppScreen>
  );
}
