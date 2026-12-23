import React, { useState } from "react";
import { View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useNetInfo } from "@react-native-community/netinfo";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { inspectSeatingCapacityGap } from "@arclivo/examinations/controller";
import {
  AppButton,
  AppText,
  EmptyState,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useAuthStore } from "@/stores/auth.store";
import { ExamSeatingGrid, ExamStatusBadge, type HallSeatItem } from "../ExamBadges";
import { ExamScanner } from "../ExamScanner";
import { ExamShell } from "../ExamShell";
import { useExamControllerMutation, useExamControllerWorkspace, useExamLogistics } from "../exams-api";
import { useExamStrings } from "../exams-locale";
import { queueExamDraft } from "../exams-offline";

export function ExamCandidatesHallsScreen({
  mode,
}: {
  mode: "registration" | "halls" | "invigilators" | "attendance";
}) {
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const strings = useExamStrings();
  const isOffline = useNetInfo().isConnected === false;
  const bootstrap = useAuthStore((s) => s.bootstrap);

  const [selectedExamId, setSelectedExamId] = useState<string | undefined>(undefined);
  const ws = useExamControllerWorkspace(selectedExamId);
  const examId = selectedExamId ?? ws.data?.activeExamId ?? "";
  const logistics = useExamLogistics(examId || undefined);
  const ctrlMut = useExamControllerMutation();

  // Registration & Roll number preview
  const [rollPrefix, setRollPrefix] = useState("2027-X-");
  const [rollStart, setRollStart] = useState("1");
  const [rollPreview, setRollPreview] = useState<
    Array<{ studentId: string; studentName: string; admissionNumber: string; proposedRollNumber: string }>
  >([]);

  // Hall & Seat Grid state
  const [selectedSeat, setSelectedSeat] = useState<HallSeatItem | null>(null);
  const [showListView, setShowListView] = useState(false);

  // Invigilator Replacement
  const [selectedAssignmentId, setSelectedAssignmentId] = useState("");
  const [replacementEmpId, setReplacementEmpId] = useState("");
  const [replaceReason, setReplaceReason] = useState("Approved medical leave");

  // Incident report
  const [incidentTitle, setIncidentTitle] = useState("");
  const [incidentDesc, setIncidentDesc] = useState("");

  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const rooms = (logistics.data?.rooms ?? []) as Array<{
    id: string;
    examCapacity: number;
    rowsCount: number;
    columnsCount: number;
    isAvailableForExam: boolean;
    classroom?: { name: string; code: string; building?: string | null };
  }>;
  const seats = (logistics.data?.seats ?? []) as Array<HallSeatItem & { roomId: string }>;
  const invigilators = (logistics.data?.invigilators ?? []) as Array<{
    id: string;
    dutyRole: string;
    status: string;
    employee?: { displayName: string; employeeCode: string };
    room?: { classroom?: { name: string } };
    schedule?: { examDate: string; subject?: { name: string } };
  }>;
  const employees = (logistics.data?.employees ?? []) as Array<{ id: string; displayName: string; employeeCode: string }>;

  const activeRoom = rooms[0];
  const roomSeats = activeRoom ? seats.filter((s) => s.roomId === activeRoom.id) : seats;
  const capSummary = inspectSeatingCapacityGap({
    rooms: rooms.map((r) => ({
      id: r.id,
      name: r.classroom?.name ?? r.id,
      examCapacity: r.examCapacity,
      isAvailableForExam: r.isAvailableForExam,
    })),
    totalCandidates: ws.data?.overview.registeredStudents ?? 0,
  });

  async function runEligibilityAndRollPreview(confirm: boolean) {
    if (!examId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.examEligibility, { examinationId: examId });
      const res = (await ctrlMut.mutateAsync({
        operation: "ALLOCATE_ROLL_NUMBERS",
        examinationId: examId,
        prefix: rollPrefix,
        startingNumber: Number(rollStart) || 1,
        padLength: 3,
        confirm,
      })) as { preview?: typeof rollPreview; allocatedCount?: number };
      setRollPreview(res.preview ?? []);
      setFeedback(
        confirm
          ? strings.tr(`Allocated ${res.allocatedCount ?? 0} roll numbers safely.`, `${res.allocatedCount ?? 0} अनुक्रमांक आवंटित किए गए।`)
          : strings.tr("Preview ready. Confirm to save without changing admission numbers.", "पूर्वावलोकन तैयार है।"),
      );
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function generateSeatingPlan() {
    if (!examId) return;
    setBusy(true);
    setError("");
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.examSeating(examId), { interleaveClasses: true });
      setFeedback(strings.tr("Draft seating plan generated.", "बैठक व्यवस्था मसौदा तैयार किया गया।"));
      await qc.invalidateQueries({ queryKey: ["exam"] });
    } catch (e) {
      setError(toConciseErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function submitIncident() {
    if (!incidentTitle.trim()) return;
    setBusy(true);
    setError("");
    try {
      if (isOffline) {
        await queueExamDraft({
          scope: `${bootstrap?.school?.id ?? "s"}:${bootstrap?.user.id ?? "u"}`,
          actionType: "EXAM_INCIDENT_DRAFT",
          examinationId: examId || null,
          title: incidentTitle.trim(),
          payload: { description: incidentDesc.trim() || "Confidential exam hall incident", priority: "HIGH" },
        });
        setFeedback(strings.tr("Incident saved offline safely for sync.", "घटना ऑफलाइन सहेजी गई।"));
      } else {
        await ctrlMut.mutateAsync({
          operation: "CREATE_RECORD",
          record: {
            examinationId: examId || null,
            kind: "EXAM_INCIDENT",
            title: incidentTitle.trim(),
            description: incidentDesc.trim() || "Confidential incident report without auto-penalty",
            priority: "HIGH",
            confidential: true,
            data: { penaltyAppliedAutomatically: false },
          },
        });
        setFeedback(strings.tr("Confidential incident logged for controller review.", "गोपनीय घटना दर्ज की गई।"));
      }
      setIncidentTitle("");
      setIncidentDesc("");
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
        mode === "registration"
          ? strings.actions.registration
          : mode === "halls"
            ? strings.actions.rooms
            : mode === "invigilators"
              ? strings.actions.invigilators
              : strings.actions.attendance
      }
      showBack
      data={ws.data}
      selectedExamId={examId}
      onSelectExamId={setSelectedExamId}
      isOffline={isOffline}
    >
      {error ? <AppText variant="micro" color="error">{error}</AppText> : null}
      {feedback ? <AppText variant="micro" color="success">{feedback}</AppText> : null}

      {mode === "registration" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">
            {strings.tr("Eligibility & Exam Roll Allocation", "पात्रता व परीक्षा अनुक्रमांक आवंटन")}
          </AppText>
          <TextInputField label={strings.tr("Roll Number Prefix", "अनुक्रमांक उपसर्ग")} value={rollPrefix} onChangeText={setRollPrefix} />
          <TextInputField label={strings.tr("Starting Number", "प्रारंभिक संख्या")} value={rollStart} onChangeText={setRollStart} keyboardType="numeric" />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <AppButton label={strings.tr("Preview Roll Numbers", "पूर्वावलोकन देखें")} loading={busy} onPress={() => void runEligibilityAndRollPreview(false)} />
            <AppButton label={strings.tr("Confirm Allocation", "आवंटन सहेजें")} variant="secondary" loading={busy} onPress={() => void runEligibilityAndRollPreview(true)} />
          </View>
          {rollPreview.map((row) => (
            <AppText key={row.studentId} variant="micro" tone="secondary">
              {row.proposedRollNumber} → {row.studentName} ({strings.tr("Adm", "प्रवेश")}: {row.admissionNumber})
            </AppText>
          ))}
        </SurfaceGroup>
      ) : null}

      {mode === "halls" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <AppText variant="rowTitle">{strings.tr("Visual Hall & Seating Layout", "परीक्षा कक्ष व बैठक मानचित्र")}</AppText>
            <AppButton
              label={showListView ? strings.tr("Grid View", "ग्रिड दृश्य") : strings.tr("List View", "सूची दृश्य")}
              compact
              variant="secondary"
              onPress={() => setShowListView((v) => !v)}
            />
          </View>
          {!capSummary.sufficient ? (
            <StatusIndicator
              label={strings.tr(`Shortfall: ${capSummary.shortage} unassigned seat(s)`, `${capSummary.shortage} सीट की कमी है`)}
              tone="error"
            />
          ) : (
            <StatusIndicator label={strings.tr("Room Capacity Sufficient", "कक्ष क्षमता पर्याप्त है")} tone="success" />
          )}
          <AppButton label={strings.tr("Auto Generate Seating Draft", "स्वतः बैठक मसौदा बनाएँ")} loading={busy} onPress={() => void generateSeatingPlan()} />
          {!showListView && activeRoom ? (
            <ExamSeatingGrid
              rowsCount={activeRoom.rowsCount || 5}
              columnsCount={activeRoom.columnsCount || 4}
              seats={roomSeats}
              selectedSeatId={selectedSeat?.id}
              onSelectSeat={async (seat, row, col) => {
                if (!selectedSeat) {
                  if (seat) setSelectedSeat(seat);
                  return;
                }
                if (!seat && examId) {
                  try {
                    await ctrlMut.mutateAsync({
                      operation: "MOVE_SEAT",
                      examinationId: examId,
                      seatId: selectedSeat.id,
                      targetRoomId: activeRoom.id,
                      targetRowIndex: row,
                      targetColIndex: col,
                    });
                    setSelectedSeat(null);
                    setFeedback(strings.tr("Seat updated safely.", "सीट सफलतापूर्वक बदली गई।"));
                  } catch (e) {
                    setError(toConciseErrorMessage(e));
                  }
                } else {
                  setSelectedSeat(seat);
                }
              }}
            />
          ) : (
            roomSeats.map((s) => (
              <AppText key={s.id} variant="meta">
                {s.seatCode} — {s.candidate?.examRollNumber ?? "TBD"} ({s.student?.preferredDisplayName ?? "Candidate"})
              </AppText>
            ))
          )}
        </SurfaceGroup>
      ) : null}

      {mode === "invigilators" ? (
        <SurfaceGroup style={{ gap: spacing.sm }}>
          <AppText variant="rowTitle">{strings.tr("Invigilator Duties & Leave Replacement", "कक्ष निरीक्षक ड्यूटी व प्रतिस्थापन")}</AppText>
          {invigilators.length === 0 ? (
            <EmptyState title={strings.tr("No invigilator duties assigned yet.", "अभी कोई ड्यूटी आवंटित नहीं है।")} />
          ) : (
            invigilators.map((inv) => (
              <SurfaceGroup key={inv.id} style={{ gap: 4 }}>
                <AppText variant="buttonLabel">
                  {inv.employee?.displayName} ({inv.employee?.employeeCode})
                </AppText>
                <AppText variant="micro" tone="secondary">
                  {inv.room?.classroom?.name ?? "Room"} · {inv.schedule?.subject?.name ?? "Exam"} · {inv.dutyRole}
                </AppText>
                <ExamStatusBadge status={inv.status} compact />
              </SurfaceGroup>
            ))
          )}
          {invigilators.length > 0 && employees.length > 0 ? (
            <View style={{ gap: 8 }}>
              <SelectInput
                label={strings.tr("Assignment to Replace", "बदलने हेतु ड्यूटी")}
                value={selectedAssignmentId || invigilators[0]!.id}
                options={invigilators.map((i) => ({
                  value: i.id,
                  label: `${i.employee?.displayName ?? "Staff"} (${i.room?.classroom?.name ?? "Room"})`,
                }))}
                onSelect={setSelectedAssignmentId}
              />
              <SelectInput
                label={strings.tr("Replacement Staff", "वैकल्पिक शिक्षक")}
                value={replacementEmpId || employees[0]!.id}
                options={employees.map((e) => ({ value: e.id, label: `${e.displayName} (${e.employeeCode})` }))}
                onSelect={setReplacementEmpId}
              />
              <TextInputField label={strings.tr("Replacement Reason", "कारण")} value={replaceReason} onChangeText={setReplaceReason} />
              <AppButton
                label={strings.tr("Replace with Conflict Check", "टकराव जाँच के साथ बदलें")}
                loading={busy}
                onPress={async () => {
                  try {
                    await ctrlMut.mutateAsync({
                      operation: "REPLACE_INVIGILATOR",
                      assignmentId: selectedAssignmentId || invigilators[0]!.id,
                      replacementEmployeeId: replacementEmpId || employees[0]!.id,
                      reason: replaceReason,
                    });
                    setFeedback(strings.tr("Replacement recorded cleanly.", "प्रतिस्थापन सहेजा गया।"));
                  } catch (e) {
                    setError(toConciseErrorMessage(e));
                  }
                }}
              />
            </View>
          ) : null}
        </SurfaceGroup>
      ) : null}

      {mode === "attendance" ? (
        <>
          <ExamScanner examinationId={examId} />
          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.tr("Confidential Examination Incident Log", "गोपनीय परीक्षा घटना पंजी")}</AppText>
            <AppText variant="micro" tone="secondary">
              {strings.tr(
                "No penalty or zero mark is ever applied automatically prior to controller review.",
                "समीक्षा से पहले कोई दंड या शून्य अंक स्वतः लागू नहीं होता।",
              )}
            </AppText>
            <TextInputField label={strings.tr("Incident Summary", "घटना शीर्षक")} value={incidentTitle} onChangeText={setIncidentTitle} placeholder="Late arrival / Misconduct allegation" />
            <TextInputField label={strings.tr("Details", "विवरण")} value={incidentDesc} onChangeText={setIncidentDesc} placeholder="Room & witness observation" />
            <AppButton label={strings.tr("Record Incident", "घटना दर्ज करें")} loading={busy} onPress={() => void submitIncident()} />
          </SurfaceGroup>
        </>
      ) : null}
    </ExamShell>
  );
}
