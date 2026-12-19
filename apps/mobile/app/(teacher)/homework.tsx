import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Send } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useTeacherAssignments } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherHomeworkScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [toast, setToast] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const hwQ = useTeacherAssignments();
  const list = useMemo(() => {
    const raw = hwQ.data ?? [];
    if (statusFilter === "ALL") return raw;
    return raw.filter((a) => a.status === statusFilter);
  }, [hwQ.data, statusFilter]);

  const publishDraft = useMutation({
    mutationFn: (assignmentId: string) =>
      mobileApi.post(`/api/v1/school/lms/assignments/${assignmentId}/publish`, {}),
    onSuccess: () => {
      setToast({ text: t("Homework published to students and parents."), tone: "success" });
      void qc.invalidateQueries({ queryKey: ["teacher-assignments"] });
      void qc.invalidateQueries({ queryKey: ["teacher-dashboard"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  const transitionHw = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "CLOSE" | "CANCEL" }) =>
      mobileApi.post(`/api/v1/school/lms/assignments/${id}`, { action }),
    onSuccess: () => {
      setToast({ text: t("Assignment status updated."), tone: "success" });
      void qc.invalidateQueries({ queryKey: ["teacher-assignments"] });
    },
    onError: (err) => setToast({ text: toConciseErrorMessage(err), tone: "error" }),
  });

  return (
    <AppScreen
      refreshing={hwQ.isRefetching}
      onRefresh={() => void hwQ.refetch()}
      header={
        <ScreenHeader
          title={t("Homework")}
          showBack
          rightAction={
            <PrimaryButton
              label={t("New")}
              compact
              onPress={() => router.push("/(teacher)/homework-create")}
              icon={<Plus size={14} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
            />
          }
        />
      }
    >
      {toast ? <Toast message={toast.text} tone={toast.tone} /> : null}

      <SecondaryButton
        label={t("Submission Review Queue")}
        compact
        onPress={() => router.push("/(teacher)/submission-review")}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {[
          { key: "ALL", label: t("All") },
          { key: "DRAFT", label: t("Drafts") },
          { key: "PUBLISHED", label: t("Published") },
          { key: "CLOSED", label: t("Closed") },
        ].map((f) => (
          <FilterChip
            key={f.key}
            label={f.label}
            selected={statusFilter === f.key}
            onPress={() => setStatusFilter(f.key)}
          />
        ))}
      </ScrollView>

      {hwQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : hwQ.isError ? (
        <ApiQueryErrorState error={hwQ.error} onRetry={() => void hwQ.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          title={t("No homework found")}
          actionLabel={t("Create Homework")}
          onAction={() => router.push("/(teacher)/homework-create")}
        />
      ) : (
        <SurfaceGroup>
          {list.map((a, idx, arr) => (
            <View key={a.id}>
              <ListRow
                title={a.title}
                subtitle={[
                  a.subject?.name,
                  a.academicClass?.name,
                  a.dueAt ? `${t("Due")}: ${a.dueAt.slice(0, 10)}` : null,
                  typeof a._count?.submissions === "number"
                    ? `${a._count.submissions} ${t("submissions")}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={a.status}
                    tone={
                      a.status === "PUBLISHED"
                        ? "success"
                        : a.status === "DRAFT"
                          ? "warning"
                          : "neutral"
                    }
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={false}
                onPress={() =>
                  router.push({
                    pathname: "/(teacher)/homework/[id]",
                    params: { id: a.id },
                  })
                }
              />
              {a.status === "DRAFT" || a.status === "PUBLISHED" ? (
                <View
                  style={{
                    flexDirection: "row",
                    gap: spacing.sm,
                    paddingHorizontal: spacing.lg,
                    paddingBottom: spacing.md,
                    borderBottomWidth: idx < arr.length - 1 ? 1 : 0,
                    borderBottomColor: colors.divider,
                  }}
                >
                  {a.status === "DRAFT" ? (
                    <PrimaryButton
                      label={t("Publish")}
                      compact
                      loading={publishDraft.isPending}
                      onPress={() => publishDraft.mutate(a.id)}
                      icon={<Send size={13} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                    />
                  ) : (
                    <>
                      <SecondaryButton
                        label={t("Review Submissions")}
                        compact
                        onPress={() =>
                          router.push({
                            pathname: "/(teacher)/submission-review",
                            params: { assignmentId: a.id },
                          })
                        }
                      />
                      <SecondaryButton
                        label={t("Close")}
                        compact
                        disabled={transitionHw.isPending}
                        onPress={() => transitionHw.mutate({ id: a.id, action: "CLOSE" })}
                      />
                    </>
                  )}
                </View>
              ) : null}
            </View>
          ))}
        </SurfaceGroup>
      )}
    </AppScreen>
  );
}
