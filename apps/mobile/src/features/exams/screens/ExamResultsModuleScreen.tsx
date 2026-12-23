import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { PERCENTAGE_STANDARD_DEFAULT_BANDS } from "@arclivo/examinations/grading";
import {
  AppButton,
  AppText,
  ChartContainer,
  EmptyState,
  MetricTile,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { ExamStatusBadge } from "../ExamBadges";
import { ExamShell } from "../ExamShell";
import {
  useExamAnalytics,
  useExamCapabilities,
  useExamControllerWorkspace,
  useExamCorrectionsAndRechecking,
  useExamReportCardsAndGrading,
} from "../exams-api";
import { useExamStrings } from "../exams-locale";

export function ExamResultsModuleScreen({
  mode,
}: {
  mode: "results" | "grading" | "report-cards" | "analytics";
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const strings = useExamStrings();
  const caps = useExamCapabilities();

  const [selectedExamId, setSelectedExamId] = useState<string | undefined>(undefined);
  const ws = useExamControllerWorkspace(selectedExamId);
  const examId = selectedExamId ?? ws.data?.activeExamId ?? "";
  const analytics = useExamAnalytics(examId || undefined);
  const { scales, cards, templates } = useExamReportCardsAndGrading(examId || undefined);
  const { rechecking } = useExamCorrectionsAndRechecking();

  const [publishIso, setPublishIso] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const readiness = ws.data?.publicationReadiness;

  async function runCalculation() {
    if (!examId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.examResultsCalculate(examId), { includeRanks: false });
      setFeedback(strings.tr("Deterministic result calculation completed.", "परीक्षा परिणाम गणना पूर्ण हुई।"));
      await qc.invalidateQueries({ queryKey: ["exam"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function approveResults() {
    if (!examId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.examResultsApprove(examId), {
        stepRole: "EXAM_CONTROLLER",
        decision: "APPROVED",
        comments: "Controller verified calculation integrity",
      });
      setFeedback(strings.tr("Controller approval recorded.", "नियंत्रक स्वीकृति दर्ज की गई।"));
      await qc.invalidateQueries({ queryKey: ["exam"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function publishResults() {
    if (!examId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.examResultsPublish(examId), {
        scheduledForIso: publishIso.trim() || null,
      });
      setFeedback(
        publishIso.trim()
          ? strings.tr("Result release scheduled safely.", "परिणाम प्रकाशन समय निर्धारित किया गया।")
          : strings.tr("Results published to authorized portals.", "परिणाम पोर्टल पर प्रकाशित कर दिए गए।"),
      );
      await qc.invalidateQueries({ queryKey: ["exam"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function bulkGenerateReportCards() {
    if (!examId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.examReportCardsGenerate(examId), {});
      setFeedback(strings.tr("Report cards generated.", "प्रगति पत्र तैयार किए गए।"));
      await qc.invalidateQueries({ queryKey: ["exam"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const anData = (analytics.data ?? {}) as {
    passPercentage?: number;
    totalStudents?: number;
    subjectMetrics?: Array<{ label: string; averagePct: number }>;
  };

  return (
    <ExamShell
      activeTab="results"
      title={
        mode === "grading"
          ? strings.actions.grading
          : mode === "report-cards"
            ? strings.actions.reportCards
            : mode === "analytics"
              ? strings.actions.analytics
              : strings.tr("Result Center", "परिणाम केंद्र")
      }
      showBack={mode !== "results"}
      data={ws.data}
      selectedExamId={examId}
      onSelectExamId={setSelectedExamId}
    >
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {feedback ? <AppText variant="micro" color="success">{feedback}</AppText> : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <AppButton label={strings.tr("Calculation & Publish", "गणना व प्रकाशन")} variant={mode === "results" ? "primary" : "secondary"} compact onPress={() => router.replace("/(roles)/exams-results")} />
        <AppButton label={strings.actions.grading} variant={mode === "grading" ? "primary" : "secondary"} compact onPress={() => router.push("/(roles)/exams-grading")} />
        <AppButton label={strings.actions.reportCards} variant={mode === "report-cards" ? "primary" : "secondary"} compact onPress={() => router.push("/(roles)/exams-report-cards")} />
        <AppButton label={strings.actions.analytics} variant={mode === "analytics" ? "primary" : "secondary"} compact onPress={() => router.push("/(roles)/exams-analytics")} />
      </View>

      {mode === "results" ? (
        <>
          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.tr("Result Calculation, Approval & Publishing Gate", "परिणाम गणना, स्वीकृति व प्रकाशन")}</AppText>
            <StatusIndicator
              label={
                readiness?.ready
                  ? strings.tr("All verification checks cleared for release", "प्रकाशन हेतु सभी जाँच पूर्ण")
                  : strings.tr("Release blocked until pending checks resolve", "लंबित जाँच तक प्रकाशन अवरुद्ध")
              }
              tone={readiness?.ready ? "success" : "warning"}
            />
            {(readiness?.blockingReasons ?? []).map((b) => (
              <AppText key={b} variant="micro" tone="secondary">
                • {b}
              </AppText>
            ))}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <AppButton label={strings.actions.calculate} loading={busy} onPress={() => void runCalculation()} />
              {caps.canApproveResults ? (
                <AppButton label={strings.tr("Approve Results", "परिणाम स्वीकृत करें")} variant="secondary" loading={busy} onPress={() => void approveResults()} />
              ) : null}
            </View>
            <TextInputField
              label={strings.tr("Optional Scheduled Release ISO (Blank = Immediate)", "निर्धारित प्रकाशन समय (वैकल्पिक)")}
              value={publishIso}
              onChangeText={setPublishIso}
              placeholder="2027-03-31T10:00:00Z"
            />
            {caps.canPublishResults ? (
              <AppButton
                label={strings.tr("Publish Authorized Results", "अधिकृत परिणाम प्रकाशित करें")}
                loading={busy}
                disabled={!readiness?.ready}
                onPress={() => void publishResults()}
              />
            ) : null}
          </SurfaceGroup>

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">
              {strings.tr(`Rechecking & Reevaluation (${rechecking.data?.applications?.length ?? 0})`, "पुनः जाँच एवं पुनर्मूल्यांकन")}
            </AppText>
            {((rechecking.data?.applications ?? []) as Array<{ id: string; status: string; reason: string }>).length === 0 ? (
              <EmptyState title={strings.tr("No open rechecking applications.", "कोई पुनः जाँच आवेदन लंबित नहीं।")} />
            ) : (
              ((rechecking.data?.applications ?? []) as Array<{ id: string; status: string; reason: string }>).map((app) => (
                <View key={app.id} style={{ gap: 4 }}>
                  <AppText variant="meta">{app.reason}</AppText>
                  <ExamStatusBadge status={app.status} compact />
                </View>
              ))
            )}
          </SurfaceGroup>
        </>
      ) : null}

      {mode === "grading" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.tr("Configured School Grading Schemes", "विद्यालय ग्रेडिंग नियम")}</AppText>
          <AppText variant="micro" tone="secondary">
            {strings.tr(
              `${scales.data?.scales?.length ?? 0} custom school scheme(s) active; exclusive upper bounds enforced cleanly.`,
              `${scales.data?.scales?.length ?? 0} ग्रेडिंग स्कीम सक्रिय हैं।`,
            )}
          </AppText>
          {PERCENTAGE_STANDARD_DEFAULT_BANDS.map((band) => (
            <View key={band.gradeLabel} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 }}>
              <AppText variant="bodyMedium">
                {band.gradeLabel} ({band.description})
              </AppText>
              <AppText variant="micro" tone="secondary">
                {band.minScore}% – {band.maxScore}% · GP {band.gradePoint}
              </AppText>
            </View>
          ))}
        </SurfaceGroup>
      ) : null}

      {mode === "report-cards" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.tr("Report Card Templates & Bulk PDF", "प्रगति पत्र टेम्पलेट व पीडीएफ")}</AppText>
          <AppText variant="micro" tone="secondary">
            {strings.tr(
              `${templates.data?.templates?.length ?? 0} template(s) · ${cards.data?.reportCards?.length ?? 0} generated card(s)`,
              `${templates.data?.templates?.length ?? 0} टेम्पलेट · ${cards.data?.reportCards?.length ?? 0} प्रगति पत्र`,
            )}
          </AppText>
          {caps.canManageReportCards ? (
            <AppButton label={strings.tr("Generate Bulk Report Cards", "प्रगति पत्र तैयार करें")} loading={busy} onPress={() => void bulkGenerateReportCards()} />
          ) : null}
        </SurfaceGroup>
      ) : null}

      {mode === "analytics" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.tr("Performance Analytics (Verified Data Only)", "प्रदर्शन विश्लेषण (केवल सत्यापित परिणाम)")}</AppText>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <MetricTile label={strings.tr("Pass Rate", "उत्तीर्ण प्रतिशत")} value={`${anData.passPercentage ?? 0}%`} />
            <MetricTile label={strings.tr("Sample Size", "कुल छात्र")} value={String(anData.totalStudents ?? 0)} />
          </View>
          {(anData.subjectMetrics ?? []).length > 0 ? (
            <ChartContainer
              title={strings.tr("Average subject scores", "विषयवार औसत अंक")}
              unit="%"
              data={(anData.subjectMetrics ?? []).map((m) => ({
                label: m.label,
                value: m.averagePct,
              }))}
            />
          ) : null}
        </SurfaceGroup>
      ) : null}
    </ExamShell>
  );
}
