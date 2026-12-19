import React, { useEffect, useRef } from "react";
import { Linking, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileText,
} from "lucide-react-native";
import {
  AppScreen,
  AppText,
  BaseButton,
  DashboardSkeleton,
  ErrorState,
  ICON_STROKE_WIDTH,
  ListRow,
  NetworkStatusBanner,
  PrimaryButton,
  ScreenHeader,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useStudentLessonDetail, useTrackLessonProgress } from "@/features/student/student-queries";
import { formatBytesCompact, LessonBlocksRenderer } from "@/features/student/student-widgets";

export default function StudentLessonDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const openedMarkedRef = useRef<string | null>(null);

  const lesson = useStudentLessonDetail(id ?? "");
  const trackProgress = useTrackLessonProgress();

  useEffect(() => {
    if (lesson.data && !lesson.data.progress.opened && openedMarkedRef.current !== lesson.data.id) {
      openedMarkedRef.current = lesson.data.id;
      trackProgress.mutate({ lessonId: lesson.data.id, action: "OPENED" });
    }
  }, [lesson.data, trackProgress]);

  return (
    <AppScreen
      refreshing={lesson.isRefetching}
      onRefresh={() => void lesson.refetch()}
      banner={<NetworkStatusBanner />}
      header={
        <ScreenHeader
          title={lesson.data?.title ?? t("Lessons")}
          subtitle={
            lesson.data
              ? `${lesson.data.subject.name}${lesson.data.chapter ? ` · Ch. ${lesson.data.chapter.chapterNumber}: ${lesson.data.chapter.title}` : ""}`
              : undefined
          }
          showBack
        />
      }
    >
      {lesson.isLoading ? (
        <DashboardSkeleton />
      ) : lesson.error || !lesson.data ? (
        <ErrorState message={toConciseErrorMessage(lesson.error)} onRetry={() => void lesson.refetch()} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.sm }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <AppText variant="micro" tone="secondary">
                {lesson.data.courseTitle}
              </AppText>
              <StatusIndicator
                label={lesson.data.progress.completed ? t("Completed") : "In progress"}
                tone={lesson.data.progress.completed ? "success" : "info"}
              />
            </View>
            <AppText variant="screenTitle">{lesson.data.title}</AppText>
            {lesson.data.summary ? (
              <AppText variant="body" tone="secondary">
                {lesson.data.summary}
              </AppText>
            ) : null}
          </SurfaceGroup>

          {/* Published Content Blocks */}
          {lesson.data.blocks.length > 0 ? (
            <SurfaceGroup style={{ padding: spacing.lg }}>
              <LessonBlocksRenderer blocks={lesson.data.blocks} />
            </SurfaceGroup>
          ) : null}

          {/* Attachments & Resources */}
          {lesson.data.resources.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Materials")} />
              <SurfaceGroup>
                {lesson.data.resources.map((res, idx, arr) => {
                  const meta = [res.resourceKind, formatBytesCompact(res.sizeBytes)].filter(Boolean).join(" · ");
                  return (
                    <ListRow
                      key={res.id}
                      title={res.title}
                      subtitle={meta || undefined}
                      leading={
                        res.externalUrl ? (
                          <ExternalLink size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                        ) : (
                          <FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                        )
                      }
                      showChevron
                      showDivider={idx < arr.length - 1}
                      onPress={() => {
                        if (res.externalUrl && /^https?:\/\//i.test(res.externalUrl)) {
                          void Linking.openURL(res.externalUrl);
                        } else if (res.fileAssetId) {
                          router.push({
                            pathname: "/(shared)/document-viewer",
                            params: {
                              title: res.fileName ?? res.title,
                              path: `/api/v1/school/self-service/student/homework/attachments/${encodeURIComponent(res.fileAssetId)}`,
                              mimeType: res.mimeType ?? "application/pdf",
                            },
                          });
                        }
                      }}
                    />
                  );
                })}
              </SurfaceGroup>
            </View>
          ) : null}

          {/* Completion Action */}
          {!lesson.data.progress.completed ? (
            <PrimaryButton
              label={t("Mark as completed")}
              loading={trackProgress.isPending}
              icon={<CheckCircle2 size={17} color={colors.accentForeground} strokeWidth={ICON_STROKE_WIDTH} />}
              onPress={() => trackProgress.mutate({ lessonId: lesson.data!.id, action: "COMPLETED" })}
            />
          ) : (
            <SurfaceGroup style={{ padding: spacing.md, flexDirection: "row", alignItems: "center", gap: 8 }}>
              <CheckCircle2 size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
              <AppText variant="bodyMedium" color={colors.success}>
                {t("Completed")}
              </AppText>
            </SurfaceGroup>
          )}

          {/* Previous / Next Navigation */}
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <BaseButton
                label={t("Previous lesson")}
                variant="outline"
                disabled={!lesson.data.prevLessonId}
                icon={<ArrowLeft size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() =>
                  lesson.data?.prevLessonId &&
                  router.replace(`/(student)/lessons/${lesson.data.prevLessonId}`)
                }
              />
            </View>
            <View style={{ flex: 1 }}>
              <BaseButton
                label={t("Next lesson")}
                variant="outline"
                disabled={!lesson.data.nextLessonId}
                trailingIcon={<ArrowRight size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                onPress={() =>
                  lesson.data?.nextLessonId &&
                  router.replace(`/(student)/lessons/${lesson.data.nextLessonId}`)
                }
              />
            </View>
          </View>
        </View>
      )}
    </AppScreen>
  );
}
