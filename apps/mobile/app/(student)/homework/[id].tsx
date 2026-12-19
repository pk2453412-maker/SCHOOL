import React, { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createIdempotencyKey, MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { CheckCircle2, FileText, MessageSquare, Paperclip, Trash2 } from "lucide-react-native";
import {
  AppScreen,
  AppText,
  BaseButton,
  ConfirmationDialog,
  DashboardSkeleton,
  EmptyState,
  ErrorState,
  ICON_STROKE_WIDTH,
  ListRow,
  NetworkStatusBanner,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { AssignmentUpload } from "@/components/forms/media-security-widgets";
import {
  clearLocalHomeworkDraft,
  readLocalHomeworkDraft,
  saveLocalHomeworkDraft,
} from "@/features/student/student-storage";
import { studentKeys, useStudentHomework } from "@/features/student/student-queries";
import { formatBytesCompact } from "@/features/student/student-widgets";
import { useAuthStore } from "@/stores/auth.store";

export default function StudentHomeworkDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const caps = useMobileCapabilities();
  const qc = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id ?? "";
  const userId = bootstrap?.user.id ?? "";

  const homeworkQuery = useStudentHomework();
  const assignment = useMemo(
    () => (homeworkQuery.data ?? []).find((a) => a.id === id) ?? null,
    [homeworkQuery.data, id],
  );
  const existingSub = assignment?.submissions[0] ?? null;

  const [responseText, setResponseText] = useState("");
  const [externalRefUrl, setExternalRefUrl] = useState("");
  const [attachments, setAttachments] = useState<Array<{ id: string; name: string }>>([]);
  const [hasUnsyncedLocalDraft, setHasUnsyncedLocalDraft] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Restore server submission or protected local draft upon screen mount
  useEffect(() => {
    if (!assignment) return;
    let active = true;
    async function hydrate() {
      const serverText = existingSub?.textResponse ?? "";
      const serverUrl = existingSub?.externalRefUrl ?? "";
      const serverAttachments = (existingSub?.attachments ?? []).map((a) => ({
        id: a.fileAssetId,
        name: a.fileAsset?.originalFilename ?? "Attachment",
      }));

      if (schoolId && userId) {
        const local = await readLocalHomeworkDraft({
          schoolId,
          userId,
          assignmentId: assignment!.id,
        });
        if (local && active) {
          setResponseText(local.responseText);
          setExternalRefUrl(local.externalRefUrl);
          setAttachments(local.attachmentNames);
          setHasUnsyncedLocalDraft(true);
          return;
        }
      }
      if (active) {
        setResponseText(serverText);
        setExternalRefUrl(serverUrl);
        setAttachments(serverAttachments);
        setHasUnsyncedLocalDraft(false);
      }
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, [assignment, existingSub, schoolId, userId]);

  const persistLocalDraft = async (nextText: string, nextUrl: string, nextFiles: Array<{ id: string; name: string }>) => {
    if (!assignment || !schoolId || !userId) return;
    setHasUnsyncedLocalDraft(true);
    await saveLocalHomeworkDraft({
      assignmentId: assignment.id,
      userId,
      schoolId,
      responseText: nextText,
      externalRefUrl: nextUrl,
      attachmentAssetIds: nextFiles.map((f) => f.id),
      attachmentNames: nextFiles,
      updatedAt: new Date().toISOString(),
      pendingSync: true,
    });
  };

  const subStatus = existingSub?.status ?? "NOT_STARTED";
  const isAlreadySubmitted = ["SUBMITTED", "SUBMITTED_LATE", "RESUBMITTED", "UNDER_REVIEW", "REVIEWED", "GRADED"].includes(subStatus);
  const canEditOrSubmit =
    caps.canSubmitOwnAssignments &&
    (!isAlreadySubmitted ||
      subStatus === "RETURNED_FOR_CORRECTION" ||
      Boolean(assignment?.allowResubmission));

  const submitMutation = useMutation({
    mutationFn: async (action: "SAVE_DRAFT" | "SUBMIT" | "RESUBMIT") => {
      if (!assignment) throw new Error("Assignment missing.");
      const idempotencyKey = createIdempotencyKey("hw");
      return mobileApi.post<{ submission: { id: string; status: string } }>(
        MOBILE_ENDPOINTS.studentHomeworkSubmit(assignment.id),
        {
          submissionIdempotencyKey: idempotencyKey,
          action,
          responseText: responseText.trim() || undefined,
          externalRefUrl: externalRefUrl.trim() || null,
          attachmentAssetIds: attachments.map((a) => a.id),
        },
        { idempotencyKey },
      );
    },
    onSuccess: async (_res, action) => {
      setErrorMessage(null);
      if (assignment && schoolId && userId && action !== "SAVE_DRAFT") {
        await clearLocalHomeworkDraft({ schoolId, userId, assignmentId: assignment.id });
        setHasUnsyncedLocalDraft(false);
      } else if (action === "SAVE_DRAFT") {
        setHasUnsyncedLocalDraft(false);
      }
      setStatusMessage(
        action === "SAVE_DRAFT"
          ? "Draft saved on server."
          : "Assignment submitted and confirmed by server.",
      );
      await qc.invalidateQueries({ queryKey: studentKeys.homework() });
      await qc.invalidateQueries({ queryKey: ["student", "dashboard"] });
    },
    onError: (err) => {
      setErrorMessage(toConciseErrorMessage(err));
    },
  });

  const handleConfirmSubmit = () => {
    setConfirmOpen(false);
    setStatusMessage(null);
    setErrorMessage(null);
    if (!responseText.trim() && attachments.length === 0 && !externalRefUrl.trim()) {
      setErrorMessage("Add a written answer or at least one attachment before submitting.");
      return;
    }
    const action =
      subStatus === "RETURNED_FOR_CORRECTION" || isAlreadySubmitted ? "RESUBMIT" : "SUBMIT";
    submitMutation.mutate(action);
  };

  return (
    <AppScreen
      refreshing={homeworkQuery.isRefetching}
      onRefresh={() => void homeworkQuery.refetch()}
      banner={<NetworkStatusBanner />}
      header={
        <ScreenHeader
          title={assignment?.title ?? t("Assignment Details")}
          subtitle={assignment ? assignment.subject.name : undefined}
          showBack
        />
      }
    >
      {homeworkQuery.isLoading ? (
        <DashboardSkeleton />
      ) : homeworkQuery.error ? (
        <ErrorState message={toConciseErrorMessage(homeworkQuery.error)} onRetry={() => void homeworkQuery.refetch()} />
      ) : !assignment ? (
        <EmptyState title="Assignment not found" />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {/* Assignment Meta & Instructions */}
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <AppText variant="micro" tone="secondary">
                {assignment.assignmentType}
              </AppText>
              <StatusIndicator
                label={t(
                  subStatus === "NOT_STARTED"
                    ? "Not started"
                    : subStatus === "DRAFT"
                      ? "Draft saved"
                      : subStatus === "RETURNED_FOR_CORRECTION"
                        ? "Returned for correction"
                        : subStatus === "GRADED"
                          ? "Graded"
                          : subStatus === "REVIEWED"
                            ? "Reviewed"
                            : subStatus === "SUBMITTED" || subStatus === "SUBMITTED_LATE" || subStatus === "RESUBMITTED"
                              ? "Submitted"
                              : subStatus.replaceAll("_", " "),
                )}
                tone={
                  subStatus === "GRADED" || subStatus === "SUBMITTED" || subStatus === "SUBMITTED_LATE" || subStatus === "RESUBMITTED"
                    ? "success"
                    : subStatus === "RETURNED_FOR_CORRECTION"
                      ? "error"
                      : "warning"
                }
              />
            </View>

            <AppText variant="screenTitle">{assignment.title}</AppText>

            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.lg }}>
              {assignment.assignedDate ? (
                <View>
                  <AppText variant="micro" tone="muted">
                    {t("Assigned date")}
                  </AppText>
                  <AppText variant="bodyMedium" tabular>
                    {assignment.assignedDate.slice(0, 10)}
                  </AppText>
                </View>
              ) : null}
              {assignment.dueAt ? (
                <View>
                  <AppText variant="micro" tone="muted">
                    {t("Due date")}
                  </AppText>
                  <AppText variant="bodyMedium" tabular>
                    {assignment.dueAt.slice(0, 10)}
                  </AppText>
                </View>
              ) : null}
              {assignment.maxMarks !== null && assignment.maxMarks !== undefined ? (
                <View>
                  <AppText variant="micro" tone="muted">
                    {t("Maximum marks")}
                  </AppText>
                  <AppText variant="bodyMedium" tabular>
                    {String(assignment.maxMarks)}
                  </AppText>
                </View>
              ) : null}
            </View>

            <View style={{ borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: spacing.md, gap: 4 }}>
              <AppText variant="bodyMedium">Instructions</AppText>
              <AppText variant="body" style={{ lineHeight: 21 }}>
                {assignment.instructions}
              </AppText>
            </View>
          </SurfaceGroup>

          {/* Teacher Attached Files */}
          {assignment.attachments && assignment.attachments.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Materials")} />
              <SurfaceGroup>
                {assignment.attachments.map((att, idx, arr) => (
                  <ListRow
                    key={att.id}
                    title={att.fileAsset?.originalFilename ?? att.label}
                    subtitle={formatBytesCompact(att.fileAsset?.sizeBytes)}
                    leading={<FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(shared)/document-viewer",
                        params: {
                          title: att.fileAsset?.originalFilename ?? att.label,
                          path: MOBILE_ENDPOINTS.studentHomeworkAttachment(att.fileAssetId),
                          mimeType: att.fileAsset?.mimeType ?? "application/pdf",
                        },
                      })
                    }
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {/* Published Marks & Teacher Feedback */}
          {(existingSub?.grade || (existingSub?.feedbacks && existingSub.feedbacks.length > 0)) ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Teacher Feedback")} />
              <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
                {existingSub.grade ? (
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                    <View>
                      <AppText variant="micro" tone="secondary">
                        {t("Published Marks")}
                      </AppText>
                      <AppText variant="metricHero" color={colors.success} tabular>
                        {existingSub.grade.obtainedMarks ?? "-"} / {existingSub.grade.maxMarksSnapshot ?? assignment.maxMarks ?? "-"}
                      </AppText>
                    </View>
                    {existingSub.grade.letterGrade ? (
                      <StatusIndicator label={existingSub.grade.letterGrade} tone="success" />
                    ) : null}
                  </View>
                ) : null}
                {(existingSub.feedbacks ?? []).map((fb) => (
                  <View
                    key={fb.id}
                    style={{
                      borderTopWidth: 1,
                      borderTopColor: colors.divider,
                      paddingTop: spacing.sm,
                      gap: 6,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <MessageSquare size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                      <AppText variant="micro" tone="secondary" tabular>
                        {fb.createdAt.slice(0, 10)}
                      </AppText>
                    </View>
                    <AppText variant="body">{fb.feedbackText}</AppText>
                    {fb.fileAsset ? (
                      <BaseButton
                        label={fb.fileAsset.originalFilename}
                        variant="outline"
                        compact
                        onPress={() =>
                          router.push({
                            pathname: "/(shared)/document-viewer",
                            params: {
                              title: fb.fileAsset!.originalFilename,
                              path: MOBILE_ENDPOINTS.studentHomeworkAttachment(fb.fileAsset!.id),
                              mimeType: fb.fileAsset!.mimeType,
                            },
                          })
                        }
                      />
                    ) : null}
                  </View>
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {/* Submission Form OR Locked Confirmation */}
          {canEditOrSubmit ? (
            <View style={{ gap: spacing.md }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <SectionHeader title={t("Submit Assignment")} />
                {hasUnsyncedLocalDraft ? (
                  <StatusIndicator label={t("Saved locally (not yet submitted)")} tone="warning" />
                ) : subStatus === "DRAFT" ? (
                  <StatusIndicator label={t("Draft")} tone="info" />
                ) : null}
              </View>

              <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.md }}>
                <TextInputField
                  label={t("Written response")}
                  value={responseText}
                  onChangeText={(txt) => {
                    setResponseText(txt);
                    void persistLocalDraft(txt, externalRefUrl, attachments);
                  }}
                  placeholder="Write your response or notes..."
                  multiline
                  numberOfLines={4}
                />

                {assignment.submissionMode !== "TEXT_ONLY" ? (
                  <TextInputField
                    label="Reference URL (optional)"
                    value={externalRefUrl}
                    onChangeText={(url) => {
                      setExternalRefUrl(url);
                      void persistLocalDraft(responseText, url, attachments);
                    }}
                    placeholder="https://..."
                    autoCapitalize="none"
                  />
                ) : null}

                {assignment.submissionMode !== "TEXT_ONLY" ? (
                  <AssignmentUpload
                    uploadPath={MOBILE_ENDPOINTS.studentHomeworkUpload(assignment.id)}
                    onUploaded={(uploaded) => {
                      const next = [
                        ...attachments.filter((a) => a.id !== uploaded.fileAssetId),
                        { id: uploaded.fileAssetId, name: uploaded.originalName },
                      ];
                      setAttachments(next);
                      void persistLocalDraft(responseText, externalRefUrl, next);
                    }}
                  />
                ) : null}

                {attachments.length > 0 ? (
                  <View style={{ gap: spacing.xs }}>
                    <AppText variant="bodyMedium">
                      Attached files ({attachments.length})
                    </AppText>
                    {attachments.map((att) => (
                      <View
                        key={att.id}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          paddingVertical: 8,
                          paddingHorizontal: 10,
                          backgroundColor: colors.surfaceMuted,
                          borderRadius: 8,
                        }}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                          <Paperclip size={15} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                          <AppText variant="meta" numberOfLines={1} style={{ flex: 1 }}>
                            {att.name}
                          </AppText>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t("Remove attachment")}
                          onPress={() => {
                            const next = attachments.filter((a) => a.id !== att.id);
                            setAttachments(next);
                            void persistLocalDraft(responseText, externalRefUrl, next);
                          }}
                          style={{ padding: 6 }}
                        >
                          <Trash2 size={16} color={colors.error} strokeWidth={ICON_STROKE_WIDTH} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                ) : null}

                {errorMessage ? (
                  <AppText variant="micro" color={colors.error} accessibilityLiveRegion="polite">
                    {errorMessage}
                  </AppText>
                ) : null}

                {statusMessage ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <CheckCircle2 size={16} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
                    <AppText variant="micro" color={colors.success} accessibilityLiveRegion="polite">
                      {statusMessage}
                    </AppText>
                  </View>
                ) : null}

                <View style={{ flexDirection: "row", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <BaseButton
                      label={t("Save Draft")}
                      variant="outline"
                      loading={submitMutation.isPending}
                      onPress={() => {
                        setStatusMessage(null);
                        submitMutation.mutate("SAVE_DRAFT");
                      }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton
                      label={
                        subStatus === "RETURNED_FOR_CORRECTION" || isAlreadySubmitted
                          ? t("Resubmit")
                          : t("Submit Assignment")
                      }
                      loading={submitMutation.isPending}
                      onPress={() => setConfirmOpen(true)}
                    />
                  </View>
                </View>
              </SurfaceGroup>
            </View>
          ) : (
            <SurfaceGroup style={{ padding: spacing.lg, gap: 6 }}>
              <StatusIndicator label={t("Submission locked")} tone="neutral" />
              <AppText variant="meta" tone="secondary">
                {existingSub?.submittedAt
                  ? `${t("Submitted")}: ${existingSub.submittedAt.slice(0, 16).replace("T", " ")}`
                  : t("Submitted")}
              </AppText>
            </SurfaceGroup>
          )}
        </View>
      )}

      <ConfirmationDialog
        visible={confirmOpen}
        title={t("Submit Assignment")}
        message="Submit this response to your teacher? After submission, changes are locked unless resubmission is allowed."
        confirmLabel={t("Submit")}
        busy={submitMutation.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirmSubmit}
      />
    </AppScreen>
  );
}
