import React, { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { FileText, Play } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi } from "@/api/session-client";
import { AppEmptyState, AppErrorState, AppSkeleton } from "@/components/feedback/states";
import { AppButton, AppCard, AppHeader, AppScreen } from "@/components/ui/primitives";
import { useAuthStore } from "@/stores/auth.store";
import { usePreferencesStore } from "@/stores/preferences.store";
import { useAppTheme } from "@/theme/ThemeProvider";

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
  const { colors } = useAppTheme();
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
      header={<AppHeader title="Course Lessons & Materials" showBack />}
    >
      {lowBandwidth ? (
        <AppCard title="Low-Bandwidth Mode Active">
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>
            Automatic video preloading is disabled to conserve mobile data. Tap any material explicitly to open it.
          </Text>
        </AppCard>
      ) : null}

      <AppCard title="Lessons & Chapters">
        {lessonsQ.isLoading ? (
          <AppSkeleton lines={4} height={36} />
        ) : lessonsQ.isError ? (
          <AppErrorState message="Could not load course lessons." />
        ) : lessons.length === 0 ? (
          <AppEmptyState
            title="No lessons published"
            description="Published digital lessons for this course will appear here."
          />
        ) : (
          <View style={{ gap: 10 }}>
            {lessons.map((lesson) => (
              <AppCard
                key={lesson.id}
                title={lesson.title}
                subtitle={lesson.chapterTitle ?? (lesson.completed ? "Completed" : "Lesson")}
              >
                {lesson.summary ? (
                  <Text style={{ fontSize: 13, color: colors.textSecondary }}>{lesson.summary}</Text>
                ) : null}
              </AppCard>
            ))}
          </View>
        )}
      </AppCard>

      <AppCard title="Study Materials & Recorded Media" subtitle="Served exclusively via authorized private streams">
        {materialsQ.isLoading ? (
          <AppSkeleton lines={3} height={40} />
        ) : materials.length === 0 ? (
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>
            No attached notes or videos found.
          </Text>
        ) : (
          <View style={{ gap: 10 }}>
            {materials.map((mat) => {
              const isVideo =
                mat.materialType === "VIDEO" || Boolean(mat.mimeType?.startsWith("video/"));
              return (
                <AppCard
                  key={mat.id}
                  title={mat.title}
                  subtitle={`${mat.materialType}${mat.sizeBytes ? ` • ${Math.round(mat.sizeBytes / 1024)} KB` : ""}`}
                >
                  <AppButton
                    label={
                      isVideo
                        ? manualVideoId === mat.id
                          ? "Loading Authorized Stream..."
                          : "Stream Private Video"
                        : "Open Study Document"
                    }
                    variant="secondary"
                    onPress={() => {
                      if (isVideo) {
                        setManualVideoId(mat.id);
                      }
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
                    icon={isVideo ? <Play size={15} color={colors.accent} /> : <FileText size={15} color={colors.accent} />}
                  />
                </AppCard>
              );
            })}
          </View>
        )}
      </AppCard>
    </AppScreen>
  );
}
