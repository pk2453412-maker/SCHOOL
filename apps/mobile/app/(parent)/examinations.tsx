import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { ChildSwitcher } from "@/components/navigation/workspace-bars";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  DocumentRow,
  EmptyState,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  ScreenHeader,
  SectionHeader,
  SelectInput,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";
import {
  useParentExaminationsOverview,
  useSwitchParentChild,
} from "@/features/parent/parent-queries";
import { formatMinuteClock } from "@/features/parent/parent-widgets";
import { useAuthStore } from "@/stores/auth.store";

export default function ParentExaminationsScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const selectedChildId = useAuthStore((s) => s.selectedChildId);
  const switchChild = useSwitchParentChild();

  const childrenList = bootstrap?.workspaces.identities.children ?? [];
  const activeChild = childrenList.find((c) => c.id === selectedChildId) ?? childrenList[0] ?? null;
  const canAccess = Boolean(activeChild?.can_access_academics);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const examsQ = useParentExaminationsOverview(activeChild?.id, sessionId, canAccess);
  const data = examsQ.data;

  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const activeExam =
    data?.examinations.find((e) => e.id === selectedExamId) ?? data?.examinations[0] ?? null;

  return (
    <AppScreen
      refreshing={examsQ.isRefetching}
      onRefresh={() => void examsQ.refetch()}
      header={<ScreenHeader title={t("Examinations & Report Cards")} subtitle={activeChild?.fullName} showBack />}
    >
      <ChildSwitcher
        childrenList={childrenList}
        selectedChildId={activeChild?.id ?? null}
        onSelectChild={(id) => {
          setSessionId(null);
          setSelectedExamId(null);
          void switchChild(id);
        }}
      />

      {!activeChild ? (
        <EmptyState title={t("No child selected")} />
      ) : !canAccess ? (
        <PermissionDeniedState message={t("Examination access is disabled for this child.")} />
      ) : examsQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : examsQ.isError ? (
        <ApiQueryErrorState error={examsQ.error} onRetry={() => void examsQ.refetch()} />
      ) : !data || data.examinations.length === 0 ? (
        <EmptyState title={t("No examinations scheduled")} description={t("Published schedules and results appear here once released.")} />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {data.availableSessions.length > 1 ? (
            <SelectInput
              label={t("Academic Session")}
              value={data.academicSessionId}
              options={data.availableSessions.map((s) => ({
                label: s.isCurrent ? `${s.name} (${t("Current")})` : s.name,
                value: s.id,
              }))}
              onSelect={(v) => {
                setSessionId(v);
                setSelectedExamId(null);
              }}
            />
          ) : null}

          <SelectInput
            label={t("Select Examination")}
            value={activeExam?.id ?? ""}
            options={data.examinations.map((ex) => ({
              label: `${ex.name} (${ex.startDate})`,
              value: ex.id,
            }))}
            onSelect={(id) => setSelectedExamId(id)}
          />

          {activeExam ? (
            <View style={{ gap: spacing.lg }}>
              <SurfaceGroup style={{ padding: spacing.lg, gap: spacing.xs }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <AppText variant="rowTitle" style={{ flex: 1 }}>
                    {activeExam.name}
                  </AppText>
                  <StatusIndicator label={activeExam.status.replace(/_/g, " ")} tone="info" showIcon={false} />
                </View>
                <AppText variant="meta" tone="secondary" tabular>
                  {[activeExam.termName, activeExam.examTypeName, `${activeExam.startDate} → ${activeExam.endDate}`]
                    .filter(Boolean)
                    .join(" · ")}
                </AppText>
                {activeExam.instructions ? (
                  <AppText variant="meta" tone="secondary" style={{ paddingTop: 4 }}>
                    {activeExam.instructions}
                  </AppText>
                ) : null}
              </SurfaceGroup>

              {activeExam.admitCard || activeExam.reportCard ? (
                <View style={{ gap: spacing.sm }}>
                  <SectionHeader title={t("Official Examination Documents")} />
                  <SurfaceGroup>
                    {activeExam.admitCard ? (
                      <DocumentRow
                        title={`${t("Admit Card")} (${activeExam.admitCard.cardNumber})`}
                        subtitle={activeExam.name}
                        actionLabel={t("Download PDF")}
                        showDivider={Boolean(activeExam.reportCard)}
                        onPress={() =>
                          router.push({
                            pathname: "/(shared)/document-viewer",
                            params: {
                              title: `${activeExam.name} Admit Card`,
                              path: activeExam.admitCard!.downloadUrl,
                              mimeType: "application/pdf",
                              sensitive: "1",
                            },
                          })
                        }
                      />
                    ) : null}
                    {activeExam.reportCard ? (
                      <DocumentRow
                        title={`${t("Report Card")} (${activeExam.reportCard.reportCardNumber})`}
                        subtitle={`${t("Issued")}: ${activeExam.reportCard.issuedAt}`}
                        actionLabel={t("Open PDF")}
                        showDivider={false}
                        onPress={() =>
                          router.push({
                            pathname: "/(shared)/document-viewer",
                            params: {
                              title: `${activeExam.name} Report Card`,
                              path: activeExam.reportCard!.pdfUrl,
                              mimeType: "application/pdf",
                              sensitive: "1",
                            },
                          })
                        }
                      />
                    ) : null}
                  </SurfaceGroup>
                </View>
              ) : null}

              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={t("Examination Timetable & Syllabus")} />
                {activeExam.schedules.length === 0 ? (
                  <EmptyState title={t("No exam dates published yet")} />
                ) : (
                  <SurfaceGroup>
                    {activeExam.schedules.map((sch, idx, arr) => (
                      <ListRow
                        key={sch.id}
                        title={`${sch.subjectName} (${sch.subjectCode})`}
                        subtitle={[
                          `${sch.examDate} · ${formatMinuteClock(sch.startMinute)}–${formatMinuteClock(sch.endMinute)}`,
                          sch.roomName ? `${t("Room")}: ${sch.roomName}` : null,
                          sch.instructions,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        showDivider={idx < arr.length - 1}
                      />
                    ))}
                  </SurfaceGroup>
                )}
              </View>

              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={t("Published Result")} />
                {!activeExam.publishedResult ? (
                  <EmptyState
                    title={t("Result not yet published")}
                    description={t("Subject marks remain hidden until formally approved and published.")}
                  />
                ) : (
                  <SurfaceGroup>
                    <ListRow
                      title={t("Overall Score")}
                      trailing={
                        <AppText variant="rowTitle" tabular>
                          {activeExam.publishedResult.obtainedMarksTotal} / {activeExam.publishedResult.maxMarksTotal} ({activeExam.publishedResult.percentage.toFixed(1)}%)
                        </AppText>
                      }
                    />
                    {activeExam.publishedResult.overallGrade ? (
                      <ListRow
                        title={t("Overall Grade")}
                        trailing={<StatusIndicator label={activeExam.publishedResult.overallGrade} tone="success" showIcon={false} />}
                      />
                    ) : null}
                    {activeExam.publishedResult.subjectResults.map((sr, idx, arr) => (
                      <ListRow
                        key={sr.subjectId}
                        title={sr.subjectName}
                        subtitle={sr.remarks ?? undefined}
                        trailing={
                          <AppText variant="bodyMedium" tabular>
                            {sr.obtainedMarks} / {sr.maxMarks} {sr.grade ? `(${sr.grade})` : ""}
                          </AppText>
                        }
                        showDivider={idx < arr.length - 1}
                      />
                    ))}
                  </SurfaceGroup>
                )}
              </View>
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
