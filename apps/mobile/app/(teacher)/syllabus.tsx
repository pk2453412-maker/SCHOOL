import React, { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BottomSheet,
  EmptyState,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface SyllabusRow {
  id: string;
  subject?: { name: string };
  academicClass?: { name: string };
  versions?: Array<{
    chapters: Array<{
      id: string;
      title: string;
      topics?: Array<{ id: string; title: string }>;
      progressRecords?: Array<{
        status: string;
        completedTopics: number;
      }>;
    }>;
  }>;
}

export default function TeacherSyllabusScreen() {
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const sylQ = useQuery({
    queryKey: ["teacher-syllabus", epoch],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ syllabuses?: SyllabusRow[] }>("/api/v1/school/lms/syllabus", { signal })
        .then((r) => r.syllabuses ?? []),
  });

  const [editTarget, setEditTarget] = useState<{
    chapterId: string;
    title: string;
    totalTopics: number;
    completedTopics: number;
    status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "REVISION";
  } | null>(null);
  const [completedInput, setCompletedInput] = useState("0");
  const [statusInput, setStatusInput] = useState<"NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "REVISION">("IN_PROGRESS");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const updateMutation = useMutation({
    mutationFn: () =>
      mobileApi.post("/api/v1/school/lms/syllabus/progress", {
        syllabusChapterId: editTarget!.chapterId,
        status: statusInput,
        completedTopicsCount: Math.max(0, Math.min(editTarget!.totalTopics, Number(completedInput) || 0)),
        totalTopicsCount: Math.max(1, editTarget!.totalTopics),
      }),
    onSuccess: () => {
      setEditTarget(null);
      setToast({ text: t("Syllabus progress updated."), tone: "success" });
      void qc.invalidateQueries({ queryKey: ["teacher-syllabus"] });
      void qc.invalidateQueries({ queryKey: ["teacher-analytics"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const syllabuses = sylQ.data ?? [];

  return (
    <AppScreen
      refreshing={sylQ.isRefetching}
      onRefresh={() => void sylQ.refetch()}
      header={<ScreenHeader title={t("Syllabus Progress")} showBack />}
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} /> : null}

      {sylQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : sylQ.isError ? (
        <ApiQueryErrorState error={sylQ.error} onRetry={() => void sylQ.refetch()} />
      ) : syllabuses.length === 0 ? (
        <EmptyState title={t("No syllabus records assigned")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {syllabuses.map((syl) => {
            const chapters = syl.versions?.[0]?.chapters ?? [];
            return (
              <View key={syl.id} style={{ gap: spacing.sm }}>
                <SectionHeader
                  title={`${syl.academicClass?.name ?? ""} · ${syl.subject?.name ?? t("Subject")}`}
                />
                {chapters.length === 0 ? (
                  <EmptyState title={t("No chapters published")} />
                ) : (
                  <SurfaceGroup>
                    {chapters.map((ch, idx, arr) => {
                      const pr = ch.progressRecords?.[0];
                      const totalTopics = Math.max(1, ch.topics?.length ?? 1);
                      const completed = pr?.completedTopics ?? 0;
                      const st = (pr?.status ?? "NOT_STARTED") as
                        | "NOT_STARTED"
                        | "IN_PROGRESS"
                        | "COMPLETED"
                        | "REVISION";
                      return (
                        <ListRow
                          key={ch.id}
                          title={ch.title}
                          subtitle={`${completed}/${totalTopics} ${t("topics completed")}`}
                          trailing={
                            <StatusIndicator
                              label={st.replace(/_/g, " ")}
                              tone={st === "COMPLETED" ? "success" : st === "IN_PROGRESS" ? "accent" : "neutral"}
                              showIcon={false}
                            />
                          }
                          showChevron
                          showDivider={idx < arr.length - 1}
                          onPress={() => {
                            setCompletedInput(String(completed));
                            setStatusInput(st);
                            setEditTarget({
                              chapterId: ch.id,
                              title: ch.title,
                              totalTopics,
                              completedTopics: completed,
                              status: st,
                            });
                          }}
                        />
                      );
                    })}
                  </SurfaceGroup>
                )}
              </View>
            );
          })}
        </View>
      )}

      <BottomSheet
        visible={Boolean(editTarget)}
        title={editTarget?.title ?? t("Update Progress")}
        onClose={() => setEditTarget(null)}
      >
        <SelectInput
          label={t("Chapter Status")}
          value={statusInput}
          options={[
            { label: t("Not Started"), value: "NOT_STARTED" },
            { label: t("In Progress"), value: "IN_PROGRESS" },
            { label: t("Completed"), value: "COMPLETED" },
            { label: t("Revision"), value: "REVISION" },
          ]}
          onSelect={(v) => setStatusInput(v as "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "REVISION")}
        />
        <TextInputField
          label={`${t("Completed Topics")} (max ${editTarget?.totalTopics ?? 1})`}
          keyboardType="number-pad"
          value={completedInput}
          onChangeText={setCompletedInput}
        />
        <AppText variant="micro" tone="secondary">
          {t("Progress percentages are computed authoritatively on the school server.")}
        </AppText>
        <PrimaryButton
          label={updateMutation.isPending ? t("Saving...") : t("Save Progress")}
          loading={updateMutation.isPending}
          onPress={() => updateMutation.mutate()}
        />
      </BottomSheet>
    </AppScreen>
  );
}
