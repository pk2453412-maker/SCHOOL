import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { BookOpen, Users } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherClasses } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherClassesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const classesQ = useTeacherClasses();
  const classes = classesQ.data?.classes ?? [];

  return (
    <AppScreen
      refreshing={classesQ.isRefetching}
      onRefresh={() => void classesQ.refetch()}
      header={
        <AppHeader
          title={t("Assigned Classes")}
          subtitle={t("Authorized classes, sections and student rosters")}
        />
      }
    >
      <View style={{ gap: spacing.sm }}>
        <SurfaceGroup>
          <ListRow
            leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            title={t("Student Directory")}
            subtitle={t("Search students across assigned classes")}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(teacher)/students")}
          />
        </SurfaceGroup>
      </View>

      {classesQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : classesQ.isError ? (
        <ApiQueryErrorState error={classesQ.error} onRetry={() => void classesQ.refetch()} />
      ) : classes.length === 0 ? (
        <EmptyState
          title={t("No classes assigned")}
          description={t("Assigned classes and sections appear once allocated by school administration.")}
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={`${t("Classes")} (${classes.length})`} />
          <SurfaceGroup>
            {classes.map((cls, idx, arr) => (
              <ListRow
                key={`${cls.academicClassId}:${cls.sectionId ?? "all"}`}
                leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                title={`${cls.className}${cls.sectionName ? ` · ${cls.sectionName}` : ""}`}
                subtitle={[
                  cls.subjects.map((s) => s.subjectName).join(", ") || t("Homeroom"),
                  `${cls.studentCount} ${t("students")}`,
                ].join(" · ")}
                trailing={
                  cls.isClassTeacher ? (
                    <StatusIndicator label={t("Class Teacher")} tone="accent" showIcon={false} />
                  ) : undefined
                }
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() =>
                  router.push({
                    pathname: "/(teacher)/classes/[id]",
                    params: {
                      id: cls.academicClassId,
                      sectionId: cls.sectionId ?? "",
                    },
                  })
                }
              />
            ))}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
