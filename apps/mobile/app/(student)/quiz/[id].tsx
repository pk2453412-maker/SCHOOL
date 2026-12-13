import React, { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { QuizQuestion, QuizTimer } from "@/components/forms/learning-attendance-widgets";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAppTheme } from "@/theme/ThemeProvider";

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
  const { colors } = useAppTheme();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [session, setSession] = useState<QuizAttemptSession | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [submittedResult, setSubmittedResult] = useState<{
    score?: number | null;
    maxScore?: number | null;
    released: boolean;
    message?: string;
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
      setActionError(
        err instanceof MobileApiError ? err.message : "Could not initialize quiz session.",
      );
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
      setActionError(err instanceof MobileApiError ? err.message : "Answer autosave failed.");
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
        message: "Quiz submitted to server.",
      });
    },
    onError: (err) => {
      setActionError(err instanceof MobileApiError ? err.message : "Quiz submission rejected.");
    },
  });

  const currentQuestion = session?.questions[currentIdx];

  return (
    <AppScreen
      header={
        <AppHeader
          title={session?.quizTitle ?? "Online Quiz"}
          subtitle="Server-authoritative deadline"
          showBack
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
      {actionError ? <AppErrorState message={actionError} /> : null}

      {!session ? (
        <AppCard
          title="Ready to Start or Resume?"
          subtitle="Closing or backgrounding the app never resets the authoritative server quiz deadline."
        >
          <AppButton
            label={startOrResume.isPending ? "Connecting to quiz engine..." : "Start / Resume Quiz Attempt"}
            onPress={() => startOrResume.mutate()}
            loading={startOrResume.isPending}
          />
        </AppCard>
      ) : submittedResult ? (
        <AppCard title="Quiz Submitted">
          {resultQuery.isLoading ? (
            <AppSkeleton lines={2} height={24} />
          ) : (
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 15, fontWeight: "700", color: colors.text }}>
                {resultQuery.data?.released || submittedResult.released
                  ? `Score: ${resultQuery.data?.score ?? submittedResult.score ?? 0} / ${resultQuery.data?.maxScore ?? submittedResult.maxScore ?? "-"}`
                  : "Submitted successfully. Official scores and explanations remain locked until release conditions are met."}
              </Text>
              <AppButton label="Back to Quizzes" variant="secondary" onPress={() => router.back()} />
            </View>
          )}
        </AppCard>
      ) : currentQuestion ? (
        <View style={{ gap: 12 }}>
          <Text style={{ fontSize: 12, color: colors.textSecondary, fontWeight: "600" }}>
            Question {currentIdx + 1} of {session.questions.length}
          </Text>
          <QuizQuestion
            index={currentIdx}
            prompt={currentQuestion.prompt}
            options={currentQuestion.options}
            selectedOptionId={answers[currentQuestion.id] ?? null}
            onSelectOption={(optId) => void handleSelectAnswer(currentQuestion.id, optId)}
          />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <AppButton
                label="Previous"
                variant="secondary"
                disabled={currentIdx === 0}
                onPress={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              />
            </View>
            {currentIdx < session.questions.length - 1 ? (
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Next"
                  onPress={() =>
                    setCurrentIdx((i) => Math.min(session.questions.length - 1, i + 1))
                  }
                />
              </View>
            ) : (
              <View style={{ flex: 1 }}>
                <AppButton
                  label={submitAttempt.isPending ? "Submitting..." : "Submit Quiz"}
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
