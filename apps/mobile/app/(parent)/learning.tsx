import React, { useState } from "react";
import { Alert, Linking, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { buildQueryPath } from "@arclivo/api-client";
import {
  getLessonBlocks,
  materialsForCourse,
  learningLink,
  type LearningCourse,
  type LearningLesson,
  type LearningMaterial,
} from "@arclivo/portal-core";
import { mobileApi } from "@/api/session-client";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  EmptyState,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  ScreenHeader,
  SectionHeader,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useSwitchParentChild } from "@/features/parent/parent-queries";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentLearningScreen() {
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const { t } = useAppLocale();
  const { spacing } = useAppTheme();
  const children = useAuthStore((s) => s.bootstrap?.workspaces.identities.children) ?? [];
  const selected = useAuthStore((s) => s.selectedChildId);
  const child = children.find((c) => c.id === selected) ?? children[0];
  const studentId = child?.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const switchChild = useSwitchParentChild();
  const enabled = Boolean(studentId && child?.can_access_academics);
  const [search, setSearch] = useState("");
  const [selectedId, select] = useState<string | null>(null);
  const courses = useQuery({
    queryKey: ["parent-courses", epoch, studentId],
    enabled,
    queryFn: ({ signal }) =>
      mobileApi.get<{ courses: LearningCourse[] }>(
        buildQueryPath("/api/v1/school/lms/courses", { studentId }),
        { signal },
      ),
  });
  const visible =
    courses.data?.courses.filter((c) =>
      [c.title, c.description, c.subject?.name]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    ) ?? [];
  return (
    <AppScreen
      header={<ScreenHeader title={t("Learning Resources")} subtitle={child?.fullName} showBack />}
      refreshing={courses.isRefetching}
      onRefresh={enabled ? () => void courses.refetch() : undefined}
    >
      <ChildSwitcher
        childrenList={children}
        selectedChildId={studentId ?? null}
        onSelectChild={(id) => void switchChild(id)}
      />
      {!studentId ? (
        <EmptyState title={t("No child selected")} />
      ) : !enabled ? (
        <PermissionDeniedState message={t("Academic access is disabled for this child.")} />
      ) : courses.isLoading ? (
        <ListSkeleton rows={4} />
      ) : courses.isError ? (
        <ApiQueryErrorState error={courses.error} onRetry={() => void courses.refetch()} />
      ) : (
        <View style={{ gap: spacing.md }}>
          <TextInputField
            accessibilityLabel={t("Search courses")}
            placeholder={t("Search courses or subjects…")}
            value={search}
            onChangeText={setSearch}
          />
          <SectionHeader title={t("Courses") + " · " + visible.length} />
          {!visible.length && (
            <EmptyState title={search ? t("No matching courses") : t("No published courses")} />
          )}
          {visible.map((course) => (
            <SurfaceGroup key={course.id}>
              <ListRow
                title={course.title}
                subtitle={[course.subject?.name, course.description].filter(Boolean).join(" · ")}
                showChevron={course.id !== selectedId}
                showDivider={course.id === selectedId}
                onPress={() => select(course.id === selectedId ? null : course.id)}
              />
              {course.id === selectedId && (
                <CourseContent course={course} studentId={studentId} epoch={epoch} />
              )}
            </SurfaceGroup>
          ))}
        </View>
      )}
    </AppScreen>
  );
}

function CourseContent({
  course,
  studentId,
  epoch,
}: {
  course: LearningCourse;
  studentId: string;
  epoch: number;
}) {
  const { t } = useAppLocale();
  const { spacing } = useAppTheme();
  const router = useRouter();
  const [expanded, expand] = useState<string | null>(null);
  const lessons = useQuery({
    queryKey: ["parent-lessons", epoch, studentId, course.id],
    queryFn: ({ signal }) =>
      mobileApi.get<{ lessons: LearningLesson[] }>(
        buildQueryPath("/api/v1/school/lms/lessons", { studentId, courseId: course.id }),
        { signal },
      ),
  });
  const subjectId = course.subject?.id;
  const files = useQuery({
    queryKey: ["parent-materials", epoch, studentId, subjectId],
    enabled: Boolean(subjectId),
    queryFn: ({ signal }) =>
      mobileApi.get<{ materials: LearningMaterial[] }>(
        buildQueryPath("/api/v1/school/lms/materials", { studentId, subjectId }),
        { signal },
      ),
  });
  const materials = materialsForCourse(course, files.data?.materials ?? []);
  return (
    <View style={{ gap: spacing.sm, padding: spacing.md }}>
      <SectionHeader title={t("Lessons")} />
      {lessons.isLoading ? (
        <ListSkeleton rows={2} />
      ) : lessons.isError ? (
        <ApiQueryErrorState error={lessons.error} onRetry={() => void lessons.refetch()} />
      ) : !lessons.data?.lessons.length ? (
        <AppText tone="secondary">{t("No published lessons")}</AppText>
      ) : (
        lessons.data.lessons.map((lesson) => (
          <View key={lesson.id} style={{ gap: spacing.sm }}>
            <ListRow
              title={lesson.title}
              subtitle={lesson.summary ?? undefined}
              showChevron={expanded !== lesson.id}
              onPress={() => expand(expanded === lesson.id ? null : lesson.id)}
            />
            {expanded === lesson.id &&
              getLessonBlocks(lesson).map((block) => (
                <View key={block.id}>
                  {!!block.title && <AppText variant="rowTitle">{block.title}</AppText>}
                  {!!block.content && <AppText>{block.content}</AppText>}
                </View>
              ))}
          </View>
        ))
      )}
      <SectionHeader title={t("Study materials")} />
      {files.isLoading ? (
        <ListSkeleton rows={2} />
      ) : files.isError ? (
        <ApiQueryErrorState error={files.error} onRetry={() => void files.refetch()} />
      ) : !materials.length ? (
        <AppText tone="secondary">{t("No published materials")}</AppText>
      ) : (
        materials.map((file) => {
          const link = learningLink(file.externalUrl);
          return (
            <View key={file.id}>
              {file.fileAsset && (
                <ListRow
                  title={file.title}
                  subtitle={file.fileAsset.originalFilename}
                  showChevron
                  onPress={() =>
                    router.push({
                      pathname: "/(shared)/document-viewer",
                      params: {
                        title: file.title,
                        mimeType: file.fileAsset!.mimeType,
                        sensitive: "1",
                        path: buildQueryPath(
                          "/api/v1/school/lms/materials/" + encodeURIComponent(file.id) + "/stream",
                          { studentId },
                        ),
                      },
                    })
                  }
                />
              )}
              {link && (
                <ListRow
                  title={file.title}
                  subtitle={t("Open link")}
                  showChevron
                  onPress={() =>
                    void Linking.openURL(link).catch(() => Alert.alert(t("Unable to open link")))
                  }
                />
              )}
              {!link && !file.fileAsset && (
                <ListRow title={file.title} subtitle={file.description ?? undefined} />
              )}
            </View>
          );
        })
      )}
    </View>
  );
}
