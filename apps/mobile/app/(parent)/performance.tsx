import { parentResultScore } from "@arclivo/portal-core";
import React, { useState } from "react";
import { View } from "react-native";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  EmptyState,
  ListRow,
  ListSkeleton,
  MetricTile,
  PermissionDeniedState,
  ScreenHeader,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import { useParentAcademicsOverview, useSwitchParentChild } from "@/features/parent/parent-queries";
import { SubjectPerformanceBars } from "@/features/parent/parent-widgets";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentPerformanceScreen() {
  const childId = useAuthStore((s) => s.selectedChildId);
  return <ChildScreen key={childId} />;
}

function ChildScreen() {
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;
  const canAccess = Boolean(activeChild?.can_access_academics);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const perfQ = useParentAcademicsOverview(activeChild?.id, sessionId, canAccess);
  const data = perfQ.data;

  const trend =
    data?.publishedResultsTrend.filter((r) => parentResultScore(r).percentage !== null) ?? [];
  const latestExam =
    data?.publishedResultsTrend && data.publishedResultsTrend.length > 0
      ? data.publishedResultsTrend[data.publishedResultsTrend.length - 1]
      : null;

  return (
    <AppScreen
      refreshing={perfQ.isRefetching}
      onRefresh={canAccess ? () => void perfQ.refetch() : undefined}
      header={
        <ScreenHeader title={t("Academic Performance")} subtitle={activeChild?.fullName} showBack />
      }
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => {
          setSessionId(null);
          void switchChild(id);
        }}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : !canAccess ? (
        <PermissionDeniedState message={t("Academic performance is disabled for this child.")} />
      ) : perfQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : perfQ.isError ? (
        <ApiQueryErrorState error={perfQ.error} onRetry={() => void perfQ.refetch()} />
      ) : data ? (
        <View style={{ gap: spacing.lg }}>
          {data.availableSessions.length > 1 ? (
            <SelectInput
              label={t("Academic Session")}
              value={data.academicSessionId}
              options={data.availableSessions.map((s) => ({
                label: s.isCurrent ? `${s.name} (${t("Current")})` : s.name,
                value: s.id,
              }))}
              onSelect={(v) => setSessionId(v)}
            />
          ) : null}

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Latest Result")}
                value={latestExam ? parentResultScore(latestExam).percentText : "—"}
                hint={latestExam?.examinationName ?? t("No published result")}
                tone="accent"
              />
            </View>
            <View style={{ width: "48.5%", flexGrow: 1 }}>
              <MetricTile
                label={t("Homework Submitted")}
                value={`${data.assignmentStats.submitted}/${data.assignmentStats.total}`}
                hint={`${data.assignmentStats.reviewed} ${t("reviewed")} · ${data.assignmentStats.overdue} ${t("overdue")}`}
                tone={data.assignmentStats.overdue > 0 ? "warning" : "success"}
              />
            </View>
          </View>

          <SubjectPerformanceBars
            title={t("Subject Scores (Latest Published Exam)")}
            items={data.subjects
              .filter((s) => s.latestPercentage !== null)
              .map((s) => ({
                label: s.name,
                percentage: s.latestPercentage!,
                suffix: s.latestGrade ?? undefined,
              }))}
          />

          {trend.length > 1 ? (
            <SubjectPerformanceBars
              title={t("Examination Trend")}
              items={trend.map((r) => ({
                label: r.examinationName,
                percentage: r.percentage,
                suffix: r.overallGrade ?? undefined,
              }))}
            />
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Subjects & Syllabus Progress")} />
            {data.subjects.length === 0 ? (
              <EmptyState title={t("No enrolled subjects available")} />
            ) : (
              <SurfaceGroup>
                {data.subjects.map((sub, idx, arr) => (
                  <ListRow
                    key={sub.id}
                    title={sub.name}
                    subtitle={[
                      sub.teacherName ? `${t("Teacher")}: ${sub.teacherName}` : null,
                      sub.syllabusCompletionPercent !== null
                        ? `${t("Syllabus")}: ${sub.syllabusCompletionPercent.toFixed(0)}%`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    trailing={
                      sub.latestPercentage !== null ? (
                        <StatusIndicator
                          label={`${sub.latestPercentage.toFixed(1)}%${sub.latestGrade ? ` (${sub.latestGrade})` : ""}`}
                          tone="accent"
                          showIcon={false}
                        />
                      ) : undefined
                    }
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t("Published Teacher Remarks")} />
            {data.recentRemarks.length === 0 ? (
              <EmptyState title={t("No published remarks yet")} />
            ) : (
              <SurfaceGroup>
                {data.recentRemarks.map((rem, idx, arr) => (
                  <ListRow
                    key={rem.id}
                    title={rem.role.replace(/_/g, " ")}
                    subtitle={rem.text}
                    showDivider={idx < arr.length - 1}
                  />
                ))}
              </SurfaceGroup>
            )}
          </View>
        </View>
      ) : null}
    </AppScreen>
  );
}
