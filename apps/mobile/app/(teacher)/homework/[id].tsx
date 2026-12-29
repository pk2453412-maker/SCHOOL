import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { MOBILE_ENDPOINTS, createIdempotencyKey } from "@arclivo/api-client";
import {
  formatZonedDateTimeLabel,
  getSubmissionModeLabel,
  zonedDateTimeToUtcIso,
} from "@arclivo/portal-core";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CalendarClock, Edit3, Eye, Lock, Send } from "lucide-react-native";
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
  useTeacherRoster,
  useTeacherSubmissions,
} from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";
import { useAuthStore } from "@/stores/auth.store";

export default function TeacherHomeworkDetailScreen() {
  const { colors, spacing } = useAppTheme();
  const { t, deviceLocaleTag } = useAppLocale();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const schoolTz = useAuthStore((s) => s.bootstrap?.school.timezone ?? "Asia/Kolkata");

  const assignmentsQ = useTeacherAssignments();
  const submissionsQ = useTeacherSubmissions(id);
  const invalidateLms = useInvalidateTeacherLms();

  const item = useMemo(
    () => (assignmentsQ.data ?? []).find((a) => a.id === id) ?? null,
    [assignmentsQ.data, id],
  );

  const studentsQ = useTeacherRoster(
    {
      classId: item?.academicClassId,
      sectionId: item?.classroom?.classSectionId ?? undefined,
    },
    Boolean(item?.academicClassId),
  );

  const [extendDate, setExtendDate] = useState("");
  const [extendTime, setExtendTime] = useState("23:59");
  const [studentSearch, setStudentSearch] = useState("");
  const [extendStudentId, setExtendStudentId] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submissions = submissionsQ.data ?? [];

  async function handlePublish() {
    if (!item || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await mobileApi.post(
        MOBILE_ENDPOINTS.lmsAssignmentPublish(item.id),
        {},
        { idempotencyKey: createIdempotencyKey("hwpub") },
      );
      setNotice("Assignment published.");
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not publish assignment.");
    } finally {
      setBusy(false);
    }
  }

  async function handleClose() {
    if (!item || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.lmsAssignmentDetail(item.id), {
        action: "CLOSE",
      });
      setConfirmCloseOpen(false);
      setNotice("Assignment closed.");
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not close assignment.");
    } finally {
      setBusy(false);
    }
  }

  async function handleExtendDeadline() {
    if (!item || busy) return;
    setErrorMsg(null);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(extendDate.trim())) {
      setErrorMsg("Enter extension date as YYYY-MM-DD.");
      return;
    }
    let dueAtIso: string;
    try {
      dueAtIso = zonedDateTimeToUtcIso(extendDate.trim(), extendTime.trim() || "23:59", schoolTz);
    } catch {
      setErrorMsg("Invalid date/time format.");
      return;
    }
    setBusy(true);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.lmsAssignmentDetail(item.id), {
        action: extendStudentId ? "EXTEND_STUDENT_DEADLINE" : "EXTEND_DEADLINE",
        dueAtIso,
        studentIds: extendStudentId ? [extendStudentId] : undefined,
      });
      setExtendDate("");
      setExtendStudentId("");
      setNotice(
        extendStudentId
          ? "Individual student deadline extended."
          : "Class deadline extended.",
      );
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not extend deadline.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppScreen
      refreshing={assignmentsQ.isRefetching || submissionsQ.isRefetching}
      onRefresh={() => {
        void assignmentsQ.refetch();
        void submissionsQ.refetch();
      }}
      header={
        <ScreenHeader
          title={item?.title ?? t("Assignments")}
          subtitle={item?.subject?.name ?? undefined}
          showBack
        />
      }
    >
      {assignmentsQ.isLoading ? (
        <ListSkeleton rows={4} />
      ) : assignmentsQ.isError ? (
        <ErrorState
          message={assignmentsQ.error?.message}
          onRetry={() => void assignmentsQ.refetch()}
        />
      ) : !item ? (
        <EmptyState
          title="Assignment not found"
          description="It may have been archived or belongs to another branch."
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          {notice ? (
            <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.success }}>
              <AppText variant="bodyMedium" color={colors.success}>
                {notice}
              </AppText>
            </SurfaceGroup>
          ) : null}
          {errorMsg ? (
            <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.error }}>
              <AppText variant="bodyMedium" color={colors.error}>
                {errorMsg}
              </AppText>
            </SurfaceGroup>
          ) : null}

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <MetricTile label="Submitted" value={item.submittedCount ?? submissions.length} />
            <MetricTile
              label={t("Pending Review")}
              value={item.pendingReviewCount ?? 0}
              tone={(item.pendingReviewCount ?? 0) > 0 ? "warning" : "primary"}
            />
            <MetricTile label="Returned" value={item.returnedCount ?? 0} />
            <MetricTile label="Graded" value={item.gradedCount ?? 0} tone="success" />
          </View>

          <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <AppText variant="rowTitle">{item.title}</AppText>
              <StatusIndicator
                label={item.status}
                tone={item.status === "PUBLISHED" ? "success" : "warning"}
              />
            </View>
            <AppText variant="meta" tone="secondary">
              {[
                item.academicClass?.name,
                item.classroom?.classSection?.name,
                item.subject?.name,
                item.assignmentType,
                getSubmissionModeLabel(item.submissionMode ?? "TEXT"),
              ]
                .filter(Boolean)
                .join(" · ")}
            </AppText>
            <AppText variant="body">{item.instructions}</AppText>
            <AppText variant="micro" tone="secondary">
              Deadline ({item.schoolTimezone ?? schoolTz}):{" "}
              {formatZonedDateTimeLabel(
                item.dueAt,
                item.schoolTimezone ?? schoolTz,
                deviceLocaleTag,
              )}
            </AppText>
            <AppText variant="micro" tone="secondary">
              Late submissions: {item.allowLateSubmission ? `Allowed (${item.gracePeriodMinutes ?? 0} min grace)` : "Not allowed"} ·{" "}
              Resubmission: {item.allowResubmission ? "Allowed" : "One attempt"} ·{" "}
              Marks: {Number(item.maxMarks ?? 0) > 0 ? `${Number(item.maxMarks)} Marks` : "Ungraded"}
            </AppText>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, paddingTop: 4 }}>
              <PrimaryButton
                label="Review Submissions"
                compact
                onPress={() =>
                  router.push({
                    pathname: "/(teacher)/submission-review",
                    params: { assignmentId: item.id },
                  })
                }
              />
              {item.status === "DRAFT" ? (
                <SecondaryButton
                  label="Publish Now"
                  compact
                  loading={busy}
                  icon={<Send size={13} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => void handlePublish()}
                />
              ) : null}
              {item.status === "DRAFT" || item.status === "SCHEDULED" ? (
                <SecondaryButton
                  label={t("Edit")}
                  compact
                  icon={<Edit3 size={13} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() =>
                    router.push({
                      pathname: "/(teacher)/homework-create",
                      params: { editId: item.id },
                    })
                  }
                />
              ) : null}
              {item.status === "PUBLISHED" ? (
                <SecondaryButton
                  label="Close"
                  compact
                  icon={<Lock size={13} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => setConfirmCloseOpen(true)}
                />
              ) : null}
            </View>
          </SurfaceGroup>

          {/* Reference attachments — P0-12 authorized FileAsset stream */}
          {(item.attachments ?? []).length > 0 ? (
            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
              <SectionHeader title="Reference Attachments" />
              {(item.attachments ?? []).map((att) => (
                <SecondaryButton
                  key={att.id}
                  label={att.label || att.fileAsset?.originalFilename || "Open File"}
                  compact
                  icon={<Eye size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() =>
                    router.push({
                      pathname: "/(shared)/document-viewer",
                      params: {
                        title: att.label || att.fileAsset?.originalFilename || "Attachment",
                        path: MOBILE_ENDPOINTS.lmsFileStream(att.fileAssetId),
                        mimeType: att.fileAsset?.mimeType ?? "application/pdf",
                        sensitive: "0",
                      },
                    })
                  }
                />
              ))}
            </SurfaceGroup>
          ) : null}

          {/* Extend deadline */}
          {item.status === "PUBLISHED" ? (
            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
              <SectionHeader title="Extend Deadline" />
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <TextInputField
                    label="New Date"
                    value={extendDate}
                    onChangeText={setExtendDate}
                    placeholder="YYYY-MM-DD"
                  />
                </View>
                <View style={{ width: 105 }}>
                  <TextInputField
                    label="Time"
                    value={extendTime}
                    onChangeText={setExtendTime}
                    placeholder="23:59"
                  />
                </View>
              </View>
              <TextInputField
                label={t("Search students")}
                value={studentSearch}
                onChangeText={setStudentSearch}
                placeholder={t("Name or admission number")}
              />
              {studentsQ.isError && (
                <SecondaryButton label={t("Retry")} onPress={() => void studentsQ.refetch()} />
              )}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                <FilterChip
                  label={t("Whole Class")}
                  selected={!extendStudentId}
                  onPress={() => setExtendStudentId("")}
                />
                {(studentsQ.data ?? []).filter((st) => st.id === extendStudentId ||
                  [st.name, st.admissionNumber].join(" ").toLowerCase().includes(studentSearch.trim().toLowerCase())
                ).map((st) => (
                  <FilterChip
                    key={st.id}
                    label={[st.name, st.admissionNumber].filter(Boolean).join(" / ")}
                    selected={extendStudentId === st.id}
                    onPress={() => setExtendStudentId(st.id)}
                  />
                ))}
              </View>
              <SecondaryButton
                label="Apply Extension"
                compact
                loading={busy}
                icon={<CalendarClock size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() => void handleExtendDeadline()}
              />
            </SurfaceGroup>
          ) : null}
        </View>
      )}

      <ConfirmationDialog
        visible={confirmCloseOpen}
        title="Close Assignment"
        message="Closing this assignment prevents further student submissions."
        confirmLabel="Close Assignment"
        busy={busy}
        onCancel={() => setConfirmCloseOpen(false)}
        onConfirm={() => void handleClose()}
      />
    </AppScreen>
  );
}
