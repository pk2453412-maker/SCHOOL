import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useNetInfo } from "@react-native-community/netinfo";
import {
  AppText,
  EmptyState,
  MetricTile,
  Skeleton,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAuthStore } from "@/stores/auth.store";
import { ExamStatusBadge } from "../ExamBadges";
import { ExamOfflinePanel } from "../ExamOfflinePanel";
import { ExamShell } from "../ExamShell";
import { useExamCapabilities, useExamControllerWorkspace } from "../exams-api";
import { useExamStrings } from "../exams-locale";

export function ExamHomeScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const strings = useExamStrings();
  const caps = useExamCapabilities();
  const isOffline = useNetInfo().isConnected === false;
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const [selectedExamId, setSelectedExamId] = useState<string | undefined>(undefined);
  const [offlineRevision, setOfflineRevision] = useState(0);

  const ws = useExamControllerWorkspace(selectedExamId);
  const data = ws.data;
  const ov = data?.overview;

  const quickActions = useMemo(
    () =>
      [
        { label: strings.actions.createExam, route: "/(roles)/exams-create", visible: caps.canCreate },
        { label: strings.actions.timetable, route: "/(roles)/exams-timetable", visible: caps.canSchedule },
        { label: strings.actions.registration, route: "/(roles)/exams-registration", visible: caps.canView },
        { label: strings.actions.questionPapers, route: "/(roles)/exams-papers", visible: caps.canConfigure },
        { label: strings.actions.rooms, route: "/(roles)/exams-halls", visible: caps.canManageSeating },
        { label: strings.actions.invigilators, route: "/(roles)/exams-invigilators", visible: caps.canManageInvigilators },
        { label: strings.actions.attendance, route: "/(roles)/exams-attendance", visible: caps.canMarkAttendance },
        { label: strings.actions.marksEntry, route: "/(roles)/exams-marks", visible: caps.canEnterMarks },
        { label: strings.actions.verification, route: "/(roles)/exams-verification", visible: caps.canView },
        { label: strings.actions.calculate, route: "/(roles)/exams-results", visible: caps.canApproveResults },
        { label: strings.actions.reportCards, route: "/(roles)/exams-report-cards", visible: caps.canManageReportCards },
        { label: strings.actions.notices, route: "/(roles)/exams-notices", visible: caps.canView },
      ].filter((q) => q.visible),
    [caps, strings.actions],
  );

  const scope = `${bootstrap?.school?.id ?? "s"}:${bootstrap?.user.id ?? "u"}`;

  return (
    <ExamShell
      activeTab="home"
      data={data}
      selectedExamId={selectedExamId}
      onSelectExamId={setSelectedExamId}
      refreshing={ws.isRefetching}
      onRefresh={() => void ws.refetch()}
      isOffline={isOffline}
    >
      <ExamOfflinePanel
        scope={scope}
        revision={offlineRevision}
        onSynced={() => {
          setOfflineRevision((r) => r + 1);
          void ws.refetch();
        }}
      />

      {ws.isLoading && !data ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={96} />
          <Skeleton height={96} />
        </View>
      ) : null}

      {data ? (
        <>
          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.dashboard.overview}</AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              <MetricTile
                label={strings.tr("Total Exams", "कुल परीक्षाएँ")}
                value={String(ov?.totalExaminations ?? 0)}
                onPress={() => router.push("/(roles)/exams-list")}
              />
              <MetricTile
                label={strings.tr("Ongoing", "जारी")}
                value={String(ov?.ongoingExaminations ?? 0)}
                onPress={() => router.push("/(roles)/exams-list")}
              />
              <MetricTile
                label={strings.tr("Candidates", "पंजीकृत छात्र")}
                value={String(ov?.registeredStudents ?? 0)}
                onPress={() => router.push("/(roles)/exams-registration")}
              />
              <MetricTile
                label={strings.tr("Rooms / Invigilators", "कक्ष / निरीक्षक")}
                value={`${ov?.examinationRooms ?? 0} / ${ov?.assignedInvigilators ?? 0}`}
                onPress={() => router.push("/(roles)/exams-halls")}
              />
            </View>
          </SurfaceGroup>

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.dashboard.progress}</AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              <MetricTile
                label={strings.tr("Papers Approved / Pending", "प्रश्न पत्र (स्वीकृत/लंबित)")}
                value={`${ov?.paperCounts.approved ?? 0} / ${ov?.paperCounts.submitted ?? 0}`}
                onPress={() => router.push("/(roles)/exams-papers")}
              />
              <MetricTile
                label={strings.tr("Marks Pending / Unverified", "लंबित / असत्यापित अंक")}
                value={`${ov?.pendingMarksSubmissions ?? 0} / ${ov?.unverifiedMarksSubmissions ?? 0}`}
                onPress={() => router.push("/(roles)/exams-verification")}
              />
              <MetricTile
                label={strings.tr("Corrections / Rechecking", "सुधार / पुनः जाँच")}
                value={`${ov?.pendingCorrections ?? 0} / ${ov?.openRechecking ?? 0}`}
                onPress={() => router.push("/(roles)/exams-results")}
              />
            </View>
            <StatusIndicator
              label={
                data.publicationReadiness.ready
                  ? strings.tr("Result Ready for Publishing", "परिणाम प्रकाशन हेतु तैयार")
                  : `${strings.tr("Publishing Blocked", "प्रकाशन अवरुद्ध")}: ${data.publicationReadiness.blockingReasons[0] ?? "Pending"}`
              }
              tone={data.publicationReadiness.ready ? "success" : "warning"}
            />
          </SurfaceGroup>

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.dashboard.alerts}</AppText>
            {data.alerts.length === 0 ? (
              <EmptyState title={strings.dashboard.noAlerts} />
            ) : (
              data.alerts.map((al) => (
                <Pressable
                  key={al.id}
                  onPress={() => router.push(al.targetRoute as never)}
                  style={{
                    padding: spacing.sm,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: al.severity === "URGENT" ? colors.error : colors.warning,
                    backgroundColor: al.severity === "URGENT" ? colors.errorSoft : colors.warningSoft,
                    gap: 4,
                  }}
                >
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                    <AppText variant="buttonLabel" style={{ flex: 1 }}>
                      {al.title}
                    </AppText>
                    <ExamStatusBadge status={al.severity === "URGENT" ? "OVERDUE" : "PENDING"} compact />
                  </View>
                  <AppText variant="micro" tone="secondary">
                    {al.detail}
                  </AppText>
                </Pressable>
              ))
            )}
          </SurfaceGroup>

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.dashboard.today}</AppText>
            {data.todaySchedules.length === 0 ? (
              <EmptyState title={strings.dashboard.noToday} />
            ) : (
              data.todaySchedules.map((sch) => (
                <Pressable
                  key={sch.id}
                  onPress={() => router.push("/(roles)/exams-attendance")}
                  style={{
                    padding: spacing.sm,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surfaceMuted,
                    gap: 2,
                  }}
                >
                  <AppText variant="buttonLabel">
                    {sch.academicClass.name} · {sch.subject.name} ({sch.subject.code})
                  </AppText>
                  <AppText variant="micro" tone="secondary">
                    {sch.examination.name} · {sch.examinationRoom?.classroom?.name ?? "Room TBD"}
                  </AppText>
                </Pressable>
              ))
            )}
          </SurfaceGroup>

          <SurfaceGroup style={{ gap: spacing.sm }}>
            <AppText variant="rowTitle">{strings.dashboard.quickActions}</AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {quickActions.map((qa) => (
                <Pressable
                  key={qa.route}
                  onPress={() => router.push(qa.route as never)}
                  accessibilityRole="button"
                  style={{
                    minWidth: 138,
                    flexGrow: 1,
                    minHeight: 44,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.borderStrong,
                    backgroundColor: colors.surfaceElevated,
                    justifyContent: "center",
                  }}
                >
                  <AppText variant="bodyMedium" numberOfLines={1}>
                    {qa.label}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </SurfaceGroup>
        </>
      ) : null}
    </ExamShell>
  );
}
