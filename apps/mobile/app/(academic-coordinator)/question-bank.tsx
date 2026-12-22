import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, HelpCircle, Lock, ShieldCheck } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchInput,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { hasCoordPermission, invalidateCoordinator } from "@/features/coordinator/coordinator-api";
import { useCoordinatorLocale } from "@/features/coordinator/coordinator-locale";
import { useAuthStore } from "@/stores/auth.store";

interface QuestionOption {
  id: string;
  optionCode?: string | null;
  optionText: string;
  isCorrect?: boolean;
}

interface QuestionVersion {
  id: string;
  promptText: string;
  maxMarks?: number | null;
  options?: QuestionOption[];
}

interface QuestionRow {
  id: string;
  questionType: string;
  difficulty: string;
  tags?: string[] | null;
  visibility?: string | null;
  bank?: { id: string; title: string; subjectId?: string | null } | null;
  versions?: QuestionVersion[];
}

interface QuizRow {
  id: string;
  code?: string | null;
  title: string;
  quizType?: string | null;
  status: string;
  maxMarks?: number | null;
  passingMarks?: number | null;
  durationMinutes?: number | null;
  attemptLimit?: number | null;
  subject?: { name?: string | null } | null;
  academicClass?: { name?: string | null } | null;
  _count?: { attempts?: number };
}

type BankTab = "QUESTIONS" | "QUIZZES";

export default function AcademicCoordinatorQuestionBankScreen() {
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useCoordinatorLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const canViewQuestions = hasCoordPermission(
    bootstrap,
    "school.lms.questions.manage",
    "school.lms.quizzes.create",
    "school.lms.quizzes.publish",
    "school.lms.view",
  );
  const canViewAnswers = hasCoordPermission(bootstrap, "school.lms.questions.view_answers");
  const canPublishQuiz = hasCoordPermission(bootstrap, "school.lms.quizzes.publish");

  const [tab, setTab] = useState<BankTab>("QUESTIONS");
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState<string>("ALL");
  const [quizStatus, setQuizStatus] = useState<string>("ALL");
  const [selectedQuestion, setSelectedQuestion] = useState<QuestionRow | null>(null);
  const [confirmQuiz, setConfirmQuiz] = useState<QuizRow | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const qBankQ = useQuery({
    queryKey: ["coord-question-bank", schoolId, epoch],
    enabled: canViewQuestions && Boolean(schoolId) && tab === "QUESTIONS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ questions?: QuestionRow[] }>("/api/v1/school/lms/question-bank", {
        signal,
      }),
  });

  const quizzesQ = useQuery({
    queryKey: ["coord-quizzes", schoolId, epoch],
    enabled: canViewQuestions && Boolean(schoolId) && tab === "QUIZZES",
    queryFn: ({ signal }) =>
      mobileApi.get<{ quizzes?: QuizRow[] }>("/api/v1/school/lms/quizzes", { signal }),
  });

  const publishMut = useMutation({
    mutationFn: (quizId: string) =>
      mobileApi.post(`/api/v1/school/lms/quizzes/${encodeURIComponent(quizId)}/publish`, {}),
    onSuccess: () => {
      invalidateCoordinator(queryClient);
      setConfirmQuiz(null);
      setNotice({ text: "Quiz published for enrolled students.", tone: "success" });
    },
    onError: (err) => {
      setConfirmQuiz(null);
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const questions = useMemo(() => qBankQ.data?.questions ?? [], [qBankQ.data?.questions]);
  const quizzes = useMemo(() => quizzesQ.data?.quizzes ?? [], [quizzesQ.data?.quizzes]);

  const filteredQuestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return questions.filter((item) => {
      if (difficulty !== "ALL" && item.difficulty.toUpperCase() !== difficulty) return false;
      if (!q) return true;
      const prompt = item.versions?.[0]?.promptText ?? "";
      return (
        prompt.toLowerCase().includes(q) ||
        (item.bank?.title ?? "").toLowerCase().includes(q) ||
        item.questionType.toLowerCase().includes(q)
      );
    });
  }, [questions, difficulty, search]);

  const filteredQuizzes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quizzes.filter((item) => {
      if (quizStatus !== "ALL" && item.status.toUpperCase() !== quizStatus) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.subject?.name ?? "").toLowerCase().includes(q) ||
        (item.academicClass?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [quizzes, quizStatus, search]);

  if (!canViewQuestions) {
    return (
      <AppScreen header={<AppHeader title={t("Question Bank & Quizzes")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      refreshing={qBankQ.isRefetching || quizzesQ.isRefetching}
      onRefresh={() => {
        if (tab === "QUESTIONS") void qBankQ.refetch();
        else void quizzesQ.refetch();
      }}
      header={<AppHeader title={t("Question Bank & Quizzes")} showBack />}
    >
      <LeadershipContextBar />

      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <SegmentedControl
        options={[
          { value: "QUESTIONS", label: t("Question Bank") },
          { value: "QUIZZES", label: t("Quizzes") },
        ]}
        value={tab}
        onChange={setTab}
      />

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder={
          tab === "QUESTIONS" ? "Search questions or bank title" : "Search quizzes by title or subject"
        }
      />

      {tab === "QUESTIONS" ? (
        <View style={{ gap: spacing.sm }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              {["ALL", "EASY", "MEDIUM", "HARD"].map((d) => (
                <FilterChip
                  key={d}
                  label={d === "ALL" ? t("All") : d}
                  selected={difficulty === d}
                  onPress={() => setDifficulty(d)}
                />
              ))}
            </View>
          </ScrollView>

          {qBankQ.isLoading && !qBankQ.data ? (
            <ListSkeleton rows={5} />
          ) : qBankQ.isError ? (
            <ApiQueryErrorState error={qBankQ.error} onRetry={() => void qBankQ.refetch()} />
          ) : filteredQuestions.length === 0 ? (
            <EmptyState title="No questions match the current filter" />
          ) : (
            <SurfaceGroup>
              {filteredQuestions.map((item, idx, arr) => {
                const prompt = item.versions?.[0]?.promptText ?? "Untitled question";
                const marks = item.versions?.[0]?.maxMarks ?? 1;
                return (
                  <ListRow
                    key={item.id}
                    title={prompt}
                    subtitle={`${item.bank?.title ?? "Bank"} • ${item.questionType} • ${marks}m`}
                    leading={<HelpCircle size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={
                      <StatusIndicator
                        label={item.difficulty}
                        tone={
                          item.difficulty === "HARD"
                            ? "error"
                            : item.difficulty === "MEDIUM"
                              ? "warning"
                              : "success"
                        }
                        showIcon={false}
                      />
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() => setSelectedQuestion(item)}
                  />
                );
              })}
            </SurfaceGroup>
          )}
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              {["ALL", "DRAFT", "PUBLISHED"].map((s) => (
                <FilterChip
                  key={s}
                  label={s === "ALL" ? t("All") : s}
                  selected={quizStatus === s}
                  onPress={() => setQuizStatus(s)}
                />
              ))}
            </View>
          </ScrollView>

          {quizzesQ.isLoading && !quizzesQ.data ? (
            <ListSkeleton rows={5} />
          ) : quizzesQ.isError ? (
            <ApiQueryErrorState error={quizzesQ.error} onRetry={() => void quizzesQ.refetch()} />
          ) : filteredQuizzes.length === 0 ? (
            <EmptyState title="No quizzes found" />
          ) : (
            <SurfaceGroup>
              {filteredQuizzes.map((quiz, idx, arr) => {
                const isPublished = quiz.status === "PUBLISHED";
                return (
                  <ListRow
                    key={quiz.id}
                    title={quiz.title}
                    subtitle={`${quiz.academicClass?.name ?? "Class"} • ${quiz.subject?.name ?? "Subject"} • ${quiz.durationMinutes ?? 30}m • ${quiz.maxMarks ?? 0} marks`}
                    leading={
                      <CheckCircle2
                        size={18}
                        color={isPublished ? colors.success : colors.warning}
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    trailing={
                      !isPublished && canPublishQuiz ? (
                        <AppButton
                          label={t("Publish")}
                          variant="primary"
                          compact
                          onPress={() => setConfirmQuiz(quiz)}
                        />
                      ) : (
                        <StatusIndicator
                          label={quiz.status}
                          tone={isPublished ? "success" : "warning"}
                          showIcon={false}
                        />
                      )
                    }
                    showDivider={idx < arr.length - 1}
                  />
                );
              })}
            </SurfaceGroup>
          )}
        </View>
      )}

      <BottomSheet
        visible={Boolean(selectedQuestion)}
        title={selectedQuestion?.bank?.title ?? t("Question Bank")}
        onClose={() => setSelectedQuestion(null)}
      >
        {selectedQuestion ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="bodyMedium">
              {selectedQuestion.versions?.[0]?.promptText ?? "No prompt text"}
            </AppText>
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              <StatusIndicator label={selectedQuestion.questionType} tone="accent" showIcon={false} />
              <StatusIndicator label={selectedQuestion.difficulty} tone="warning" showIcon={false} />
            </View>
            {(selectedQuestion.versions?.[0]?.options ?? []).length > 0 ? (
              <SurfaceGroup>
                {(selectedQuestion.versions?.[0]?.options ?? []).map((opt, idx, arr) => (
                  <ListRow
                    key={opt.id}
                    title={`${opt.optionCode ? `${opt.optionCode}. ` : ""}${opt.optionText}`}
                    trailing={
                      canViewAnswers && opt.isCorrect ? (
                        <StatusIndicator label="Correct" tone="success" />
                      ) : null
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            ) : null}
            <SurfaceGroup>
              <ListRow
                title={canViewAnswers ? "Answer Key Visible" : "Answer Key Restricted"}
                subtitle={
                  canViewAnswers
                    ? "Authorized with school.lms.questions.view_answers"
                    : "Server redacts answer keys unless view_answers permission is granted."
                }
                leading={
                  canViewAnswers ? (
                    <ShieldCheck size={16} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
                  ) : (
                    <Lock size={16} color={colors.textMuted} strokeWidth={ICON_STROKE_WIDTH} />
                  )
                }
                showDivider={false}
              />
            </SurfaceGroup>
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmQuiz)}
        title="Publish Online Quiz"
        message={`Publish "${confirmQuiz?.title ?? ""}" so assigned students can attempt it?`}
        confirmLabel={t("Publish")}
        busy={publishMut.isPending}
        onCancel={() => setConfirmQuiz(null)}
        onConfirm={() => {
          if (!confirmQuiz) return;
          publishMut.mutate(confirmQuiz.id);
        }}
      />
    </AppScreen>
  );
}
