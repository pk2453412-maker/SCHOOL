import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { MOBILE_ENDPOINTS, createIdempotencyKey } from "@arclivo/api-client";
import { utcIsoToZonedDateAndTime, zonedDateTimeToUtcIso } from "@arclivo/portal-core";
import { CheckCircle2, HelpCircle, Plus, Send } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListSkeleton,
  MetricTile,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import {
  useInvalidateTeacherLms,
  useTeacherLmsClassrooms,
  useTeacherQuestionBanks,
  useTeacherQuestions,
  useTeacherQuizResults,
  useTeacherQuizzes,
} from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

type QuizTab = "quizzes" | "bank" | "results";
type QuestionKind =
  | "SINGLE_CHOICE_MCQ"
  | "MULTIPLE_CHOICE_MCQ"
  | "TRUE_FALSE"
  | "NUMERIC"
  | "SHORT_ANSWER";

export default function TeacherQuizzesScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const schoolTz = useAuthStore((s) => s.bootstrap?.school.timezone ?? "Asia/Kolkata");
  const todaySchoolDate =
    utcIsoToZonedDateAndTime(new Date().toISOString(), schoolTz).dateIso ||
    new Date().toISOString().slice(0, 10);

  const quizzesQ = useTeacherQuizzes();
  const banksQ = useTeacherQuestionBanks();
  const questionsQ = useTeacherQuestions();
  const classroomsQ = useTeacherLmsClassrooms();
  const invalidateLms = useInvalidateTeacherLms();

  const quizzes = quizzesQ.data ?? [];
  const banks = banksQ.data ?? [];
  const questions = questionsQ.data ?? [];
  const classrooms = classroomsQ.data ?? [];

  const [tab, setTab] = useState<QuizTab>("quizzes");
  const [selectedQuizId, setSelectedQuizId] = useState("");
  const resultsQ = useTeacherQuizResults(tab === "results" ? selectedQuizId : undefined);

  // Create Quiz state
  const [createQuizOpen, setCreateQuizOpen] = useState(false);
  const [quizClassroomId, setQuizClassroomId] = useState("");
  const [quizTitle, setQuizTitle] = useState("");
  const [quizDuration, setQuizDuration] = useState("20");
  const [quizAttempts, setQuizAttempts] = useState("1");
  const [quizFromDate, setQuizFromDate] = useState(todaySchoolDate);
  const [quizFromTime, setQuizFromTime] = useState("08:00");
  const [quizUntilDate, setQuizUntilDate] = useState(todaySchoolDate);
  const [quizUntilTime, setQuizUntilTime] = useState("23:59");
  const [quizReleasePolicy, setQuizReleasePolicy] = useState<
    "AFTER_TEACHER_PUBLISH" | "AFTER_SUBMISSION" | "IMMEDIATE_PRACTICE"
  >("AFTER_TEACHER_PUBLISH");
  const [selectedQuestionVerIds, setSelectedQuestionVerIds] = useState<string[]>([]);

  // Question Bank state
  const [newBankTitle, setNewBankTitle] = useState("");
  const [qBankId, setQBankId] = useState("");
  const [qType, setQType] = useState<QuestionKind>("SINGLE_CHOICE_MCQ");
  const [qPrompt, setQPrompt] = useState("");
  const [qMarks, setQMarks] = useState("2");
  const [qNumericAns, setQNumericAns] = useState("");
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");
  const [correctKey, setCorrectKey] = useState<"A" | "B">("A");

  // Manual quiz grading state
  const [manualMarks, setManualMarks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!quizClassroomId && classrooms[0]) setQuizClassroomId(classrooms[0].id);
  }, [quizClassroomId, classrooms]);

  useEffect(() => {
    if (!qBankId && banks[0]) setQBankId(banks[0].id);
  }, [qBankId, banks]);

  useEffect(() => {
    if (!selectedQuizId && quizzes[0]) setSelectedQuizId(quizzes[0].id);
  }, [selectedQuizId, quizzes]);

  async function handlePublishQuiz(quizId: string) {
    if (busy) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.lmsQuizPublish(quizId), {});
      setNotice("Quiz published to authorized students.");
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not publish quiz.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateBank() {
    const clr = classrooms.find((c) => c.id === quizClassroomId) ?? classrooms[0];
    if (!clr || newBankTitle.trim().length < 2) {
      setErrorMsg("Select a classroom and enter a bank title.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await mobileApi.post<{ questionBank?: { id: string } }>(
        MOBILE_ENDPOINTS.lmsQuestionBanks,
        {
          academicClassId: clr.academicClassId,
          subjectId: clr.subjectId,
          title: newBankTitle.trim(),
        },
      );
      setNewBankTitle("");
      if (res.questionBank?.id) setQBankId(res.questionBank.id);
      setNotice("Question bank created.");
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not create question bank.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddQuestion() {
    const bank = banks.find((b) => b.id === qBankId);
    if (!bank) {
      setErrorMsg("Create or select a question bank first.");
      return;
    }
    if (qPrompt.trim().length < 2) {
      setErrorMsg("Enter question prompt.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const options =
        qType === "SINGLE_CHOICE_MCQ" || qType === "MULTIPLE_CHOICE_MCQ" || qType === "TRUE_FALSE"
          ? [
              { key: "A", text: optA.trim() || "True", isCorrect: correctKey === "A" },
              { key: "B", text: optB.trim() || "False", isCorrect: correctKey === "B" },
            ]
          : [];
      await mobileApi.post(MOBILE_ENDPOINTS.lmsQuestionBank, {
        questionBankId: bank.id,
        subjectId: bank.subjectId,
        questionType: qType,
        difficulty: "MEDIUM",
        promptText: qPrompt.trim(),
        maxMarks: Math.max(0.5, Number(qMarks) || 1),
        options,
        numericCorrectAnswer: qType === "NUMERIC" ? Number(qNumericAns) : undefined,
      });
      setQPrompt("");
      setOptA("");
      setOptB("");
      setNotice("Question added to bank.");
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Question validation failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateQuiz() {
    const clr = classrooms.find((c) => c.id === quizClassroomId);
    if (!clr || quizTitle.trim().length < 2 || selectedQuestionVerIds.length === 0) {
      setErrorMsg("Select classroom, quiz title, and at least one question.");
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const availableFromIso = zonedDateTimeToUtcIso(quizFromDate, quizFromTime, schoolTz);
      const availableUntilIso = zonedDateTimeToUtcIso(quizUntilDate, quizUntilTime, schoolTz);
      await mobileApi.post(
        MOBILE_ENDPOINTS.lmsQuizzes,
        {
          digitalClassroomId: clr.id,
          subjectId: clr.subjectId,
          academicSessionId: clr.academicSessionId,
          quizType: "GRADED",
          title: quizTitle.trim(),
          availableFromIso,
          availableUntilIso,
          durationMinutes: Math.max(1, Number(quizDuration) || 20),
          maxAttempts: Math.max(1, Number(quizAttempts) || 1),
          feedbackReleasePolicy: quizReleasePolicy,
          questionVersionIds: selectedQuestionVerIds,
        },
        { idempotencyKey: createIdempotencyKey("qz") },
      );
      setCreateQuizOpen(false);
      setQuizTitle("");
      setSelectedQuestionVerIds([]);
      setNotice("Quiz created as Draft. Publish when ready.");
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not create quiz.");
    } finally {
      setBusy(false);
    }
  }

  async function handleGradeAndRelease(attemptId: string, publishResults: boolean) {
    if (!selectedQuizId || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const grades = Object.entries(manualMarks)
        .filter(([, val]) => val.trim() !== "")
        .map(([attemptQuestionId, val]) => ({
          attemptQuestionId,
          awardedMarks: Number(val),
        }));
      await mobileApi.post(MOBILE_ENDPOINTS.lmsQuizResults(selectedQuizId), {
        attemptId,
        grades,
        publishResults,
      });
      setNotice(publishResults ? "Quiz results released to student." : "Grading saved.");
      void resultsQ.refetch();
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save quiz result.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppScreen
      refreshing={quizzesQ.isRefetching}
      onRefresh={() => {
        void quizzesQ.refetch();
        void banksQ.refetch();
        void questionsQ.refetch();
      }}
      header={
        <ScreenHeader
          title={t("Quizzes & Tests")}
          subtitle={`${quizzes.length} quizzes`}
          showBack
          rightAction={
            <PrimaryButton
              label={createQuizOpen ? t("Close") : t("Create")}
              compact
              icon={<Plus size={14} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
              onPress={() => setCreateQuizOpen((v) => !v)}
            />
          }
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "quizzes", label: t("Quizzes") },
            { value: "bank", label: t("Question Bank") },
            { value: "results", label: t("Quiz Results") },
          ]}
        />

        {notice ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.success }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <CheckCircle2 size={15} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
              <AppText variant="bodyMedium" color={colors.success}>
                {notice}
              </AppText>
            </View>
          </SurfaceGroup>
        ) : null}

        {errorMsg ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.error }}>
            <AppText variant="bodyMedium" color={colors.error}>
              {errorMsg}
            </AppText>
          </SurfaceGroup>
        ) : null}

        {createQuizOpen ? (
          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
            <SectionHeader title="Create Quiz Draft" />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {classrooms.map((c) => (
                <FilterChip
                  key={c.id}
                  label={`${c.academicClass?.name ?? ""} ${c.classSection?.name ?? ""} · ${c.subject?.name ?? ""}`}
                  selected={quizClassroomId === c.id}
                  onPress={() => setQuizClassroomId(c.id)}
                />
              ))}
            </View>
            <TextInputField
              label="Quiz Title"
              required
              value={quizTitle}
              onChangeText={setQuizTitle}
              placeholder="e.g. Algebra Unit Test 1"
            />
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextInputField
                  label="Duration (min)"
                  value={quizDuration}
                  onChangeText={setQuizDuration}
                  keyboardType="numeric"
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextInputField
                  label="Max Attempts"
                  value={quizAttempts}
                  onChangeText={setQuizAttempts}
                  keyboardType="numeric"
                />
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextInputField
                  label="Available Date"
                  value={quizFromDate}
                  onChangeText={setQuizFromDate}
                />
              </View>
              <View style={{ width: 95 }}>
                <TextInputField label="Time" value={quizFromTime} onChangeText={setQuizFromTime} />
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <TextInputField
                  label="Close Date"
                  value={quizUntilDate}
                  onChangeText={setQuizUntilDate}
                />
              </View>
              <View style={{ width: 95 }}>
                <TextInputField label="Time" value={quizUntilTime} onChangeText={setQuizUntilTime} />
              </View>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {(
                [
                  { v: "AFTER_TEACHER_PUBLISH", label: "Teacher Release" },
                  { v: "AFTER_SUBMISSION", label: "Auto After Submit" },
                  { v: "IMMEDIATE_PRACTICE", label: "Practice Instant" },
                ] as const
              ).map((pol) => (
                <FilterChip
                  key={pol.v}
                  label={pol.label}
                  selected={quizReleasePolicy === pol.v}
                  onPress={() => setQuizReleasePolicy(pol.v)}
                />
              ))}
            </View>
            <SectionHeader title={`Pick Questions (${selectedQuestionVerIds.length})`} />
            {questions.length === 0 ? (
              <AppText variant="micro" tone="secondary">
                Add questions in the Question Bank tab first.
              </AppText>
            ) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {questions.map((q) => {
                  const ver = q.versions[0];
                  if (!ver) return null;
                  const picked = selectedQuestionVerIds.includes(ver.id);
                  return (
                    <FilterChip
                      key={q.id}
                      label={`${ver.promptText.slice(0, 32)} (${Number(ver.maxMarks)}m)`}
                      selected={picked}
                      onPress={() =>
                        setSelectedQuestionVerIds((prev) =>
                          picked ? prev.filter((id) => id !== ver.id) : [...prev, ver.id],
                        )
                      }
                    />
                  );
                })}
              </View>
            )}
            <PrimaryButton
              label="Save Quiz Draft"
              loading={busy}
              onPress={() => void handleCreateQuiz()}
            />
          </SurfaceGroup>
        ) : null}

        {quizzesQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : quizzesQ.isError ? (
          <ErrorState message={quizzesQ.error?.message} onRetry={() => void quizzesQ.refetch()} />
        ) : tab === "quizzes" ? (
          quizzes.length === 0 ? (
            <EmptyState
              icon={<HelpCircle size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
              title="No quizzes yet"
              description="Build questions in Question Bank and create a quiz."
            />
          ) : (
            <View style={{ gap: spacing.md }}>
              {quizzes.map((qz) => (
                <SurfaceGroup key={qz.id} style={{ padding: spacing.md, gap: spacing.sm }}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: spacing.sm,
                    }}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="rowTitle">{qz.title}</AppText>
                      <AppText variant="micro" tone="secondary">
                        {[
                          qz.subject?.name,
                          qz.academicClass?.name,
                          `${qz.durationMinutes} min`,
                          `${Number(qz.maxMarks)} Marks`,
                          `Attempts: ${qz._count?.attempts ?? 0}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </AppText>
                    </View>
                    <StatusIndicator
                      label={qz.status}
                      tone={qz.status === "PUBLISHED" ? "success" : "warning"}
                    />
                  </View>
                  <View style={{ flexDirection: "row", gap: spacing.xs }}>
                    {qz.status === "DRAFT" ? (
                      <PrimaryButton
                        label="Publish"
                        compact
                        loading={busy}
                        icon={<Send size={13} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                        onPress={() => void handlePublishQuiz(qz.id)}
                      />
                    ) : null}
                    <SecondaryButton
                      label={t("Quiz Results")}
                      compact
                      onPress={() => {
                        setSelectedQuizId(qz.id);
                        setTab("results");
                      }}
                    />
                  </View>
                </SurfaceGroup>
              ))}
            </View>
          )
        ) : tab === "bank" ? (
          <View style={{ gap: spacing.md }}>
            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
              <SectionHeader title="Question Banks" />
              <TextInputField
                label="New Question Bank Title"
                value={newBankTitle}
                onChangeText={setNewBankTitle}
                placeholder="e.g. Grade 8 Algebra Bank"
              />
              <SecondaryButton
                label="Create Question Bank"
                compact
                loading={busy}
                onPress={() => void handleCreateBank()}
              />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {banks.map((b) => (
                  <FilterChip
                    key={b.id}
                    label={`${b.title} (${b.subject?.name ?? ""})`}
                    selected={qBankId === b.id}
                    onPress={() => setQBankId(b.id)}
                  />
                ))}
              </View>
            </SurfaceGroup>

            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
              <SectionHeader title="Add Question" />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                {(
                  [
                    "SINGLE_CHOICE_MCQ",
                    "TRUE_FALSE",
                    "NUMERIC",
                    "SHORT_ANSWER",
                  ] as const
                ).map((k) => (
                  <FilterChip
                    key={k}
                    label={k.replace(/_/g, " ")}
                    selected={qType === k}
                    onPress={() => setQType(k)}
                  />
                ))}
              </View>
              <TextInputField
                label="Question Prompt"
                required
                value={qPrompt}
                onChangeText={setQPrompt}
                placeholder="Enter question text..."
                multiline
                numberOfLines={2}
              />
              <TextInputField
                label="Marks"
                value={qMarks}
                onChangeText={setQMarks}
                keyboardType="numeric"
              />
              {qType === "NUMERIC" ? (
                <TextInputField
                  label="Correct Numeric Value"
                  value={qNumericAns}
                  onChangeText={setQNumericAns}
                  keyboardType="numeric"
                />
              ) : qType !== "SHORT_ANSWER" ? (
                <View style={{ gap: spacing.xs }}>
                  <TextInputField label="Option A" value={optA} onChangeText={setOptA} placeholder="Option A" />
                  <TextInputField label="Option B" value={optB} onChangeText={setOptB} placeholder="Option B" />
                  <View style={{ flexDirection: "row", gap: spacing.xs }}>
                    <FilterChip
                      label="Option A Correct"
                      selected={correctKey === "A"}
                      onPress={() => setCorrectKey("A")}
                    />
                    <FilterChip
                      label="Option B Correct"
                      selected={correctKey === "B"}
                      onPress={() => setCorrectKey("B")}
                    />
                  </View>
                </View>
              ) : null}
              <PrimaryButton
                label="Add to Bank"
                loading={busy}
                onPress={() => void handleAddQuestion()}
              />
            </SurfaceGroup>

            {questions.map((q) => {
              const ver = q.versions[0];
              return (
                <SurfaceGroup key={q.id} style={{ padding: spacing.md, gap: 4 }}>
                  <AppText variant="bodyMedium">{ver?.promptText ?? "Question"}</AppText>
                  <AppText variant="micro" tone="secondary">
                    {q.questionType.replace(/_/g, " ")} · {q.difficulty} · {Number(ver?.maxMarks ?? 1)} Marks
                  </AppText>
                </SurfaceGroup>
              );
            })}
          </View>
        ) : (
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {quizzes.map((qz) => (
                <FilterChip
                  key={qz.id}
                  label={qz.title}
                  selected={selectedQuizId === qz.id}
                  onPress={() => setSelectedQuizId(qz.id)}
                />
              ))}
            </View>

            {resultsQ.isLoading ? (
              <ListSkeleton rows={3} />
            ) : resultsQ.isError ? (
              <ErrorState
                message={resultsQ.error?.message}
                onRetry={() => void resultsQ.refetch()}
              />
            ) : !resultsQ.data ? (
              <EmptyState title="Select a quiz to inspect results" />
            ) : (
              <>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                  <MetricTile
                    label="Submitted"
                    value={`${resultsQ.data.summary.uniqueStudentsSubmitted}/${resultsQ.data.summary.totalEligibleStudents}`}
                    hint={`${resultsQ.data.summary.completionPct}%`}
                  />
                  <MetricTile
                    label="Average"
                    value={resultsQ.data.summary.averageScore ?? "—"}
                    hint={`Max ${resultsQ.data.quiz.maxMarks}`}
                  />
                </View>

                {resultsQ.data.attempts.length === 0 ? (
                  <EmptyState title="No student attempts yet" />
                ) : (
                  resultsQ.data.attempts.map((att) => (
                    <SurfaceGroup key={att.id} style={{ padding: spacing.md, gap: spacing.sm }}>
                      <View
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <AppText variant="rowTitle">
                            {att.student.firstName} {att.student.lastName}
                          </AppText>
                          <AppText variant="micro" tone="secondary">
                            {att.student.admissionNumber} · Attempt #{att.attemptNumber} ·{" "}
                            {att.result
                              ? `${att.result.totalMarks}/${att.result.maxMarks} (${att.result.percentage}%)`
                              : att.status}
                          </AppText>
                        </View>
                        <StatusIndicator
                          label={att.result?.resultPublished ? "Released" : att.status}
                          tone={att.result?.resultPublished ? "success" : "warning"}
                        />
                      </View>

                      {att.answers
                        .filter((ans) => !ans.isAutoGraded)
                        .map((ans) => (
                          <View key={ans.attemptQuestionId} style={{ gap: spacing.xs }}>
                            <AppText variant="micro" tone="secondary">
                              {ans.promptText} (Max {ans.maxMarks}) — Answer:{" "}
                              {ans.answerPayloadJson?.textResponse ?? "No text"}
                            </AppText>
                            <TextInputField
                              label="Award Marks"
                              value={
                                manualMarks[ans.attemptQuestionId] ??
                                (ans.awardedMarks !== null ? String(ans.awardedMarks) : "")
                              }
                              onChangeText={(val) =>
                                setManualMarks((prev) => ({
                                  ...prev,
                                  [ans.attemptQuestionId]: val,
                                }))
                              }
                              keyboardType="numeric"
                            />
                          </View>
                        ))}

                      <View style={{ flexDirection: "row", gap: spacing.xs }}>
                        <SecondaryButton
                          label="Save Grade"
                          compact
                          loading={busy}
                          onPress={() => void handleGradeAndRelease(att.id, false)}
                        />
                        <PrimaryButton
                          label="Release Results"
                          compact
                          loading={busy}
                          onPress={() => void handleGradeAndRelease(att.id, true)}
                        />
                      </View>
                    </SurfaceGroup>
                  ))
                )}
              </>
            )}
          </View>
        )}
      </View>
    </AppScreen>
  );
}
