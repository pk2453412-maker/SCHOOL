import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherAttendanceHistory } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherAttendanceHistoryScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [tab, setTab] = useState<"SESSIONS" | "CORRECTIONS">("SESSIONS");

  const histQ = useTeacherAttendanceHistory();
  const sessions = histQ.data?.sessions ?? [];
  const corrections = histQ.data?.corrections ?? [];

  return (
    <AppScreen
      refreshing={histQ.isRefetching}
      onRefresh={() => void histQ.refetch()}
      header={<ScreenHeader title={t("Attendance History")} showBack />}
    >
      <SegmentedControl
        value={tab}
        onChange={(v) => setTab(v as "SESSIONS" | "CORRECTIONS")}
        options={[
          { label: t("Registers"), value: "SESSIONS" },
          { label: t("Corrections"), value: "CORRECTIONS" },
        ]}
      />

      {histQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : histQ.isError ? (
        <ApiQueryErrorState error={histQ.error} onRetry={() => void histQ.refetch()} />
      ) : tab === "SESSIONS" ? (
        sessions.length === 0 ? (
          <EmptyState title={t("No submitted attendance registers yet")} />
        ) : (
          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Recent Class Registers")} />
            <SurfaceGroup>
              {sessions.map((s, idx, arr) => (
                <ListRow
                  key={s.id}
                  title={`${s.className}${s.sectionName ? ` · ${s.sectionName}` : ""} (${s.attendanceDate})`}
                  subtitle={`${s.markedCount}/${s.totalEligible} ${t("marked")} · ${s.recordingMode.replace(/_/g, " ")}`}
                  trailing={
                    <StatusIndicator
                      label={s.submissionState}
                      tone={
                        s.submissionState === "FINALIZED" || s.submissionState === "SUBMITTED"
                          ? "success"
                          : "warning"
                      }
                      showIcon={false}
                    />
                  }
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() =>
                    router.push({
                      pathname: "/(teacher)/attendance",
                      params: { classId: s.classId, sectionId: s.sectionId ?? "" },
                    })
                  }
                />
              ))}
            </SurfaceGroup>
          </View>
        )
      ) : corrections.length === 0 ? (
        <EmptyState title={t("No attendance correction requests")} />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Correction History")} />
          <SurfaceGroup>
            {corrections.map((c, idx, arr) => (
              <ListRow
                key={c.id}
                title={`${c.attendanceDate} · ${c.previousStatus} → ${c.requestedStatus}`}
                subtitle={c.reason}
                trailing={
                  <StatusIndicator
                    label={c.status}
                    tone={c.status === "APPROVED" ? "success" : c.status === "REJECTED" ? "error" : "info"}
                    showIcon={false}
                  />
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
