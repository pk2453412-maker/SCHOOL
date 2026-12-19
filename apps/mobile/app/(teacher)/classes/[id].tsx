import React from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherClasses } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherClassDetailScreen() {
  const router = useRouter();
  const { id, sectionId } = useLocalSearchParams<{ id: string; sectionId?: string }>();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();

  const classesQ = useTeacherClasses(id);
  const cls =
    classesQ.data?.classes.find(
      (c) => c.academicClassId === id && (!sectionId || (c.sectionId ?? "") === sectionId),
    ) ?? classesQ.data?.classes[0];

  return (
    <AppScreen
      refreshing={classesQ.isRefetching}
      onRefresh={() => void classesQ.refetch()}
      header={
        <ScreenHeader
          title={cls ? `${cls.className}${cls.sectionName ? ` · ${cls.sectionName}` : ""}` : t("Class Detail")}
          subtitle={cls?.isClassTeacher ? t("Class Teacher") : t("Subject Teacher")}
          showBack
        />
      }
    >
      {classesQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : classesQ.isError ? (
        <ApiQueryErrorState error={classesQ.error} onRetry={() => void classesQ.refetch()} />
      ) : !cls ? (
        <EmptyState title={t("Class not assigned or unavailable")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                label={t("Mark Attendance")}
                compact
                onPress={() =>
                  router.push({
                    pathname: "/(teacher)/attendance",
                    params: { classId: cls.academicClassId, sectionId: cls.sectionId ?? "" },
                  })
                }
              />
            </View>
            <View style={{ flex: 1 }}>
              <SecondaryButton
                label={t("New Homework")}
                compact
                onPress={() => router.push("/(teacher)/homework-create")}
              />
            </View>
          </View>

          <SurfaceGroup>
            <ListRow
              title={t("Learning Materials & LMS")}
              showChevron
              onPress={() => router.push("/(teacher)/materials")}
            />
            <ListRow
              title={t("Syllabus Progress")}
              showChevron
              onPress={() => router.push("/(teacher)/syllabus")}
            />
            <ListRow
              title={t("Class Announcements")}
              showChevron
              onPress={() => router.push("/(teacher)/announcements")}
            />
            <ListRow
              title={t("Academic Analytics")}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(teacher)/analytics")}
            />
          </SurfaceGroup>

          {cls.subjects.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Assigned Subjects")} />
              <SurfaceGroup>
                {cls.subjects.map((sub, idx, arr) => (
                  <ListRow
                    key={sub.subjectId}
                    title={sub.subjectName}
                    subtitle={sub.subjectCode}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={`${t("Student Roster")} (${cls.students.length})`} />
            {cls.students.length === 0 ? (
              <EmptyState title={t("No active students enrolled")} />
            ) : (
              <SurfaceGroup>
                {cls.students.map((st, idx, arr) => (
                  <ListRow
                    key={st.studentId}
                    title={st.name}
                    subtitle={[
                      st.admissionNumber,
                      st.rollNumber ? `${t("Roll")} ${st.rollNumber}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      <StatusIndicator label={t("Profile")} tone="neutral" showIcon={false} />
                    }
                    showChevron
                    showDivider={idx < arr.length - 1}
                    onPress={() =>
                      router.push({
                        pathname: "/(teacher)/students/[id]",
                        params: { id: st.studentId },
                      })
                    }
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      )}
    </AppScreen>
  );
}
