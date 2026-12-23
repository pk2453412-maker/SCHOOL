import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useNetInfo } from "@react-native-community/netinfo";
import { useQueryClient } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import {
  AppButton,
  AppText,
  EmptyState,
  SelectInput,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";
import { ExamStatusBadge } from "../ExamBadges";
import { ExamShell } from "../ExamShell";
import { useExamCapabilities, useExamControllerWorkspace, useExamCorrectionsAndRechecking, useExamMarks } from "../exams-api";
import { useExamStrings } from "../exams-locale";
import { queueExamDraft } from "../exams-offline";

export function ExamMarksModuleScreen({ mode }: { mode: "entry" | "import" | "verification" }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const strings = useExamStrings();
  const caps = useExamCapabilities();
  const isOffline = useNetInfo().isConnected === false;
  const bootstrap = useAuthStore((s) => s.bootstrap);

  const [selectedExamId, setSelectedExamId] = useState<string | undefined>(undefined);
  const ws = useExamControllerWorkspace(selectedExamId);
  const examId = selectedExamId ?? ws.data?.activeExamId ?? "";
  const marksQuery = useExamMarks(examId || undefined);
  const { corrections } = useExamCorrectionsAndRechecking();

  const [studentIndex, setStudentIndex] = useState(0);
  const [theoryInput, setTheoryInput] = useState("75");
  const [csvText, setCsvText] = useState("admissionNumber,obtainedMarks,attendanceStatus\nADM-001,84,PRESENT");
  const [importPreview, setImportPreview] = useState<{ acceptedCount?: number; rejectedCount?: number } | null>(null);
  const [graceReason, setGraceReason] = useState("Academic board moderation policy");
  const [graceMarks, setGraceMarks] = useState("2");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const entries = ((marksQuery.data?.entries ?? []) as Array<{
    id: string;
    studentId: string;
    obtainedMarks: number | null;
    maxMarks?: number;
    attendanceStatus: string;
    student?: { preferredDisplayName: string; admissionNumber: string };
    marksSubmission?: { id: string; status: string };
  }>);
  const activeEntry = entries[studentIndex];
  const submissionList = (marksQuery.data?.submissions ?? []) as Array<{
    id: string;
    status: string;
    subject?: { name: string };
    academicClass?: { name: string };
    submittedBy?: { displayName: string };
  }>;

  async function saveStudentMarksDraft() {
    if (!examId) return;
    setBusy(true);
    setError("");
    try {
      const val = theoryInput.trim() === "" ? null : Number(theoryInput);
      const maxM = activeEntry?.maxMarks ?? 100;
      if (val !== null && (val > maxM || val < 0)) {
        throw new Error(`Marks must stay between 0 and ${maxM}.`);
      }
      const payload = {
        examinationId: examId,
        entries: activeEntry
          ? [{ marksEntryId: activeEntry.id, studentId: activeEntry.studentId, obtainedMarks: val }]
          : [{ studentId: bootstrap?.user.id, obtainedMarks: val }],
      };
      if (isOffline) {
        await queueExamDraft({
          scope: `${bootstrap?.school?.id ?? "s"}:${bootstrap?.user.id ?? "u"}`,
          actionType: "EXAM_MARKS_DRAFT",
          examinationId: examId,
          title: `Marks Draft · ${activeEntry?.student?.preferredDisplayName ?? "Candidate"}`,
          payload,
        });
        setFeedback(strings.tr("Marks draft saved locally for sync.", "अंक मसौदा ऑफलाइन सहेजा गया।"));
      } else {
        await mobileApi.post(MOBILE_ENDPOINTS.examMarksBulk(examId), { entries: payload.entries });
        setFeedback(strings.tr("Marks entry saved cleanly.", "अंक सहेजे गए।"));
        await qc.invalidateQueries({ queryKey: ["exam"] });
      }
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function previewOrConfirmImport(confirm: boolean) {
    if (!examId) return;
    setBusy(true);
    setError("");
    try {
      const res = await mobileApi.post<{ acceptedCount?: number; rejectedCount?: number }>(
        MOBILE_ENDPOINTS.examMarksImport(examId),
        { csvContent: csvText, confirm },
      );
      setImportPreview(res);
      setFeedback(confirm ? strings.tr("Import committed.", "आयात सहेजा गया।") : strings.tr("Import preview validated.", "पूर्वावलोकन सत्यापित।"));
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function transitionSubmission(submissionId: string, action: "APPROVE" | "LOCK" | "REQUEST_CHANGES") {
    if (!examId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.examMarksSubmit(examId), { submissionId, action });
      setFeedback(strings.tr(`Submission updated (${action}).`, `प्रस्तुति अद्यतन (${action})।`));
      await qc.invalidateQueries({ queryKey: ["exam"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ExamShell
      activeTab="marks"
      title={
        mode === "import"
          ? strings.actions.marksImport
          : mode === "verification"
            ? strings.actions.verification
            : strings.actions.marksEntry
      }
      showBack={mode !== "entry"}
      data={ws.data}
      selectedExamId={examId}
      onSelectExamId={setSelectedExamId}
      isOffline={isOffline}
    >
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {feedback ? <AppText variant="micro" color="success">{feedback}</AppText> : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <AppButton label={strings.actions.marksEntry} variant={mode === "entry" ? "primary" : "secondary"} compact onPress={() => router.replace("/(roles)/exams-marks")} />
        <AppButton label={strings.actions.marksImport} variant={mode === "import" ? "primary" : "secondary"} compact onPress={() => router.push("/(roles)/exams-marks-import")} />
        <AppButton label={strings.actions.verification} variant={mode === "verification" ? "primary" : "secondary"} compact onPress={() => router.push("/(roles)/exams-verification")} />
      </View>

      {mode === "entry" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.tr("Fast Student-by-Student Marks Entry", "त्वरित छात्र-वार अंक प्रविष्टि")}</AppText>
          {activeEntry ? (
            <AppText variant="buttonLabel">
              {activeEntry.student?.preferredDisplayName} ({activeEntry.student?.admissionNumber})
            </AppText>
          ) : (
            <AppText variant="micro" tone="secondary">
              {strings.tr("Blank means missing (never auto-zero). Max validated cleanly.", "रिक्त का अर्थ अनुपस्थित/अपूर्ण है (स्वतः शून्य नहीं)।")}
            </AppText>
          )}
          <TextInputField
            label={strings.tr("Obtained Marks (Blank = Missing)", "प्राप्तांक (रिक्त = अपूर्ण)")}
            value={theoryInput}
            onChangeText={setTheoryInput}
            keyboardType="numeric"
          />
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <AppButton label={strings.tr("Save Draft", "मसौदा सहेजें")} loading={busy} onPress={() => void saveStudentMarksDraft()} />
            <AppButton
              label={strings.tr("Prev", "पिछला")}
              variant="secondary"
              disabled={studentIndex <= 0}
              onPress={() => setStudentIndex((i) => Math.max(0, i - 1))}
            />
            <AppButton
              label={strings.tr("Next", "अगला")}
              variant="secondary"
              disabled={studentIndex >= entries.length - 1}
              onPress={() => setStudentIndex((i) => i + 1)}
            />
          </View>
        </SurfaceGroup>
      ) : null}

      {mode === "import" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.tr("CSV / Excel Marks Import Validation", "CSV / एक्सेल अंक आयात")}</AppText>
          <TextInputField label={strings.tr("Paste CSV Rows", "CSV डेटा दर्ज करें")} value={csvText} onChangeText={setCsvText} multiline />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <AppButton label={strings.tr("Preview Rows", "पूर्वावलोकन जाँचें")} loading={busy} onPress={() => void previewOrConfirmImport(false)} />
            <AppButton label={strings.tr("Confirm Import", "आयात सहेजें")} variant="secondary" loading={busy} onPress={() => void previewOrConfirmImport(true)} />
          </View>
          {importPreview ? (
            <AppText variant="micro" tone="secondary">
              Accepted: {importPreview.acceptedCount ?? 0} · Rejected: {importPreview.rejectedCount ?? 0}
            </AppText>
          ) : null}
        </SurfaceGroup>
      ) : null}

      {mode === "verification" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.tr("Marks Verification, Locking & Grace Moderation", "अंक सत्यापन, लॉक व ग्रेस मॉडरेशन")}</AppText>
          {submissionList.length === 0 ? (
            <EmptyState title={strings.tr("No submitted marks batches pending.", "कोई लंबित अंक बैच नहीं है।")} />
          ) : (
            submissionList.map((sub) => (
              <SurfaceGroup key={sub.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <AppText variant="buttonLabel">
                    {sub.academicClass?.name} · {sub.subject?.name}
                  </AppText>
                  <ExamStatusBadge status={sub.status} compact />
                </View>
                {caps.canApproveResults ? (
                  <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                    <AppButton label={strings.tr("Verify", "सत्यापित करें")} compact onPress={() => void transitionSubmission(sub.id, "APPROVE")} />
                    <AppButton label={strings.tr("Lock Marks", "लॉक करें")} compact variant="secondary" onPress={() => void transitionSubmission(sub.id, "LOCK")} />
                    <AppButton label={strings.tr("Return", "वापस भेजें")} compact variant="secondary" onPress={() => void transitionSubmission(sub.id, "REQUEST_CHANGES")} />
                  </View>
                ) : null}
              </SurfaceGroup>
            ))
          )}
          <AppText variant="buttonLabel">
            {strings.tr(`Correction Requests (${corrections.data?.corrections?.length ?? 0})`, `सुधार अनुरोध (${corrections.data?.corrections?.length ?? 0})`)}
          </AppText>
          <TextInputField label={strings.tr("Bounded Grace Marks", "ग्रेस अंक")} value={graceMarks} onChangeText={setGraceMarks} keyboardType="numeric" />
          <TextInputField label={strings.tr("Documented Reason (Required)", "अनिवार्य कारण")} value={graceReason} onChangeText={setGraceReason} />
        </SurfaceGroup>
      ) : null}
    </ExamShell>
  );
}
