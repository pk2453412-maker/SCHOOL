import React, { useState } from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { validateQuestionPaperDesign } from "@arclivo/examinations/controller";
import {
  AppButton,
  AppText,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";
import { ExamStatusBadge } from "../ExamBadges";
import { ExamShell } from "../ExamShell";
import { useExamCapabilities, useExamControllerMutation, useExamControllerWorkspace } from "../exams-api";
import { useExamStrings } from "../exams-locale";

const emptyQuestion = { prompt: "", section: "", marks: "", choiceGroup: "", answerKey: "" };

export function ExamPapersDocsScreen({ mode }: { mode: "bank" | "papers" }) {
  const { spacing } = useAppTheme();
  const strings = useExamStrings();
  const caps = useExamCapabilities();
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const epoch = useAuthStore((state) => state.workspaceEpoch);
  const canManageBank = bootstrap?.capabilities.permissions.includes("school.lms.questions.manage") ?? false;
  const bankQuery = useQuery({
    queryKey: ["exam-question-banks", bootstrap?.school.id, bootstrap?.user.id, epoch],
    enabled: mode === "bank" && canManageBank,
    queryFn: () => mobileApi.get<{ questions: Array<{ bank: { id: string; title: string; subjectId: string } }> }>(MOBILE_ENDPOINTS.questionBank),
  });
  const banks = [...new Map((bankQuery.data?.questions ?? []).map(({ bank }) => [bank.id, bank])).values()];

  const [selectedExamId, setSelectedExamId] = useState<string | undefined>(undefined);
  const ws = useExamControllerWorkspace(selectedExamId);
  const examId = selectedExamId ?? ws.data?.activeExamId ?? "";
  const mut = useExamControllerMutation();

  // Question Paper builder fields
  const [paperTitle, setPaperTitle] = useState("");
  const [paperSet, setPaperSet] = useState("SET_A");
  const [declaredMax, setDeclaredMax] = useState("");
  const [draftQuestion, setDraftQuestion] = useState(emptyQuestion);
  const [questionRows, setQuestionRows] = useState<Array<{
    questionId: string;
    prompt: string;
    sectionCode: string;
    marks: number;
    choiceGroupId: string | null;
    answerKey: string;
    hasAnswerKey: boolean;
  }>>([]);

  // Question bank fields
  const [qText, setQText] = useState("");
  const [qMarks, setQMarks] = useState("5");
  const [qType, setQType] = useState("SHORT_ANSWER");
  const [qBank, setQBank] = useState("");
  const [qAnswer, setQAnswer] = useState("");
  const [savingBank, setSavingBank] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const paperCheck = validateQuestionPaperDesign({
    declaredMaxMarks: Number(declaredMax),
    questions: questionRows,
    requireAnswerKeys: true,
  });
  const canSubmit = caps.canConfigure && Boolean(examId) && paperTitle.trim().length >= 3 && questionRows.length > 0 && paperCheck.valid;

  const papers = (ws.data?.records ?? []).filter((r) => r.kind === "QUESTION_PAPER");

  function addQuestion() {
    const prompt = draftQuestion.prompt.trim();
    const sectionCode = draftQuestion.section.trim();
    const answerKey = draftQuestion.answerKey.trim();
    const marks = Number(draftQuestion.marks);
    if (!prompt || !sectionCode || !answerKey || !Number.isFinite(marks) || marks <= 0 ||
        questionRows.some((question) => question.prompt === prompt)) {
      setError(strings.tr("Enter a unique question, section, positive marks, and answer key.", "अलग प्रश्न, अनुभाग, धनात्मक अंक और उत्तर कुंजी दर्ज करें।"));
      return;
    }
    setQuestionRows((rows) => [...rows, {
      questionId: createIdempotencyKey("question"),
      prompt,
      sectionCode,
      marks,
      choiceGroupId: draftQuestion.choiceGroup.trim() || null,
      answerKey,
      hasAnswerKey: true,
    }]);
    setError("");
    setDraftQuestion(emptyQuestion);
  }

  async function submitPaper() {
    if (!canSubmit) return;
    setError("");
    try {
      await mut.mutateAsync({
        operation: "CREATE_RECORD",
        record: {
          examinationId: examId,
          kind: "QUESTION_PAPER",
          title: `${paperTitle.trim()} (${paperSet})`,
          description: `Attainable Marks: ${paperCheck.calculatedAttainableMarks}`,
          priority: "HIGH",
          confidential: true,
          data: {
            paperSet,
            declaredMaxMarks: Number(declaredMax),
            requireAnswerKeys: true,
            questions: questionRows,
          },
        },
      });
      setPaperTitle("");
      setDeclaredMax("");
      setQuestionRows([]);
      setFeedback(strings.tr("Confidential paper submitted for review.", "गोपनीय प्रश्न पत्र समीक्षा के लिए जमा किया गया।"));
    } catch (e) {
      setError(toConciseErrorMessage(e));
    }
  }

  async function createBankQuestion() {
    setError("");
    const promptText = qText.trim();
    const marks = Number(qMarks);
    const bank = banks.find(({ id }) => id === qBank);
    const answer = qAnswer.trim();
    if (!canManageBank || !bank || promptText.length < 2 || !Number.isFinite(marks) || marks <= 0 || marks > 200 ||
        (qType === "NUMERIC" && (!answer || !Number.isFinite(Number(answer))))) {
      setError(strings.tr("Select a bank and enter a valid question, marks, and numeric answer when required.", "बैंक चुनें और मान्य प्रश्न, अंक व आवश्यक संख्यात्मक उत्तर दर्ज करें।"));
      return;
    }
    setSavingBank(true);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.questionBank, {
        questionBankId: bank.id,
        subjectId: bank.subjectId,
        promptText,
        questionType: qType,
        maxMarks: marks,
        ...(qType === "NUMERIC" ? { numericCorrectAnswer: Number(answer) } : { acceptedTextAnswers: answer ? [answer] : [] }),
      });
      setQText("");
      setQAnswer("");
      setFeedback(strings.tr("Question saved to Question Bank.", "प्रश्न बैंक में प्रश्न सहेजा गया।"));
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setSavingBank(false);
    }
  }

  return (
    <ExamShell
      activeTab={mode === "bank" ? "more" : "exams"}
      title={mode === "bank" ? strings.actions.questionBank : strings.actions.questionPapers}
      showBack
      data={ws.data}
      selectedExamId={examId}
      onSelectExamId={setSelectedExamId}
    >
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {feedback ? <AppText variant="micro" color="success">{feedback}</AppText> : null}

      {mode === "bank" && (!canManageBank || bankQuery.isError || (!bankQuery.isPending && !banks.length)) ? (
        <StatusIndicator label={bankQuery.isError ? toConciseErrorMessage(bankQuery.error) : strings.tr("No authorized question bank is available.", "कोई अधिकृत प्रश्न बैंक उपलब्ध नहीं है।")} tone="warning" />
      ) : mode === "bank" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.tr("Academic Question Bank", "शैक्षणिक प्रश्न बैंक")}</AppText>
          <SelectInput label={strings.tr("Question Bank", "प्रश्न बैंक")} value={qBank} options={banks.map(({ id, title }) => ({ value: id, label: title }))} onSelect={setQBank} />
          <TextInputField label={strings.tr("Question Text (EN / HI / Math)", "प्रश्न पाठ")} value={qText} onChangeText={setQText} placeholder="If sin θ = 1/2, find cos 2θ" />
          <SelectInput
            label={strings.tr("Question Type", "प्रश्न प्रकार")}
            value={qType}
            options={[
              { value: "SHORT_ANSWER", label: "Short Answer" },
              { value: "LONG_ANSWER", label: "Long Answer" },
              { value: "NUMERIC", label: "Numerical" },
            ]}
            onSelect={setQType}
          />
          <TextInputField label={strings.tr("Answer", "उत्तर")} value={qAnswer} onChangeText={setQAnswer} keyboardType={qType === "NUMERIC" ? "decimal-pad" : "default"} />
          <TextInputField label={strings.tr("Marks", "अंक")} value={qMarks} onChangeText={setQMarks} keyboardType="numeric" />
          <AppButton label={strings.tr("Save Question", "प्रश्न सहेजें")} disabled={!qBank} loading={savingBank} onPress={() => void createBankQuestion()} />
        </SurfaceGroup>
      ) : (
        <>
          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.tr("Question Paper & Blueprint Builder", "प्रश्न पत्र व ब्लूप्रिंट निर्माता")}</AppText>
            <TextInputField label={strings.tr("Paper Title", "प्रश्न पत्र शीर्षक")} value={paperTitle} onChangeText={setPaperTitle} />
            <SelectInput
              label={strings.tr("Paper Set", "पेपर सेट")}
              value={paperSet}
              options={[
                { value: "SET_A", label: "Set A" },
                { value: "SET_B", label: "Set B" },
                { value: "SET_C", label: "Set C" },
                { value: "SET_D", label: "Set D" },
              ]}
              onSelect={setPaperSet}
            />
            <TextInputField label={strings.tr("Declared Maximum Marks", "निर्धारित पूर्णांक")} value={declaredMax} onChangeText={setDeclaredMax} keyboardType="numeric" />
            <TextInputField label={strings.tr("Question", "प्रश्न")} value={draftQuestion.prompt} onChangeText={(prompt) => setDraftQuestion((draft) => ({ ...draft, prompt }))} multiline />
            <TextInputField label={strings.tr("Section", "अनुभाग")} value={draftQuestion.section} onChangeText={(section) => setDraftQuestion((draft) => ({ ...draft, section }))} />
            <TextInputField label={strings.tr("Question Marks", "प्रश्न के अंक")} value={draftQuestion.marks} onChangeText={(marks) => setDraftQuestion((draft) => ({ ...draft, marks }))} keyboardType="decimal-pad" />
            <TextInputField label={strings.tr("Choice Group (optional)", "विकल्प समूह (वैकल्पिक)")} value={draftQuestion.choiceGroup} onChangeText={(choiceGroup) => setDraftQuestion((draft) => ({ ...draft, choiceGroup }))} />
            <TextInputField label={strings.tr("Answer Key", "उत्तर कुंजी")} value={draftQuestion.answerKey} onChangeText={(answerKey) => setDraftQuestion((draft) => ({ ...draft, answerKey }))} multiline />
            <AppButton label={strings.tr("Add Question", "प्रश्न जोड़ें")} variant="secondary" onPress={addQuestion} />
            {questionRows.map((question) => (
              <View key={question.questionId} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                <AppText variant="meta" style={{ flex: 1 }}>{question.sectionCode} · {question.prompt} · {question.marks}</AppText>
                <AppButton label={strings.tr("Remove", "हटाएँ")} compact variant="secondary" onPress={() => setQuestionRows((rows) => rows.filter((row) => row.questionId !== question.questionId))} />
              </View>
            ))}
            <StatusIndicator
              label={
                paperCheck.valid
                  ? `OR choices validated · Attainable Marks: ${paperCheck.calculatedAttainableMarks}`
                  : paperCheck.errors[0] ?? "Invalid design"
              }
              tone={paperCheck.valid ? "success" : "error"}
            />
            <AppButton label={strings.tr("Submit Confidential Paper", "गोपनीय प्रश्न पत्र जमा करें")} disabled={!canSubmit} loading={mut.isPending} onPress={() => void submitPaper()} />
          </SurfaceGroup>

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.tr("Confidential Paper Review Inbox", "गोपनीय प्रश्न पत्र समीक्षा")}</AppText>
            {papers.map((p) => (
              <SurfaceGroup key={p.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <AppText variant="buttonLabel" style={{ flex: 1 }}>
                    {p.title}
                  </AppText>
                  <ExamStatusBadge status={p.status} compact />
                </View>
                {caps.canApproveResults && ["SUBMITTED", "UNDER_REVIEW"].includes(p.status) ? (
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <AppButton
                      label={strings.tr("Approve", "स्वीकृत करें")}
                      compact
                      onPress={() =>
                        void mut.mutateAsync({
                          operation: "TRANSITION_RECORD",
                          transition: { id: p.id, expectedVersion: p.version, action: "APPROVE", remarks: "Reviewed by controller" },
                        }).catch((e) => setError(toConciseErrorMessage(e)))
                      }
                    />
                    <AppButton
                      label={strings.tr("Return", "वापस भेजें")}
                      compact
                      variant="secondary"
                      onPress={() =>
                        void mut.mutateAsync({
                          operation: "TRANSITION_RECORD",
                          transition: { id: p.id, expectedVersion: p.version, action: "RETURN", remarks: "Clarification requested" },
                        }).catch((e) => setError(toConciseErrorMessage(e)))
                      }
                    />
                  </View>
                ) : null}
              </SurfaceGroup>
            ))}
          </SurfaceGroup>
        </>
      )}
    </ExamShell>
  );
}
