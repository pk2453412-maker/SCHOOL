import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, MobileApiError } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  EmptyState,
  FilterChip,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import { validateMarkInput } from "@/features/academics/marks-validation";

interface TeacherExamRow {
  id: string;
  title: string;
  status: string;
}

interface MarksWorkspacePayload {
  locked?: boolean;
  maxMarks?: number;
  entries?: Array<{
    candidateId: string;
    studentName: string;
    admissionNumber?: string;
    marksObtained?: number | null;
    attendanceState?: "PRESENT" | "ABSENT" | "MISSING";
  }>;
}

export default function TeacherMarksEntryScreen() {
  const queryClient = useQueryClient();
  const { spacing } = useAppTheme();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const examsQuery = useQuery({
    queryKey: ["teacher-marks-exams", epoch],
    queryFn: () =>
      mobileApi.get<{ examinations: TeacherExamRow[] }>(
        "/api/v1/school/self-service/teacher/marks/examinations",
      ),
  });

  const activeExamId = selectedExamId ?? examsQuery.data?.examinations?.[0]?.id ?? null;

  const workspaceQuery = useQuery({
    queryKey: ["teacher-marks-workspace", activeExamId, epoch],
    queryFn: () =>
      mobileApi.get<MarksWorkspacePayload>(
        `/api/v1/school/self-service/teacher/marks/${activeExamId}`,
      ),
    enabled: Boolean(activeExamId),
  });

  const saveMarks = useMutation({
    mutationFn: (submitForReview: boolean) => {
      const maxMarks = workspaceQuery.data?.maxMarks ?? 100;
      const entries = (workspaceQuery.data?.entries ?? []).map((entry) => {
        const raw = scores[entry.candidateId];
        let numeric = entry.marksObtained ?? null;
        if (raw !== undefined && raw !== "") {
          const validation = validateMarkInput(raw, maxMarks);
          if (!validation.valid) {
            throw new Error(validation.message);
          }
          numeric = validation.value;
        }
        return {
          candidateId: entry.candidateId,
          marksObtained: numeric,
          attendanceState: entry.attendanceState ?? "PRESENT",
        };
      });
      return mobileApi.post(
        `/api/v1/school/self-service/teacher/marks/${activeExamId}/bulk`,
        { submitForReview, entries },
      );
    },
    onSuccess: (_data, submitForReview) => {
      setNotice(submitForReview ? "Submitted for review." : "Draft saved.");
      void queryClient.invalidateQueries({ queryKey: ["teacher-marks-workspace"] });
    },
    onError: (err) => {
      setNotice(err instanceof MobileApiError ? err.message : "Could not save marks.");
    },
  });

  const exams = examsQuery.data?.examinations ?? [];
  const entries = workspaceQuery.data?.entries ?? [];
  const locked = Boolean(workspaceQuery.data?.locked);

  return (
    <AppScreen
      refreshing={workspaceQuery.isRefetching}
      onRefresh={() => void workspaceQuery.refetch()}
      header={<ScreenHeader title="Marks entry" showBack />}
    >
      {exams.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          {exams.map((ex) => (
            <FilterChip
              key={ex.id}
              label={ex.title}
              selected={ex.id === activeExamId}
              onPress={() => setSelectedExamId(ex.id)}
            />
          ))}
        </ScrollView>
      ) : null}

      <Toast message={notice} tone="info" onDismiss={() => setNotice(null)} />

      {examsQuery.isLoading || workspaceQuery.isLoading ? (
        <ListSkeleton rows={5} />
      ) : examsQuery.isError ? (
        <ApiQueryErrorState error={examsQuery.error} onRetry={() => void examsQuery.refetch()} />
      ) : workspaceQuery.isError ? (
        <ApiQueryErrorState error={workspaceQuery.error} onRetry={() => void workspaceQuery.refetch()} />
      ) : !activeExamId || entries.length === 0 ? (
        <EmptyState title="No assigned mark sheets" />
      ) : (
        <View style={{ gap: spacing.md }}>
          {locked ? (
            <Toast message="Mark sheet is locked after submission." tone="warning" />
          ) : null}

          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
            {entries.map((entry) => (
              <View key={entry.candidateId} style={{ gap: spacing.xs }}>
                <AppText variant="rowTitle">{entry.studentName}</AppText>
                <TextInputField
                  label={`Marks (${entry.admissionNumber ?? entry.attendanceState ?? "PRESENT"} · Max ${workspaceQuery.data?.maxMarks ?? 100})`}
                  editable={!locked}
                  keyboardType="numeric"
                  value={
                    scores[entry.candidateId] ??
                    (typeof entry.marksObtained === "number" ? String(entry.marksObtained) : "")
                  }
                  onChangeText={(txt) =>
                    setScores((prev) => ({ ...prev, [entry.candidateId]: txt }))
                  }
                />
              </View>
            ))}
          </SurfaceGroup>

          {!locked ? (
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <SecondaryButton
                  label="Save draft"
                  loading={saveMarks.isPending}
                  onPress={() => saveMarks.mutate(false)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label="Submit"
                  loading={saveMarks.isPending}
                  onPress={() => saveMarks.mutate(true)}
                />
              </View>
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
