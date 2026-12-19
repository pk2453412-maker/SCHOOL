import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { GraduationCap, Mail, MessageSquare, Shield } from "lucide-react-native";
import {
  AppScreen,
  AppText,
  Avatar,
  EmptyState,
  ErrorState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useStudentAcademics } from "@/features/student/student-queries";

export default function StudentTeachersDirectoryScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();

  const academics = useStudentAcademics();
  const teachers = academics.data?.teachers ?? [];

  return (
    <AppScreen
      refreshing={academics.isRefetching}
      onRefresh={() => void academics.refetch()}
      header={
        <ScreenHeader
          title={t("Assigned Teachers")}
          subtitle={academics.data?.className ? `${academics.data.className}${academics.data.sectionName ? ` · ${academics.data.sectionName}` : ""}` : undefined}
          showBack
        />
      }
    >
      {academics.isLoading ? (
        <ListSkeleton rows={5} rowHeight={64} />
      ) : academics.isError ? (
        <ErrorState
          title={t("Assigned Teachers")}
          message={toConciseErrorMessage(academics.error)}
          onRetry={() => void academics.refetch()}
        />
      ) : teachers.length === 0 ? (
        <EmptyState
          icon={<GraduationCap size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
          title={t("No teachers listed yet")}
          description={t("Assigned class and subject teachers for your current enrollment will appear here.")}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <SurfaceGroup>
            {teachers.map((teacher, idx) => (
              <View key={teacher.id}>
                <ListRow
                  title={teacher.name}
                  subtitle={`${teacher.subjects.map((s) => s.name).join(", ") || teacher.className}${teacher.officialEmail ? `\n${teacher.officialEmail}` : ""}`}
                  leading={<Avatar name={teacher.name} size={38} />}
                  trailing={
                    teacher.isClassTeacher ? (
                      <StatusIndicator label={t("Class Teacher")} tone="accent" />
                    ) : undefined
                  }
                  showDivider={idx < teachers.length - 1}
                />
              </View>
            ))}
          </SurfaceGroup>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Approved Communication")} />
            <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Shield size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                <AppText variant="meta" tone="secondary" style={{ flex: 1 }}>
                  {t("To protect privacy, personal teacher phone numbers are never shared. Use school-moderated academic channels.")}
                </AppText>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <SecondaryButton
                  compact
                  label={t("Class discussions")}
                  icon={<MessageSquare size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => router.push("/(student)/discussions")}
                />
                <SecondaryButton
                  compact
                  label={t("Academic Support Request")}
                  icon={<Mail size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                  onPress={() => router.push("/(shared)/requests")}
                />
              </View>
            </SurfaceGroup>
          </View>
        </View>
      )}
    </AppScreen>
  );
}
