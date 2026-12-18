import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, FileText, Play } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppScreen,
  DetailHeader,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  Toast,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";

interface LessonRow {
  id: string;
  title: string;
  chapterTitle?: string | null;
  summary?: string | null;
  completed?: boolean;
}

interface MaterialRow {
  id: string;
  title: string;
  materialType: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
}

export default function StudentCourseDetailScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const lowBandwidth = usePreferencesStore((s) => s.lowBandwidthMode);
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const [manualVideoId, setManualVideoId] = useState<string | null>(null);

  const lessonsQ = useQuery({
    queryKey: ["student-course-lessons", id, epoch],
    queryFn: () =>
      mobileApi.get<{ lessons: LessonRow[] }>(
        buildQueryPath("/api/v1/school/lms/lessons", { courseId: id }),
      ),
    enabled: Boolean(id),
  });

  const materialsQ = useQuery({
    queryKey: ["student-course-materials", id, epoch],
    queryFn: () => mobileApi.get<{ materials: MaterialRow[] }>("/api/v1/school/lms/materials"),
    enabled: Boolean(id),
  });

  const lessons = lessonsQ.data?.lessons ?? [];
  const materials = materialsQ.data?.materials ?? [];

  return (
    <AppScreen
      refreshing={lessonsQ.isRefetching || materialsQ.isRefetching}
      onRefresh={() => {
        void lessonsQ.refetch();
        void materialsQ.refetch();
      }}
      header={<DetailHeader title="Course & Materials" />}
    >
      {lowBandwidth ? (
        <Toast
          message="Low-bandwidth mode active: media loads only on tap."
          tone="info"
        />
      ) : null}

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Lessons" />
        {lessonsQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : lessonsQ.isError ? (
          <ApiQueryErrorState error={lessonsQ.error} onRetry={() => void lessonsQ.refetch()} />
        ) : lessons.length === 0 ? (
          <EmptyState title="No lessons published" />
        ) : (
          <SurfaceGroup>
            {lessons.map((lesson, idx) => (
              <ListRow
                key={lesson.id}
                title={lesson.title}
                subtitle={[lesson.chapterTitle, lesson.summary].filter(Boolean).join(" · ") || undefined}
                leading={
                  lesson.completed ? (
                    <CheckCircle2 size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
                  ) : undefined
                }
                trailing={
                  <StatusIndicator
                    label={lesson.completed ? "Done" : "Lesson"}
                    tone={lesson.completed ? "success" : "neutral"}
                    showIcon={false}
                  />
                }
                showDivider={idx < lessons.length - 1}
              />
            ))}
          </SurfaceGroup>
        )}
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Materials" />
        {materialsQ.isLoading ? (
          <ListSkeleton rows={3} />
        ) : materialsQ.isError ? (
          <ApiQueryErrorState error={materialsQ.error} onRetry={() => void materialsQ.refetch()} />
        ) : materials.length === 0 ? (
          <EmptyState title="No materials uploaded" />
        ) : (
          <SurfaceGroup>
            {materials.map((mat, idx) => {
              const isVideo =
                mat.materialType === "VIDEO" || Boolean(mat.mimeType?.startsWith("video/"));
              return (
                <ListRow
                  key={mat.id}
                  title={mat.title}
                  subtitle={`${mat.materialType}${mat.sizeBytes ? ` · ${Math.round(mat.sizeBytes / 1024)} KB` : ""}`}
                  leading={
                    isVideo ? (
                      <Play size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                    ) : (
                      <FileText size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                    )
                  }
                  trailing={
                    manualVideoId === mat.id ? (
                      <StatusIndicator label="Opening" tone="accent" showIcon={false} />
                    ) : undefined
                  }
                  showChevron
                  showDivider={idx < materials.length - 1}
                  onPress={() => {
                    if (isVideo) setManualVideoId(mat.id);
                    router.push({
                      pathname: "/(shared)/document-viewer",
                      params: {
                        title: mat.title,
                        path: `/api/v1/school/lms/materials/${mat.id}/stream`,
                        mimeType: mat.mimeType ?? (isVideo ? "video/mp4" : "application/pdf"),
                        sensitive: "0",
                      },
                    });
                  }}
                />
              );
            })}
          </SurfaceGroup>
        )}
      </View>
    </AppScreen>
  );
}
