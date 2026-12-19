import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { validateMarkInput } from "@/features/academics/marks-validation";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  DatePickerField,
  EmptyState,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SelectInput,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface ClassroomOption {
  id: string;
  title: string;
  subjectId: string;
  academicSessionId: string;
  subject?: { id: string; name: string };
  academicClass?: { id: string; name: string };
  classSection?: { id: string; name: string } | null;
}

export default function TeacherHomeworkCreateScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const classroomsQ = useQuery({
    queryKey: ["teacher-lms-classrooms", epoch],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ classrooms?: ClassroomOption[] }>("/api/v1/school/lms/classrooms", { signal })
        .then((r) => r.classrooms ?? []),
  });

  const classrooms = useMemo(() => classroomsQ.data ?? [], [classroomsQ.data]);
  const [selectedClassroomId, setSelectedClassroomId] = useState("");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 86400_000).toISOString().slice(0, 10));
  const [maxMarks, setMaxMarks] = useState("20");
  const [assignmentType, setAssignmentType] = useState<"HOMEWORK" | "CLASSWORK" | "PROJECT">("HOMEWORK");
  const [submissionMode, setSubmissionMode] = useState<"TEXT" | "FILE_UPLOAD" | "MIXED" | "OFFLINE_NOTEBOOK">("TEXT");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected =
    classrooms.find((c) => c.id === selectedClassroomId) ?? classrooms[0] ?? null;

  const handleSave = async (publishNow: boolean) => {
    setError(null);
    if (busy) return;
    if (!selected) {
      setError(t("Select an assigned digital classroom."));
      return;
    }
    const academicSessionId =
      selected.academicSessionId || bootstrap?.academicSession.currentSession?.id;
    if (!academicSessionId) {
      setError(t("An active academic session is required."));
      return;
    }
    if (title.trim().length < 2 || instructions.trim().length < 2) {
      setError(t("Enter assignment title and instructions."));
      return;
    }
    const parsedCheck = validateMarkInput(maxMarks, 1000, "Maximum marks");
    if (!parsedCheck.valid) {
      setError(parsedCheck.message);
      return;
    }

    setBusy(true);
    try {
      const nowIso = new Date().toISOString();
      const res = await mobileApi.post<{ assignment?: { id: string } }>(
        "/api/v1/school/lms/assignments",
        {
          digitalClassroomId: selected.id,
          subjectId: selected.subjectId,
          academicSessionId,
          assignmentType,
          title: title.trim(),
          instructions: instructions.trim(),
          submissionMode,
          maxMarks: parsedCheck.value,
          assignedAtIso: nowIso,
          dueAtIso: `${dueDate}T23:59:00.000Z`,
          allowLateSubmission: true,
          status: "DRAFT",
        },
      );
      if (publishNow && res.assignment?.id) {
        await mobileApi.post(`/api/v1/school/lms/assignments/${res.assignment.id}/publish`, {});
      }
      await qc.invalidateQueries({ queryKey: ["teacher-assignments"] });
      await qc.invalidateQueries({ queryKey: ["teacher-dashboard"] });
      router.back();
    } catch (err) {
      setError(toConciseErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppScreen header={<ScreenHeader title={t("Create Homework")} showBack />}>
      {classroomsQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : classroomsQ.isError ? (
        <ApiQueryErrorState error={classroomsQ.error} onRetry={() => void classroomsQ.refetch()} />
      ) : classrooms.length === 0 ? (
        <EmptyState
          title={t("No active digital classrooms assigned")}
          description={t("Ask your school admin to enable a digital classroom for your assigned subject.")}
        />
      ) : (
        <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
          <SelectInput
            label={t("Classroom & Subject")}
            value={selected?.id ?? ""}
            options={classrooms.map((c) => ({
              label: [
                c.academicClass?.name ?? c.title,
                c.classSection?.name,
                c.subject?.name,
              ]
                .filter(Boolean)
                .join(" · "),
              value: c.id,
            }))}
            onSelect={setSelectedClassroomId}
          />
          <SelectInput
            label={t("Type")}
            value={assignmentType}
            options={[
              { label: t("Homework"), value: "HOMEWORK" },
              { label: t("Classwork"), value: "CLASSWORK" },
              { label: t("Project"), value: "PROJECT" },
            ]}
            onSelect={(v) => setAssignmentType(v as "HOMEWORK" | "CLASSWORK" | "PROJECT")}
          />
          <SelectInput
            label={t("Submission Mode")}
            value={submissionMode}
            options={[
              { label: t("Written / Text"), value: "TEXT" },
              { label: t("File / Photo Upload"), value: "FILE_UPLOAD" },
              { label: t("Text & File"), value: "MIXED" },
              { label: t("Offline Notebook"), value: "OFFLINE_NOTEBOOK" },
            ]}
            onSelect={(v) =>
              setSubmissionMode(v as "TEXT" | "FILE_UPLOAD" | "MIXED" | "OFFLINE_NOTEBOOK")
            }
          />
          <TextInputField
            label={t("Title")}
            required
            value={title}
            onChangeText={setTitle}
            placeholder={t("e.g., Fractions Practice Sheet 3")}
          />
          <TextInputField
            label={t("Instructions")}
            required
            value={instructions}
            onChangeText={setInstructions}
            placeholder={t("Clear step-by-step instructions for students")}
            multiline
            numberOfLines={4}
          />
          <DatePickerField label={t("Due Date")} value={dueDate} onChange={setDueDate} />
          <TextInputField
            label={t("Maximum Marks")}
            keyboardType="decimal-pad"
            value={maxMarks}
            onChangeText={setMaxMarks}
          />

          {error ? (
            <AppText variant="micro" color={colors.error} accessibilityLiveRegion="polite">
              {error}
            </AppText>
          ) : null}

          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <SecondaryButton
                label={t("Save Draft")}
                disabled={busy}
                onPress={() => void handleSave(false)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                label={busy ? t("Publishing...") : t("Publish")}
                loading={busy}
                disabled={busy}
                onPress={() => void handleSave(true)}
              />
            </View>
          </View>
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
