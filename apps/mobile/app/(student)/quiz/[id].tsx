import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import {
  AppScreen,
  AppText,
  BaseButton,
  ConfirmationDialog,
  DashboardSkeleton,
  EmptyState,
  ErrorState,
  FilterChip,
  MetricTile,
  NetworkStatusBanner,
  PrimaryButton,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { QuizQuestion, QuizTimer } from "@/components/forms/learning-attendance-widgets";
import { studentKeys, useStudentQuizzes } from "@/features/student/student-queries";

interface QuizAttemptQuestion {
  attemptQuestionId: string;
  questionType: string;
  promptText: string;
  marksHundredths: number;
  displayOrder: number;
  options: Array<{ id: string; optionText: string }>;
}

interface QuizSessionPayload {
  attemptId: string;
  quizTitle: string;
  startedAtIso: string;
  deadlineAtIso: string;
  serverNowIso: string;
  questions: QuizAttemptQuestion[];
  savedAnswers: Array<{
    attemptQuestionId: string;
    answerPayloadJson: { selectedOptionIds?: string[]; textResponse?: string };
  }>;
}

interface QuizResultPayload {
  attemptId: string;
  status: string;
  answersRevealed: boolean;
  result: {
    totalMarks: number | string;
    maxMarks: number | string;
    percentage: number | string;
    passed: boolean;
    resultPublished: boolean;
  } | null;
}

export default function StudentQuizRunnerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const caps = useMobileCapabilities();
  const qc = useQueryClient();

  const quizzes = useStudentQuizzes();
  const quiz = useMemo(() => (quizzes.data ?? []).find((q) => q.id === id) ?? null, [quizzes.data, id]);

  const [session, setSession] = useState<QuizSessionPayload | null>(null);
  const [selectedMap, setSelectedMap] = useState<Record<string, string[]>>({});
  const [textMap, setTextMap] = useState<Record<string, string>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resultView, setResultView] = useState<QuizResultPayload | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const latestAttempt = quiz?.attempts[0] ?? null;

  const startAttempt = useMutation({
    mutationFn: () =>
      mobileApi.post<{ attemptSession: QuizSessionPayload }>(
        MOBILE_ENDPOINTS.studentQuizStart(id ?? ""),
        {},
      ),
    onSuccess: (res) => {
      const s = res.attemptSession;
      setSession(s);
      const nextSelected: Record<string, string[]> = {};
      const nextText: Record<string, string> = {};
      for (const ans of s.savedAnswers ?? []) {
        if (ans.answerPayloadJson?.selectedOptionIds) {
          nextSelected[ans.attemptQuestionId] = ans.answerPayloadJson.selectedOptionIds;
        }
        if (ans.answerPayloadJson?.textResponse) {
          nextText[ans.attemptQuestionId] = ans.answerPayloadJson.textResponse;
        }
      }
      setSelectedMap(nextSelected);
      setTextMap(nextText);
      setErrMsg(null);
    },
    onError: (e) => setErrMsg(toConciseErrorMessage(e)),
  });

  const autosave = useMutation({
    mutationFn: ({
      attemptId,
      attemptQuestionId,
      selectedOptionIds,
      textResponse,
    }: {
      attemptId: string;
      attemptQuestionId: string;
      selectedOptionIds: string[];
      textResponse?: string;
    }) =>
      mobileApi.post(MOBILE_ENDPOINTS.studentQuizAutosave(attemptId), {
        attemptQuestionId,
        selectedOptionIds,
        ...(textResponse !== undefined ? { textResponse } : {}),
      }),
  });

  const submitAttempt = useMutation({
    mutationFn: (attemptId: string) =>
      mobileApi.post<{ result: { attemptId: string; status: string; resultPublished: boolean } }>(
        MOBILE_ENDPOINTS.studentQuizSubmit(attemptId),
        {},
      ),
    onSuccess: async (res) => {
      setSession(null);
      setConfirmOpen(false);
      await qc.invalidateQueries({ queryKey: studentKeys.quizzes() });
      const fetched = await mobileApi
        .get<{ quizResult: QuizResultPayload }>(MOBILE_ENDPOINTS.studentQuizResult(res.result.attemptId))
        .catch(() => null);
      if (fetched) {
        setResultView(fetched.quizResult);
      } else {
        setResultView({
          attemptId: res.result.attemptId,
          status: res.result.status,
          answersRevealed: false,
          result: null,
        });
      }
    },
    onError: (e) => {
      setConfirmOpen(false);
      setErrMsg(toConciseErrorMessage(e));
    },
  });

  // Load published result automatically if attempt is already submitted
  useEffect(() => {
    if (!latestAttempt || session || resultView) return;
    if (latestAttempt.status === "SUBMITTED" || latestAttempt.status === "GRADED") {
      void mobileApi
        .get<{ quizResult: QuizResultPayload }>(MOBILE_ENDPOINTS.studentQuizResult(latestAttempt.id))
        .then((res) => setResultView(res.quizResult))
        .catch(() => undefined);
    }
  }, [latestAttempt, session, resultView]);

  const activeQuestion = session?.questions[currentIdx] ?? null;

  return (
    <AppScreen
      refreshing={quizzes.isRefetching}
      onRefresh={() => void quizzes.refetch()}
      banner={<NetworkStatusBanner />}
      header={
        <ScreenHeader
          title={session?.quizTitle ?? quiz?.title ?? t("Online Quizzes")}
          subtitle={quiz ? `${quiz.subject.name} · ${quiz.durationMinutes} min` : undefined}
          showBack
        />
      }
    >
      {quizzes.isLoading ? (
        <DashboardSkeleton />
      ) : quizzes.error ? (
        <ErrorState message={toConciseErrorMessage(quizzes.error)} onRetry={() => void quizzes.refetch()} />
      ) : resultView ? (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
            <StatusIndicator
              label={resultView.result?.resultPublished ? t("Published Marks") : "Submitted · Pending publication"}
              tone={resultView.result?.resultPublished ? "success" : "info"}
            />
            {resultView.result && resultView.result.resultPublished ? (
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <MetricTile
                  label={t("Marks")}
                  value={`${resultView.result.totalMarks}/${resultView.result.maxMarks}`}
                  tone="primary"
                />
                <MetricTile
                  label="Percentage"
                  value={`${Math.round(Number(resultView.result.percentage))}%`}
                  tone={resultView.result.passed ? "success" : "warning"}
                />
              </View>
            ) : (
              <AppText variant="body" tone="secondary">
                Your assessment was submitted successfully. Correct answers and scores are hidden until published by your teacher.
              </AppText>
            )}
          </SurfaceGroup>
          <BaseButton label={t("Online Quizzes")} variant="outline" onPress={() => router.back()} />
        </View>
      ) : session && activeQuestion ? (
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <AppText variant="meta" tone="secondary" tabular>
              Q {currentIdx + 1} / {session.questions.length}
            </AppText>
            <QuizTimer
              serverDeadlineIso={session.deadlineAtIso}
              onExpired={() => {
                if (!submitAttempt.isPending) {
                  submitAttempt.mutate(session.attemptId);
                }
              }}
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {session.questions.map((q, idx) => {
              const answered = Boolean(
                (selectedMap[q.attemptQuestionId]?.length ?? 0) > 0 ||
                  (textMap[q.attemptQuestionId]?.trim().length ?? 0) > 0,
              );
              return (
                <FilterChip
                  key={q.attemptQuestionId}
                  label={answered ? `Q${idx + 1} ✓` : `Q${idx + 1}`}
                  selected={idx === currentIdx}
                  onPress={() => setCurrentIdx(idx)}
                />
              );
            })}
          </ScrollView>

          {activeQuestion.options.length > 0 ? (
            <QuizQuestion
              index={currentIdx}
              prompt={activeQuestion.promptText}
              options={activeQuestion.options.map((o) => ({ id: o.id, label: o.optionText }))}
              selectedOptionId={selectedMap[activeQuestion.attemptQuestionId]?.[0] ?? null}
              onSelectOption={(optId) => {
                setSelectedMap((prev) => ({ ...prev, [activeQuestion.attemptQuestionId]: [optId] }));
                autosave.mutate({
                  attemptId: session.attemptId,
                  attemptQuestionId: activeQuestion.attemptQuestionId,
                  selectedOptionIds: [optId],
                });
              }}
            />
          ) : (
            <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
              <AppText variant="rowTitle">{activeQuestion.promptText}</AppText>
              <TextInputField
                label={t("Written response")}
                value={textMap[activeQuestion.attemptQuestionId] ?? ""}
                onChangeText={(txt) => {
                  setTextMap((prev) => ({ ...prev, [activeQuestion.attemptQuestionId]: txt }));
                  autosave.mutate({
                    attemptId: session.attemptId,
                    attemptQuestionId: activeQuestion.attemptQuestionId,
                    selectedOptionIds: [],
                    textResponse: txt,
                  });
                }}
                multiline
                numberOfLines={4}
              />
            </SurfaceGroup>
          )}

          {errMsg ? (
            <AppText variant="micro" color={colors.error}>
              {errMsg}
            </AppText>
          ) : null}

          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <BaseButton
                label={t("Previous")}
                variant="outline"
                disabled={currentIdx === 0}
                onPress={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              />
            </View>
            <View style={{ flex: 1 }}>
              {currentIdx < session.questions.length - 1 ? (
                <PrimaryButton
                  label={t("Next")}
                  onPress={() => setCurrentIdx((i) => Math.min(session.questions.length - 1, i + 1))}
                />
              ) : (
                <PrimaryButton
                  label={t("Submit Quiz")}
                  loading={submitAttempt.isPending}
                  onPress={() => setConfirmOpen(true)}
                />
              )}
            </View>
          </View>

          <ConfirmationDialog
            visible={confirmOpen}
            title={t("Submit Quiz")}
            message={`Answered ${Object.keys(selectedMap).length + Object.keys(textMap).length} of ${session.questions.length} questions. Submit final responses?`}
            confirmLabel={t("Submit Quiz")}
            busy={submitAttempt.isPending}
            onCancel={() => setConfirmOpen(false)}
            onConfirm={() => submitAttempt.mutate(session.attemptId)}
          />
        </View>
      ) : quiz ? (
        <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
          <AppText variant="sectionTitle">{quiz.title}</AppText>
          <AppText variant="meta" tone="secondary">
            {quiz.subject.name} · {quiz.durationMinutes} min · Max {quiz.maxMarks} marks · Attempts used:{" "}
            {quiz.attempts.length}/{quiz.attemptLimit}
          </AppText>
          {quiz.instructions ? (
            <AppText variant="body">{quiz.instructions}</AppText>
          ) : null}
          {errMsg ? (
            <AppText variant="micro" color={colors.error}>
              {errMsg}
            </AppText>
          ) : null}
          {caps.canAttemptOwnQuizzes ? (
            <PrimaryButton
              label={latestAttempt?.status === "IN_PROGRESS" ? "Resume Quiz" : t("Start Quiz")}
              loading={startAttempt.isPending}
              onPress={() => startAttempt.mutate()}
            />
          ) : null}
        </SurfaceGroup>
      ) : (
        <EmptyState title="Assessment not found" />
      )}
    </AppScreen>
  );
}
