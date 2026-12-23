import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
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
import { usePreferencesStore } from "@/stores/preferences.store";
import { MyWorkspaceHubContent } from "@/components/workspace/RoleWorkspaceShell";
import { ExamStatusBadge } from "../ExamBadges";
import { ExamShell } from "../ExamShell";
import {
  exportControllerOverviewCsv,
  useExamCapabilities,
  useExamControllerMutation,
  useExamControllerWorkspace,
  useExamLogistics,
  useExamSupplementaryAndPromotions,
} from "../exams-api";
import { useExamStrings } from "../exams-locale";

export function ExamMoreAndAccountScreen({
  mode,
}: {
  mode:
    | "more"
    | "admit-cards"
    | "answer-sheets"
    | "supplementary"
    | "promotions"
    | "notices"
    | "reports"
    | "notifications"
    | "workspace"
    | "settings";
}) {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const strings = useExamStrings();
  const caps = useExamCapabilities();
  const themePref = usePreferencesStore((s) => s.themeMode);
  const setThemePref = usePreferencesStore((s) => s.setThemeMode);

  const [selectedExamId, setSelectedExamId] = useState<string | undefined>(undefined);
  const ws = useExamControllerWorkspace(selectedExamId);
  const examId = selectedExamId ?? ws.data?.activeExamId ?? "";
  const logistics = useExamLogistics(examId || undefined);
  const { supplementary, promotions } = useExamSupplementaryAndPromotions();
  const mut = useExamControllerMutation();

  const [bundleTitle, setBundleTitle] = useState("");
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [csvPreview, setCsvPreview] = useState("");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (mode === "workspace") {
    return (
      <ExamShell activeTab="more" title={strings.actions.workspace} showBack data={ws.data}>
        <MyWorkspaceHubContent />
      </ExamShell>
    );
  }

  const bundles = (ws.data?.records ?? []).filter((r) => r.kind === "ANSWER_SHEET_BUNDLE" || r.kind === "EVALUATOR_ASSIGNMENT");
  const notices = (ws.data?.records ?? []).filter((r) => r.kind === "EXAM_NOTICE" || r.kind === "EXAM_TASK");
  const admitCards = (logistics.data?.admitCards ?? []) as Array<{
    id: string;
    cardNumber: string;
    revokedAt: string | null;
    student?: { preferredDisplayName: string; admissionNumber: string };
    candidate?: { examRollNumber: string };
  }>;

  const moreLinks = [
    { label: strings.actions.questionBank, route: "/(roles)/exams-question-bank" },
    { label: strings.actions.admitCards, route: "/(roles)/exams-admit-cards" },
    { label: strings.actions.answerSheets, route: "/(roles)/exams-answer-sheets" },
    { label: strings.actions.supplementary, route: "/(roles)/exams-supplementary" },
    { label: strings.actions.promotions, route: "/(roles)/exams-promotions" },
    { label: strings.actions.notices, route: "/(roles)/exams-notices" },
    { label: strings.actions.reports, route: "/(roles)/exams-reports" },
    { label: strings.actions.workspace, route: "/(roles)/exams-workspace" },
    { label: strings.actions.settings, route: "/(roles)/exams-settings" },
  ];

  return (
    <ExamShell
      activeTab="more"
      title={
        mode === "more"
          ? strings.tabs.more
          : mode === "admit-cards"
            ? strings.actions.admitCards
            : mode === "answer-sheets"
              ? strings.actions.answerSheets
              : mode === "supplementary"
                ? strings.actions.supplementary
                : mode === "promotions"
                  ? strings.actions.promotions
                  : mode === "notices"
                    ? strings.actions.notices
                    : mode === "reports"
                      ? strings.actions.reports
                      : mode === "notifications"
                        ? strings.header.notifications
                        : strings.actions.settings
      }
      showBack={mode !== "more"}
      data={ws.data}
      selectedExamId={examId}
      onSelectExamId={setSelectedExamId}
    >
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {feedback ? <AppText variant="micro" color="success">{feedback}</AppText> : null}

      {mode === "more" ? (
        <View style={{ gap: 8 }}>
          {moreLinks.map((lnk) => (
            <Pressable
              key={lnk.route}
              onPress={() => router.push(lnk.route as never)}
              style={{
                minHeight: 48,
                paddingHorizontal: 14,
                paddingVertical: 12,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surfaceElevated,
                justifyContent: "center",
              }}
            >
              <AppText variant="buttonLabel">{lnk.label}</AppText>
            </Pressable>
          ))}
        </View>
      ) : null}

      {mode === "admit-cards" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.admitCards}</AppText>
          <AppButton
            label={strings.tr("Generate Admit Cards", "प्रवेश पत्र तैयार करें")}
            loading={busy}
            onPress={async () => {
              if (!examId) return;
              setBusy(true);
              try {
                await mobileApi.post(MOBILE_ENDPOINTS.examAdmitCardsGenerate(examId), {});
                setFeedback(strings.tr("Admit cards generated cleanly.", "प्रवेश पत्र तैयार किए गए।"));
                await logistics.refetch();
              } catch (e) {
                setError(toConciseErrorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          />
          {admitCards.map((card) => (
            <View key={card.id} style={{ paddingVertical: 6, gap: 2 }}>
              <AppText variant="bodyMedium">
                {card.cardNumber} · {card.student?.preferredDisplayName} ({card.candidate?.examRollNumber})
              </AppText>
              <ExamStatusBadge status={card.revokedAt ? "REVOKED" : "VALID"} compact />
            </View>
          ))}
        </SurfaceGroup>
      ) : null}

      {mode === "answer-sheets" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.tr("Answer Sheet Bundles & Evaluators", "उत्तर पुस्तिका बंडल व मूल्यांकनकर्ता")}</AppText>
          <TextInputField label={strings.tr("Bundle Reference", "बंडल संदर्भ")} value={bundleTitle} onChangeText={setBundleTitle} placeholder="Bundle MAT-10A (35 booklets)" />
          <AppButton
            label={strings.tr("Log Bundle / Assign Evaluator", "बंडल दर्ज करें")}
            loading={mut.isPending}
            onPress={() =>
              void mut.mutateAsync({
                operation: "CREATE_RECORD",
                record: {
                  examinationId: examId || null,
                  kind: "ANSWER_SHEET_BUNDLE",
                  title: bundleTitle.trim() || "Answer Sheet Bundle",
                  description: "Collected answer booklets reconciled with exam attendance",
                  priority: "NORMAL",
                },
              }).then(() => {
                setBundleTitle("");
                setFeedback(strings.tr("Answer sheet bundle recorded.", "उत्तर पुस्तिका बंडल दर्ज किया गया।"));
              }).catch((e) => setError(toConciseErrorMessage(e)))
            }
          />
          {bundles.map((b) => (
            <View key={b.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <AppText variant="meta" style={{ flex: 1 }}>{b.title}</AppText>
              <ExamStatusBadge status={b.status} compact />
            </View>
          ))}
        </SurfaceGroup>
      ) : null}

      {mode === "supplementary" || mode === "promotions" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">
            {mode === "supplementary" ? strings.actions.supplementary : strings.actions.promotions}
          </AppText>
          <AppText variant="micro" tone="secondary">
            {mode === "supplementary"
              ? `${((supplementary.data as { records?: unknown[] } | undefined)?.records?.length ?? 0)} supplementary registration(s) tracked.`
              : `${((promotions.data as { recommendations?: unknown[] } | undefined)?.recommendations?.length ?? 0)} promotion recommendation(s) requiring explicit confirmation.`}
          </AppText>
        </SurfaceGroup>
      ) : null}

      {mode === "notices" || mode === "notifications" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.notices}</AppText>
          {mode === "notices" ? (
            <>
              <TextInputField label={strings.tr("Notice Title", "सूचना शीर्षक")} value={noticeTitle} onChangeText={setNoticeTitle} placeholder="Mathematics Seating Revised" />
              <TextInputField label={strings.tr("Notice Message", "सूचना विवरण")} value={noticeBody} onChangeText={setNoticeBody} placeholder="Check Hall 2 allocation notice." />
              <AppButton
                label={strings.tr("Publish Exam Notice", "परीक्षा सूचना भेजें")}
                loading={mut.isPending}
                onPress={() =>
                  void mut.mutateAsync({
                    operation: "CREATE_RECORD",
                    record: {
                      examinationId: examId || null,
                      kind: "EXAM_NOTICE",
                      title: noticeTitle.trim() || "Examination Notice",
                      description: noticeBody.trim() || "Official schedule update",
                      priority: "NORMAL",
                    },
                  }).then(() => {
                    setNoticeTitle("");
                    setNoticeBody("");
                    setFeedback(strings.tr("Notice queued to portal inbox.", "सूचना भेजी गई।"));
                  }).catch((e) => setError(toConciseErrorMessage(e)))
                }
              />
            </>
          ) : null}
          {notices.length === 0 ? (
            <EmptyState title={strings.tr("No notices yet.", "अभी कोई सूचना नहीं।")} />
          ) : (
            notices.map((n) => (
              <View key={n.id} style={{ gap: 2 }}>
                <AppText variant="buttonLabel">{n.title}</AppText>
                <AppText variant="micro" tone="secondary">{String(n.payload.description ?? "")}</AppText>
              </View>
            ))
          )}
        </SurfaceGroup>
      ) : null}

      {mode === "reports" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.reports}</AppText>
          {caps.canExport && ws.data ? (
            <AppButton
              label={strings.tr("Generate Tabulation Summary CSV", "सारणीबद्ध CSV निर्यात करें")}
              onPress={() => setCsvPreview(exportControllerOverviewCsv(ws.data!))}
            />
          ) : null}
          {csvPreview ? (
            <AppText variant="micro" tone="secondary">
              {csvPreview}
            </AppText>
          ) : null}
        </SurfaceGroup>
      ) : null}

      {mode === "settings" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.actions.settings}</AppText>
          <SelectInput
            label={strings.tr("Appearance Theme", "थीम")}
            value={themePref}
            options={[
              { value: "system", label: strings.tr("System", "सिस्टम") },
              { value: "light", label: strings.tr("Premium White", "उजली थीम") },
              { value: "dark", label: strings.tr("Dark Slate", "गहरी थीम") },
            ]}
            onSelect={(val) => void setThemePref(val as "system" | "light" | "dark")}
          />
          <SelectInput
            label={strings.tr("Language", "भाषा")}
            value={strings.language}
            options={[
              { value: "en", label: "English" },
              { value: "hi", label: "हिन्दी (Hindi)" },
            ]}
            onSelect={(val) => void strings.setLanguage(val as "en" | "hi")}
          />
        </SurfaceGroup>
      ) : null}
    </ExamShell>
  );
}
