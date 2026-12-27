import { schoolDateTime } from "@arclivo/portal-core";
import React from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  DocumentRow,
  EmptyState,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useParentHomeworkDetail } from "@/features/parent/parent-queries";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentHomeworkDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;
  const canAccess = Boolean(activeChild?.can_access_academics);

  const detailQ = useParentHomeworkDetail(activeChild?.id, id, canAccess);
  const hw = detailQ.data;
  const timezone = bootstrap?.school.timezone ?? "Asia/Kolkata";

  return (
    <AppScreen
      refreshing={detailQ.isRefetching}
      onRefresh={canAccess && id ? () => void detailQ.refetch() : undefined}
      header={
        <ScreenHeader title={t("Homework Details")} subtitle={activeChild?.fullName} showBack />
      }
    >
      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : !canAccess ? (
        <PermissionDeniedState
          message={t("Academic details are restricted for this guardian relationship.")}
        />
      ) : detailQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : detailQ.isError ? (
        <ApiQueryErrorState error={detailQ.error} onRetry={() => void detailQ.refetch()} />
      ) : !hw ? (
        <EmptyState title={t("Homework assignment not found")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.sm }}>
            <AppText
              variant="micro"
              tone="secondary"
              style={{ textTransform: "uppercase", letterSpacing: 0.4 }}
            >
              {hw.subject.name} {hw.teacherName ? `· ${hw.teacherName}` : ""}
            </AppText>
            <AppText variant="sectionTitle">{hw.title}</AppText>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: spacing.sm,
                alignItems: "center",
              }}
            >
              <StatusIndicator
                label={hw.submission ? t(hw.submission.status.replace(/_/g, " ")) : t("Pending")}
                tone={
                  hw.submission?.publishedGrade
                    ? "success"
                    : hw.submission?.status === "SUBMITTED"
                      ? "accent"
                      : "warning"
                }
              />
              <AppText variant="micro" tone="secondary" tabular>
                {t("Due")}: {schoolDateTime(hw.dueAt, timezone)}
              </AppText>
              {hw.maxMarks !== null ? (
                <AppText variant="micro" tone="secondary" tabular>
                  {t("Max Marks")}: {hw.maxMarks}
                </AppText>
              ) : null}
            </View>
          </SurfaceGroup>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Instructions")} />
            <SurfaceGroup style={{ padding: spacing.lg }}>
              <AppText variant="body" style={{ lineHeight: 22 }}>
                {hw.instructions}
              </AppText>
            </SurfaceGroup>
          </View>

          {hw.attachments.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Learning Attachments")} />
              <SurfaceGroup>
                {hw.attachments.map((att, idx, arr) => (
                  <DocumentRow
                    key={att.fileAssetId}
                    title={att.filename}
                    subtitle={att.mimeType}
                    actionLabel={t("Open")}
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(shared)/document-viewer",
                        params: {
                          title: att.filename,
                          path: att.downloadUrl,
                          mimeType: att.mimeType,
                          sensitive: "0",
                        },
                      })
                    }
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Child Submission")} />
            {!hw.submission ? (
              <EmptyState title={t("Not yet submitted by student")} />
            ) : (
              <SurfaceGroup>
                <ListRow
                  title={t("Submission Status")}
                  subtitle={
                    hw.submission.submittedAt
                      ? `${t("Submitted")}: ${schoolDateTime(hw.submission.submittedAt, timezone)}`
                      : undefined
                  }
                  trailing={
                    <StatusIndicator
                      label={
                        hw.submission.isLate
                          ? t("Submitted Late")
                          : t(hw.submission.status.replace(/_/g, " "))
                      }
                      tone={hw.submission.isLate ? "warning" : "accent"}
                      showIcon={false}
                    />
                  }
                />
                {hw.submission.textResponse ? (
                  <ListRow
                    title={t("Submitted Answer")}
                    subtitle={hw.submission.textResponse}
                    showDivider={hw.submission.attachments.length > 0}
                  />
                ) : null}
                {hw.submission.attachments.map((sa, idx, arr) => (
                  <DocumentRow
                    key={sa.fileAssetId}
                    title={sa.filename}
                    subtitle={sa.mimeType}
                    actionLabel={t("Preview")}
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(shared)/document-viewer",
                        params: {
                          title: sa.filename,
                          path: sa.downloadUrl,
                          mimeType: sa.mimeType,
                          sensitive: "1",
                        },
                      })
                    }
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Published Evaluation")} />
            {hw.submission?.publishedGrade ? (
              <SurfaceGroup>
                <ListRow
                  title={t("Marks Obtained")}
                  trailing={
                    <AppText variant="rowTitle" tabular>
                      {hw.submission.publishedGrade.obtainedMarks ?? "—"} /{" "}
                      {hw.submission.publishedGrade.maxMarks ?? hw.maxMarks ?? "—"}
                    </AppText>
                  }
                />
                {hw.submission.publishedGrade.letterGrade ? (
                  <ListRow
                    title={t("Grade")}
                    trailing={
                      <StatusIndicator
                        label={hw.submission.publishedGrade.letterGrade}
                        tone="success"
                        showIcon={false}
                      />
                    }
                    showDivider={hw.submission.publishedFeedback.length > 0}
                  />
                ) : null}
                {hw.submission.publishedFeedback.map((fb, idx, arr) => (
                  <ListRow
                    key={fb.id}
                    title={t("Teacher Feedback")}
                    subtitle={`${fb.text}\n${schoolDateTime(fb.createdAt, timezone)}`}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            ) : hw.submission?.publishedFeedback?.length ? (
              <SurfaceGroup>
                {hw.submission.publishedFeedback.map((fb, idx, arr) => (
                  <ListRow
                    key={fb.id}
                    title={t("Teacher Feedback")}
                    subtitle={fb.text}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            ) : (
              <EmptyState
                title={t("Evaluation not yet published")}
                description={t(
                  "Marks and draft remarks become visible only after teacher publication.",
                )}
              />
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
