import { useMobileCapabilities } from "@/permissions/role-capabilities";
import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { CalendarDays, CheckSquare, ClipboardList, FileText, GraduationCap } from "lucide-react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import {
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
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
import { useStudentExaminations } from "@/features/student/student-queries";
import { formatMinutesAsClock } from "@/features/student/student-widgets";

type ExamBucket = "ALL" | "UPCOMING" | "ACTIVE" | "COMPLETED";

export default function StudentExaminationsScreen() {
  const { canViewOwnResults } = useMobileCapabilities();
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t, formatDate } = useAppLocale();
  const [bucket, setBucket] = useState<ExamBucket>("ALL");

  const exams = useStudentExaminations();
  const list = exams.data?.examinations ?? [];

  const filtered = useMemo(() => {
    if (bucket === "ALL") return list;
    return list.filter((item) => item.bucket === bucket);
  }, [list, bucket]);

  const upcomingSlots = useMemo(() => {
    return list
      .flatMap((ex) =>
        ex.schedule.map((slot) => ({
          ...slot,
          examName: ex.name,
          examId: ex.id,
        })),
      )
      .sort((a, b) => a.examDate.localeCompare(b.examDate) || a.startMinute - b.startMinute);
  }, [list]);

  return (
    <AppScreen
      refreshing={exams.isRefetching}
      onRefresh={() => void exams.refetch()}
      header={
        <ScreenHeader
          title={t("Examinations")}
          subtitle={exams.data?.isArchivedSession ? t("Archived records") : undefined}
          showBack
        />
      }
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(["ALL", "UPCOMING", "ACTIVE", "COMPLETED"] as const).map((b) => (
          <FilterChip
            key={b}
            label={t(
              b === "ALL" ? "All" : b === "UPCOMING" ? "Upcoming" : b === "ACTIVE" ? "Active" : "Completed",
            )}
            selected={bucket === b}
            onPress={() => setBucket(b)}
          />
        ))}
      </View>

      {exams.isLoading ? (
        <ListSkeleton rows={5} rowHeight={64} />
      ) : exams.isError ? (
        <ErrorState
          title={t("Examinations")}
          message={toConciseErrorMessage(exams.error)}
          onRetry={() => void exams.refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ClipboardList size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
          title={t("No examinations scheduled")}
          description={t("Published examination schedules and admit cards will appear here.")}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Examination list")} />
            <SurfaceGroup>
              {filtered.map((ex, idx) => (
                <View key={ex.id}>
                  <ListRow
                    title={ex.name}
                    subtitle={`${formatDate(ex.startDate)} – ${formatDate(ex.endDate)}${ex.termName ? ` · ${ex.termName}` : ""}`}
                    leading={
                      <GraduationCap size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                    }
                    trailing={
                      <StatusIndicator
                        label={ex.bucket}
                        tone={ex.bucket === "ACTIVE" ? "warning" : ex.bucket === "COMPLETED" ? "success" : "info"}
                      />
                    }
                    showChevron
                    showDivider={!ex.admitCard && idx < filtered.length - 1}
                    onPress={() => router.push(`/(student)/examinations/${ex.id}`)}
                  />
                  {ex.admitCard ? (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingHorizontal: spacing.lg,
                        paddingBottom: spacing.md,
                        borderBottomWidth: idx < filtered.length - 1 ? 1 : 0,
                        borderBottomColor: colors.divider,
                        gap: 8,
                      }}
                    >
                      <AppText variant="micro" tone="secondary" tabular>
                        {`${t("Admit card")} #${ex.admitCard.cardNumber}`}
                        {ex.seatNumber ? ` · ${t("Seat")} ${ex.seatNumber}` : ""}
                      </AppText>
                      <SecondaryButton
                        compact
                        label={t("Open admit card")}
                        icon={<FileText size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                        onPress={() =>
                          router.push({
                            pathname: "/(shared)/document-viewer",
                            params: {
                              title: `${ex.name} · ${t("Admit card")}`,
                              path: MOBILE_ENDPOINTS.studentAdmitCardPdf(ex.admitCard!.id),
                              mimeType: "application/pdf",
                              sensitive: "1",
                            },
                          })
                        }
                      />
                    </View>
                  ) : null}
                </View>
              ))}
            </SurfaceGroup>
          </View>

          {upcomingSlots.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={t("Examination timetable")} />
              <SurfaceGroup>
                {upcomingSlots.map((slot, idx) => (
                  <ListRow
                    key={slot.id}
                    title={`${slot.subjectName} (${slot.subjectCode})`}
                    subtitle={`${formatDate(slot.examDate)} · ${formatMinutesAsClock(slot.startMinute)}–${formatMinutesAsClock(slot.endMinute)}${slot.roomName ? ` · ${slot.roomName}` : ""}`}
                    leading={
                      <CalendarDays size={16} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />
                    }
                    showChevron
                    showDivider={idx < upcomingSlots.length - 1}
                    onPress={() => router.push(`/(student)/examinations/${slot.examId}`)}
                  />
                ))}
              </SurfaceGroup>
            </View>
          ) : null}

          {canViewOwnResults && <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Quick links")} />
            <SurfaceGroup>
              <ListRow
                title={t("Published results")}
                leading={<CheckSquare size={17} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
                showChevron
                showDivider={false}
                onPress={() => router.push("/(student)/results")}
              />
            </SurfaceGroup>
          </View>}
        </View>
      )}
    </AppScreen>
  );
}
