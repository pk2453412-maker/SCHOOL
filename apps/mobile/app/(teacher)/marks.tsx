import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, MobileApiError } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppInput, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { useAppTheme } from "@/theme/ThemeProvider";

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
  const { colors, radius } = useAppTheme();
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
      const entries = (workspaceQuery.data?.entries ?? []).map((entry) => {
        const raw = scores[entry.candidateId];
        const numeric = raw !== undefined && raw !== "" ? Number.parseFloat(raw) : entry.marksObtained ?? null;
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
      setNotice(submitForReview ? "Marks submitted for moderation/review." : "Marks draft saved.");
      void queryClient.invalidateQueries({ queryKey: ["teacher-marks-workspace"] });
    },
    onError: (err) => {
      setNotice(err instanceof MobileApiError ? err.message : "Could not save examination marks.");
    },
  });

  const exams = examsQuery.data?.examinations ?? [];
  const entries = workspaceQuery.data?.entries ?? [];
  const locked = Boolean(workspaceQuery.data?.locked);

  return (
    <AppScreen
      refreshing={workspaceQuery.isRefetching}
      onRefresh={() => void workspaceQuery.refetch()}
      header={<AppHeader title="Examination Marks Entry" showBack />}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {exams.map((ex) => {
          const active = ex.id === activeExamId;
          return (
            <Pressable
              key={ex.id}
              onPress={() => setSelectedExamId(ex.id)}
              style={{
                borderWidth: 1,
                borderColor: active ? colors.accent : colors.border,
                backgroundColor: active ? colors.accentSoft : colors.card,
                borderRadius: radius.pill,
                paddingHorizontal: 12,
                paddingVertical: 7,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: active ? colors.accent : colors.text }}>
                {ex.title}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {notice ? <Text style={{ fontSize: 13, fontWeight: "600", color: colors.accent }}>{notice}</Text> : null}

      {examsQuery.isLoading || workspaceQuery.isLoading ? (
        <AppSkeleton lines={5} height={46} />
      ) : examsQuery.isError || workspaceQuery.isError ? (
        <AppErrorState message="Could not load marks entry sheet." />
      ) : !activeExamId || entries.length === 0 ? (
        <AppEmptyState
          title="No assigned marks sheets"
          description="Only examinations and subjects directly assigned to you appear here. Locked or published marks cannot be edited on mobile."
        />
      ) : (
        <View style={{ gap: 12 }}>
          {locked ? (
            <AppCard title="Marks Sheet Locked">
              <Text style={{ fontSize: 12, color: colors.danger }}>
                This mark sheet is locked/published and cannot be edited directly.
              </Text>
            </AppCard>
          ) : null}

          {entries.map((entry) => (
            <AppCard
              key={entry.candidateId}
              title={entry.studentName}
              subtitle={entry.admissionNumber ?? entry.attendanceState ?? "PRESENT"}
            >
              <AppInput
                label={`Marks (Max ${workspaceQuery.data?.maxMarks ?? 100})`}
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
            </AppCard>
          ))}

          {!locked ? (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Save Draft"
                  variant="secondary"
                  loading={saveMarks.isPending}
                  onPress={() => saveMarks.mutate(false)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Submit for Review"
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
