import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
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
import { ExamStatusBadge } from "../ExamBadges";
import { ExamShell } from "../ExamShell";
import {
  useExamCapabilities,
  useExamControllerWorkspace,
  useExamCreationOptions,
  useExamLogistics,
} from "../exams-api";
import { useExamStrings } from "../exams-locale";

export function ExamPlanningScreen({
  mode,
}: {
  mode: "list" | "create" | "calendar" | "timetable";
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const strings = useExamStrings();
  const caps = useExamCapabilities();

  const [selectedExamId, setSelectedExamId] = useState<string | undefined>(undefined);
  const ws = useExamControllerWorkspace(selectedExamId);
  const options = useExamCreationOptions();
  const examId = selectedExamId ?? ws.data?.activeExamId ?? "";
  const logistics = useExamLogistics(examId || undefined);

  // Creation wizard state
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [examName, setExamName] = useState("");
  const [examCode, setExamCode] = useState("");
  const [typeId, setTypeId] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [startDate, setStartDate] = useState("2027-03-01");
  const [endDate, setEndDate] = useState("2027-03-15");
  const [maxMarks, setMaxMarks] = useState("100");
  const [passingMarks, setPassingMarks] = useState("33");

  // Timetable state
  const [schedDate, setSchedDate] = useState("2027-03-02");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const optsData = (options.data ?? {}) as {
    branches?: Array<{ id: string; name: string }>;
    sessions?: Array<{ id: string; name: string }>;
    examinationTypes?: Array<{ id: string; name: string }>;
    classes?: Array<{ id: string; name: string }>;
    subjects?: Array<{ id: string; name: string; code: string }>;
  };

  const schedules = (logistics.data?.schedules ?? []) as Array<{
    id: string;
    examDate: string;
    startMinute: number;
    endMinute: number;
    academicClass?: { name: string };
    subject?: { name: string; code: string };
    examinationRoom?: { classroom?: { name: string } | null } | null;
    scheduleVersion?: { versionNumber: number; status: string } | null;
  }>;

  const groupedCalendar = useMemo(() => {
    const map = new Map<string, typeof schedules>();
    for (const s of schedules) {
      const day = String(s.examDate).slice(0, 10);
      const list = map.get(day) ?? [];
      list.push(s);
      map.set(day, list);
    }
    return [...map.entries()];
  }, [schedules]);

  async function handleCreateExamination() {
    setBusy(true);
    setError("");
    try {
      const cls = optsData.classes?.[0];
      const sub = optsData.subjects?.[0];
      if (!cls || !sub) {
        throw new Error("School class and subject master data is required first.");
      }
      await mobileApi.post(MOBILE_ENDPOINTS.examinations, {
        name: examName.trim() || "Annual Examination 2027",
        code: examCode.trim() || `EX-${Date.now().toString().slice(-4)}`,
        examinationTypeId: typeId || optsData.examinationTypes?.[0]?.id,
        academicSessionId: sessionId || optsData.sessions?.[0]?.id,
        branchId: branchId || optsData.branches?.[0]?.id,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        classIds: [cls.id],
        subjects: [
          {
            academicClassId: cls.id,
            subjectId: sub.id,
            maxMarks: Number(maxMarks) || 100,
            passingMarks: Number(passingMarks) || 33,
            theoryMarks: Number(maxMarks) || 100,
            practicalMarks: 0,
            internalMarks: 0,
            durationMinutes: 180,
          },
        ],
      });
      setFeedback(strings.tr("Examination created successfully.", "परीक्षा सफलतापूर्वक बनाई गई।"));
      await qc.invalidateQueries({ queryKey: ["exam"] });
      router.replace("/(roles)/exams-list");
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleAutoScheduleDraft() {
    if (!examId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.examSchedule(examId), {
        autoGenerate: true,
        startDate: schedDate,
      });
      setFeedback(strings.tr("Draft timetable generated for review.", "समीक्षा हेतु मसौदा समय सारणी तैयार है।"));
      await qc.invalidateQueries({ queryKey: ["exam"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function handlePublishTimetable() {
    if (!examId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.examPublishSchedule(examId), {
        notifyUsers: true,
      });
      setFeedback(strings.tr("Published timetable to students, parents & teachers.", "समय सारणी प्रकाशित कर दी गई है।"));
      await qc.invalidateQueries({ queryKey: ["exam"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ExamShell
      activeTab="exams"
      title={
        mode === "create"
          ? strings.actions.createExam
          : mode === "calendar"
            ? strings.tr("Examination Calendar", "परीक्षा कैलेंडर")
            : mode === "timetable"
              ? strings.actions.timetable
              : strings.tr("Examinations Directory", "परीक्षा सूची")
      }
      showBack={mode !== "list"}
      data={ws.data}
      selectedExamId={examId}
      onSelectExamId={setSelectedExamId}
      refreshing={ws.isRefetching || logistics.isRefetching}
      onRefresh={() => {
        void ws.refetch();
        void logistics.refetch();
      }}
    >
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {feedback ? <AppText variant="micro" color="success">{feedback}</AppText> : null}

      {mode === "list" ? (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {caps.canCreate ? (
              <AppButton label={strings.actions.createExam} onPress={() => router.push("/(roles)/exams-create")} />
            ) : null}
            <AppButton label={strings.actions.timetable} variant="secondary" onPress={() => router.push("/(roles)/exams-timetable")} />
            <AppButton label={strings.tr("Calendar", "कैलेंडर")} variant="secondary" onPress={() => router.push("/(roles)/exams-calendar")} />
            <AppButton label={strings.actions.registration} variant="secondary" onPress={() => router.push("/(roles)/exams-registration")} />
            <AppButton label={strings.actions.questionPapers} variant="secondary" onPress={() => router.push("/(roles)/exams-papers")} />
            <AppButton label={strings.actions.rooms} variant="secondary" onPress={() => router.push("/(roles)/exams-halls")} />
            <AppButton label={strings.actions.invigilators} variant="secondary" onPress={() => router.push("/(roles)/exams-invigilators")} />
            <AppButton label={strings.actions.attendance} variant="secondary" onPress={() => router.push("/(roles)/exams-attendance")} />
          </View>

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.tr("Configured Examinations", "निर्धारित परीक्षाएँ")}</AppText>
            {(ws.data?.examinations ?? []).length === 0 ? (
              <EmptyState title={strings.dashboard.noExams} />
            ) : (
              (ws.data?.examinations ?? []).map((ex) => (
                <SurfaceGroup key={ex.id} style={{ gap: 6 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <AppText variant="buttonLabel" style={{ flex: 1 }}>
                      {ex.name} ({ex.code})
                    </AppText>
                    <ExamStatusBadge status={ex.status} compact />
                  </View>
                  <AppText variant="micro" tone="secondary">
                    {ex.startDate.slice(0, 10)} → {ex.endDate.slice(0, 10)} · {ex._count?.candidates ?? 0}{" "}
                    {strings.tr("candidates", "छात्र")} · {ex._count?.schedules ?? 0}{" "}
                    {strings.tr("papers scheduled", "विषय निर्धारित")}
                  </AppText>
                </SurfaceGroup>
              ))
            )}
          </SurfaceGroup>
        </>
      ) : null}

      {mode === "create" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">
            {strings.tr(`Guided Wizard — Step ${step} of 5`, `निर्देशित चरण — ${step} / 5`)}
          </AppText>
          {step === 1 ? (
            <>
              <TextInputField label={strings.tr("Examination Name", "परीक्षा का नाम")} value={examName} onChangeText={setExamName} placeholder="Annual Board Exam 2027" />
              <TextInputField label={strings.tr("Examination Code", "परीक्षा कोड")} value={examCode} onChangeText={setExamCode} placeholder="ANN-2027" />
              <SelectInput
                label={strings.tr("Examination Type", "परीक्षा प्रकार")}
                value={typeId || optsData.examinationTypes?.[0]?.id || ""}
                options={(optsData.examinationTypes ?? []).map((t) => ({ value: t.id, label: t.name }))}
                onSelect={setTypeId}
              />
            </>
          ) : null}
          {step === 2 ? (
            <>
              <SelectInput
                label={strings.header.session}
                value={sessionId || optsData.sessions?.[0]?.id || ""}
                options={(optsData.sessions ?? []).map((s) => ({ value: s.id, label: s.name }))}
                onSelect={setSessionId}
              />
              <SelectInput
                label={strings.header.branch}
                value={branchId || optsData.branches?.[0]?.id || ""}
                options={(optsData.branches ?? []).map((b) => ({ value: b.id, label: b.name }))}
                onSelect={setBranchId}
              />
              <AppText variant="micro" tone="secondary">
                {strings.tr(
                  `${optsData.classes?.length ?? 0} class(es) available for enrollment.`,
                  `${optsData.classes?.length ?? 0} कक्षाएँ उपलब्ध हैं।`,
                )}
              </AppText>
            </>
          ) : null}
          {step === 3 ? (
            <>
              <TextInputField label={strings.tr("Maximum Marks", "पूर्णांक")} value={maxMarks} onChangeText={setMaxMarks} keyboardType="numeric" />
              <TextInputField label={strings.tr("Minimum Passing Marks", "न्यूनतम उत्तीर्णांक")} value={passingMarks} onChangeText={setPassingMarks} keyboardType="numeric" />
            </>
          ) : null}
          {step === 4 ? (
            <>
              <TextInputField label={strings.tr("Start Date (YYYY-MM-DD)", "प्रारंभ तिथि")} value={startDate} onChangeText={setStartDate} />
              <TextInputField label={strings.tr("End Date (YYYY-MM-DD)", "समाप्ति तिथि")} value={endDate} onChangeText={setEndDate} />
            </>
          ) : null}
          {step === 5 ? (
            <AppText variant="bodyMedium">
              {strings.tr(
                `Review: ${examName || "Annual Exam"} (${startDate} to ${endDate}), Max ${maxMarks}, Pass ${passingMarks}.`,
                `समीक्षा: ${examName || "वार्षिक परीक्षा"} (${startDate} से ${endDate}), पूर्णांक ${maxMarks}, उत्तीर्ण ${passingMarks}।`,
              )}
            </AppText>
          ) : null}
          <View style={{ flexDirection: "row", gap: 8 }}>
            {step > 1 ? (
              <AppButton label={strings.tr("Previous", "पिछला")} variant="secondary" onPress={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4 | 5)} />
            ) : null}
            {step < 5 ? (
              <AppButton label={strings.tr("Next Step", "अगला चरण")} onPress={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4 | 5)} />
            ) : (
              <AppButton label={strings.tr("Save Examination", "परीक्षा सहेजें")} loading={busy} onPress={() => void handleCreateExamination()} />
            )}
          </View>
        </SurfaceGroup>
      ) : null}

      {mode === "calendar" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.tr("Scheduled Examination Dates", "निर्धारित परीक्षा तिथियाँ")}</AppText>
          {groupedCalendar.length === 0 ? (
            <EmptyState title={strings.dashboard.noToday} />
          ) : (
            groupedCalendar.map(([day, items]) => (
              <View key={day} style={{ gap: 6 }}>
                <AppText variant="buttonLabel">{day}</AppText>
                {items.map((it) => (
                  <AppText key={it.id} variant="meta" tone="secondary">
                    • {it.academicClass?.name} — {it.subject?.name} ({it.examinationRoom?.classroom?.name ?? "Room TBD"})
                  </AppText>
                ))}
              </View>
            ))
          )}
        </SurfaceGroup>
      ) : null}

      {mode === "timetable" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.tr("Timetable & Conflict Control", "समय सारणी व टकराव जाँच")}</AppText>
          <TextInputField label={strings.tr("Start Date for Draft", "प्रारंभ तिथि")} value={schedDate} onChangeText={setSchedDate} />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <AppButton label={strings.tr("Generate Draft", "मसौदा बनाएँ")} loading={busy} onPress={() => void handleAutoScheduleDraft()} />
            <AppButton label={strings.tr("Publish Version", "संस्करण प्रकाशित करें")} variant="secondary" loading={busy} onPress={() => void handlePublishTimetable()} />
          </View>
          {schedules.map((sch) => (
            <View key={sch.id} style={{ paddingVertical: 6, gap: 4 }}>
              <AppText variant="bodyMedium">
                {String(sch.examDate).slice(0, 10)} · {sch.academicClass?.name} · {sch.subject?.name}
              </AppText>
              <ExamStatusBadge status={sch.scheduleVersion?.status ?? "DRAFT"} compact />
            </View>
          ))}
        </SurfaceGroup>
      ) : null}
    </ExamShell>
  );
}
