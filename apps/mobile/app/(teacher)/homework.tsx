import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { MOBILE_ENDPOINTS, createIdempotencyKey } from "@arclivo/api-client";
import {
  formatZonedDateTimeLabel,
  getSubmissionModeLabel,
} from "@arclivo/portal-core";
import { useRouter } from "expo-router";
import { BookOpen, Edit3, Eye, Plus, Send, Trash2 } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  AppScreen,
  AppText,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListSkeleton,
  MetricTile,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import {
  useInvalidateTeacherLms,
  useTeacherAssignments,
} from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

type HomeworkFilter = "ALL" | "PUBLISHED" | "SCHEDULED" | "DRAFT" | "CLOSED";

function statusTone(status: string): "success" | "warning" | "error" | "neutral" | "accent" {
  switch (status) {
    case "PUBLISHED":
      return "success";
    case "SCHEDULED":
      return "warning";
    case "DRAFT":
      return "neutral";
    case "CLOSED":
      return "accent";
    default:
      return "neutral";
  }
}

export default function TeacherHomeworkScreen() {
  const { colors, spacing } = useAppTheme();
  const { t, deviceLocaleTag } = useAppLocale();
  const router = useRouter();
  const schoolTz = useAuthStore((s) => s.bootstrap?.school.timezone ?? "Asia/Kolkata");

  const assignmentsQ = useTeacherAssignments();
  const invalidateLms = useInvalidateTeacherLms();

  const [statusFilter, setStatusFilter] = useState<HomeworkFilter>("ALL");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const assignments = assignmentsQ.data ?? [];

  const summary = useMemo(() => {
    let active = 0;
    let scheduled = 0;
    let drafts = 0;
    let pendingReviews = 0;
    for (const a of assignments) {
      if (a.status === "PUBLISHED") active += 1;
      if (a.status === "SCHEDULED") scheduled += 1;
      if (a.status === "DRAFT") drafts += 1;
      pendingReviews += a.pendingReviewCount ?? 0;
    }
    return { active, scheduled, drafts, pendingReviews };
  }, [assignments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((a) => {
      if (statusFilter !== "ALL" && a.status !== statusFilter) return false;
      if (q) {
        const hay = [
          a.title,
          a.subject?.name,
          a.academicClass?.name,
          a.classroom?.classSection?.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assignments, statusFilter, search]);

  async function handlePublish(id: string) {
    if (busyId) return;
    setBusyId(id);
    setActionError(null);
    setNotice(null);
    try {
      await mobileApi.post(
        MOBILE_ENDPOINTS.lmsAssignmentPublish(id),
        {},
        { idempotencyKey: createIdempotencyKey("hwpub") },
      );
      setNotice("Assignment published to students.");
      invalidateLms();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not publish draft.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDeleteDraft() {
    if (!deleteTargetId || busyId) return;
    setBusyId(deleteTargetId);
    setActionError(null);
    try {
      await mobileApi.del(MOBILE_ENDPOINTS.lmsAssignmentDetail(deleteTargetId));
      setDeleteTargetId(null);
      setNotice("Draft deleted.");
      invalidateLms();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not delete draft.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AppScreen
      refreshing={assignmentsQ.isRefetching}
      onRefresh={() => void assignmentsQ.refetch()}
      header={
        <ScreenHeader
          title={t("Homework & Review")}
          subtitle={`${assignments.length} ${t("Assignments")}`}
          showBack
          rightAction={
            <PrimaryButton
              label={t("Create")}
              compact
              icon={<Plus size={14} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
              onPress={() => router.push("/(teacher)/homework-create")}
            />
          }
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        {/* Summary Strip */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          <MetricTile label={t("Published")} value={summary.active} tone="success" />
          <MetricTile
            label={t("Pending Review")}
            value={summary.pendingReviews}
            tone={summary.pendingReviews > 0 ? "warning" : "primary"}
            onPress={() => router.push("/(teacher)/submission-review")}
          />
          <MetricTile label="Scheduled" value={summary.scheduled} tone="accent" />
          <MetricTile label={t("Drafts")} value={summary.drafts} />
        </View>

        {notice ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.success }}>
            <AppText variant="bodyMedium" color={colors.success}>
              {notice}
            </AppText>
          </SurfaceGroup>
        ) : null}

        {actionError ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.error }}>
            <AppText variant="bodyMedium" color={colors.error}>
              {actionError}
            </AppText>
          </SurfaceGroup>
        ) : null}

        <TextInputField
          value={search}
          onChangeText={setSearch}
          placeholder="Search homework, class or subject..."
        />

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
          {(["ALL", "PUBLISHED", "SCHEDULED", "DRAFT", "CLOSED"] as const).map((tab) => (
            <FilterChip
              key={tab}
              label={tab === "ALL" ? t("All") : tab}
              selected={statusFilter === tab}
              onPress={() => setStatusFilter(tab)}
            />
          ))}
        </View>

        <SectionHeader
          title={t("Assignments")}
          actionLabel="Review Submissions"
          onActionPress={() => router.push("/(teacher)/submission-review")}
        />

        {assignmentsQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : assignmentsQ.isError ? (
          <ErrorState
            message={assignmentsQ.error?.message}
            onRetry={() => void assignmentsQ.refetch()}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            title="No assignments found"
            description="Create homework, classwork, or project assignments for your classes."
            actionLabel={t("Create Homework")}
            onAction={() => router.push("/(teacher)/homework-create")}
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {filtered.map((item) => {
              const dueLabel = formatZonedDateTimeLabel(
                item.dueAt,
                item.schoolTimezone ?? schoolTz,
                deviceLocaleTag,
              );
              const pendingCount = item.pendingReviewCount ?? 0;
              const maxMarksVal =
                item.maxMarks !== null && item.maxMarks !== undefined ? Number(item.maxMarks) : 0;
              return (
                <SurfaceGroup key={item.id} style={{ padding: spacing.md, gap: spacing.sm }}>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: spacing.sm,
                    }}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="rowTitle" numberOfLines={2}>
                        {item.title}
                      </AppText>
                      <AppText variant="meta" tone="secondary">
                        {[
                          item.academicClass?.name,
                          item.classroom?.classSection?.name,
                          item.subject?.name,
                          item.assignmentType,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </AppText>
                    </View>
                    <StatusIndicator label={item.status} tone={statusTone(item.status)} />
                  </View>

                  <AppText variant="micro" tone="secondary">
                    {getSubmissionModeLabel(item.submissionMode ?? "TEXT")} ·{" "}
                    {maxMarksVal > 0 ? `${maxMarksVal} Marks` : "Ungraded"} · Due {dueLabel}
                  </AppText>

                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                    <SecondaryButton
                      label="Details"
                      compact
                      icon={<Eye size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                      onPress={() => router.push(`/(teacher)/homework/${item.id}`)}
                    />
                    <SecondaryButton
                      label={pendingCount > 0 ? `Review (${pendingCount})` : "Submissions"}
                      compact
                      onPress={() =>
                        router.push({
                          pathname: "/(teacher)/submission-review",
                          params: { assignmentId: item.id },
                        })
                      }
                    />
                    {item.status === "DRAFT" || item.status === "SCHEDULED" ? (
                      <SecondaryButton
                        label={t("Edit")}
                        compact
                        icon={<Edit3 size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                        onPress={() =>
                          router.push({
                            pathname: "/(teacher)/homework-create",
                            params: { editId: item.id },
                          })
                        }
                      />
                    ) : null}
                    {item.status === "DRAFT" ? (
                      <>
                        <PrimaryButton
                          label="Publish"
                          compact
                          loading={busyId === item.id}
                          icon={<Send size={13} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
                          onPress={() => void handlePublish(item.id)}
                        />
                        <SecondaryButton
                          label="Delete"
                          compact
                          icon={<Trash2 size={13} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />}
                          onPress={() => setDeleteTargetId(item.id)}
                        />
                      </>
                    ) : null}
                  </View>
                </SurfaceGroup>
              );
            })}
          </View>
        )}
      </View>

      <ConfirmationDialog
        visible={Boolean(deleteTargetId)}
        title="Delete Homework Draft"
        message="This removes the unpublished draft permanently. Published assignments cannot be deleted."
        confirmLabel="Delete Draft"
        destructive
        busy={Boolean(busyId)}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={() => void confirmDeleteDraft()}
      />
    </AppScreen>
  );
}
