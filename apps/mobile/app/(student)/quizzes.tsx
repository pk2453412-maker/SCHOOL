import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Clock } from "lucide-react-native";
import {
  AppScreen,
  EmptyState,
  ErrorState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  NetworkStatusBanner,
  ScreenHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { toConciseErrorMessage } from "@/api/session-client";
import { useAppLocale } from "@/localization/i18n";
import { useStudentQuizzes } from "@/features/student/student-queries";

export default function StudentQuizzesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const quizzes = useStudentQuizzes();

  return (
    <AppScreen
      refreshing={quizzes.isRefetching}
      onRefresh={() => void quizzes.refetch()}
      banner={<NetworkStatusBanner />}
      header={<ScreenHeader title={t("Online Quizzes")} showBack />}
    >
      {quizzes.isLoading ? (
        <ListSkeleton rows={5} rowHeight={60} />
      ) : quizzes.error ? (
        <ErrorState message={toConciseErrorMessage(quizzes.error)} onRetry={() => void quizzes.refetch()} />
      ) : quizzes.data && quizzes.data.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SurfaceGroup>
            {quizzes.data.map((qz, idx, arr) => {
              const latest = qz.attempts[0] ?? null;
              const label = latest?.resultPublished
                ? t("Published Marks")
                : latest?.status ?? qz.status;
              const tone =
                latest?.resultPublished
                  ? "success"
                  : latest?.status === "IN_PROGRESS"
                    ? "warning"
                    : "accent";

              return (
                <ListRow
                  key={qz.id}
                  title={qz.title}
                  subtitle={`${qz.subject.name} · ${qz.durationMinutes} min · Max ${qz.maxMarks}`}
                  leading={<Clock size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={<StatusIndicator label={label} tone={tone} />}
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => router.push(`/(student)/quiz/${qz.id}`)}
                />
              );
            })}
          </SurfaceGroup>
        </View>
      ) : (
        <EmptyState
          title={t("No online quizzes assigned")}
          description="Published quizzes and practice assessments appear here."
        />
      )}
    </AppScreen>
  );
}
