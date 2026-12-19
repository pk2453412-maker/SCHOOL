import React from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

interface QuizRow {
  id: string;
  title: string;
  quizType: string;
  status: string;
  durationMinutes: number;
  maxMarks?: number | string;
  availableFrom?: string | null;
  availableUntil?: string | null;
  subject?: { name: string };
  academicClass?: { name: string };
  _count?: { attempts?: number };
}

export default function TeacherQuizzesScreen() {
  const qc = useQueryClient();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [toast, setToast] = React.useState<{ text: string; tone: "success" | "error" } | null>(null);

  const quizQ = useQuery({
    queryKey: ["teacher-quizzes", epoch],
    queryFn: ({ signal }) =>
      mobileApi
        .get<{ quizzes?: QuizRow[] }>("/api/v1/school/lms/quizzes", { signal })
        .then((r) => r.quizzes ?? []),
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => mobileApi.post(`/api/v1/school/lms/quizzes/${id}/publish`, {}),
    onSuccess: () => {
      setToast({ text: t("Assessment published."), tone: "success" });
      void qc.invalidateQueries({ queryKey: ["teacher-quizzes"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const quizzes = quizQ.data ?? [];

  return (
    <AppScreen
      refreshing={quizQ.isRefetching}
      onRefresh={() => void quizQ.refetch()}
      header={<ScreenHeader title={t("Online Assessments")} showBack />}
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} /> : null}

      {quizQ.isLoading ? (
        <ListSkeleton rows={4} />
      ) : quizQ.isError ? (
        <ApiQueryErrorState error={quizQ.error} onRetry={() => void quizQ.refetch()} />
      ) : quizzes.length === 0 ? (
        <EmptyState
          title={t("No quizzes or online assessments")}
          description={t("Confidential question banks and answer keys stay protected on the server.")}
        />
      ) : (
        <SurfaceGroup>
          {quizzes.map((qz, idx, arr) => (
            <View key={qz.id}>
              <ListRow
                title={qz.title}
                subtitle={[
                  qz.subject?.name,
                  qz.academicClass?.name,
                  `${qz.durationMinutes} min`,
                  typeof qz._count?.attempts === "number" ? `${qz._count.attempts} ${t("attempts")}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={qz.status}
                    tone={qz.status === "PUBLISHED" ? "success" : "warning"}
                    showIcon={false}
                  />
                }
                showDivider={qz.status !== "DRAFT" && idx < arr.length - 1}
              />
              {qz.status === "DRAFT" ? (
                <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                  <PrimaryButton
                    label={t("Publish Assessment")}
                    compact
                    loading={publishMutation.isPending}
                    onPress={() => publishMutation.mutate(qz.id)}
                  />
                </View>
              ) : null}
            </View>
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
