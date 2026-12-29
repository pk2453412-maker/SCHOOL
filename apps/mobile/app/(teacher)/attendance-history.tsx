import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import {
  useTeacherAttendanceHistory,
  useTeacherClasses,
  useTeacherDashboard,
} from "@/features/teacher/teacher-queries";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  EmptyState,
  FilterChip,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useAppLocale } from "@/localization/i18n";

function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const dt = new Date(`${baseIso}T00:00:00.000Z`);
  if (Number.isNaN(dt.getTime())) return baseIso;
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

export default function TeacherAttendanceHistoryScreen() {
  const router = useRouter();
  const { spacing } = useAppTheme();
  const { t } = useAppLocale();

  const dashQ = useTeacherDashboard();
  const classesQ = useTeacherClasses({ includeStudents: false });
  const schoolToday = classesQ.data?.context.todayDate ?? dashQ.data?.todayDate ?? "";

  const [tab, setTab] = useState<"sessions" | "corrections">("sessions");
  const [datePreset, setDatePreset] = useState<"all" | "7d" | "30d" | "month">("30d");
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [selectedStatus, setSelectedStatus] = useState<string>("");
  const [page, setPage] = useState(1);

  const range = useMemo(() => {
    if (!schoolToday || datePreset === "all") return { fromDate: undefined, toDate: undefined };
    if (datePreset === "7d") {
      return { fromDate: shiftIsoDate(schoolToday, -7), toDate: schoolToday };
    }
    if (datePreset === "30d") {
      return { fromDate: shiftIsoDate(schoolToday, -30), toDate: schoolToday };
    }
    return { fromDate: `${schoolToday.slice(0, 7)}-01`, toDate: schoolToday };
  }, [schoolToday, datePreset]);

  const histQ = useTeacherAttendanceHistory({
    fromDate: range.fromDate,
    toDate: range.toDate,
    classId: selectedClassId || undefined,
    status: selectedStatus || undefined,
    page,
    pageSize: 20,
    enabled: datePreset === "all" || Boolean(schoolToday),
  });

  const classOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of classesQ.data?.classes ?? []) {
      if (!map.has(c.academicClassId)) map.set(c.academicClassId, c.className);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [classesQ.data?.classes]);

  return (
    <AppScreen
      header={<ScreenHeader title={t("Attendance History")} showBack />}
      refreshing={histQ.isRefetching}
      onRefresh={() => void histQ.refetch()}
    >
      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: "sessions", label: "Registers" },
          {
            value: "corrections",
            label: `${t("Corrections")} (${histQ.data?.corrections.length ?? 0})`,
          },
        ]}
      />

      {tab === "sessions" ? (
        <View style={{ gap: spacing.sm }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.xs }}
          >
            {[
              { k: "7d", l: "Last 7 Days" },
              { k: "30d", l: "Last 30 Days" },
              { k: "month", l: "This Month" },
              { k: "all", l: "All Session" },
            ].map((p) => (
              <FilterChip
                key={p.k}
                label={p.l}
                selected={datePreset === p.k}
                onPress={() => {
                  setDatePreset(p.k as typeof datePreset);
                  setPage(1);
                }}
              />
            ))}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.xs }}
          >
            <FilterChip
              label={t("All Classes")}
              selected={!selectedClassId}
              onPress={() => {
                setSelectedClassId("");
                setPage(1);
              }}
            />
            {classOptions.map((c) => (
              <FilterChip
                key={c.id}
                label={c.name}
                selected={selectedClassId === c.id}
                onPress={() => {
                  setSelectedClassId(c.id);
                  setPage(1);
                }}
              />
            ))}
            {["DRAFT", "SUBMITTED", "FINALIZED"].map((st) => (
              <FilterChip
                key={st}
                label={st}
                selected={selectedStatus === st}
                onPress={() => {
                  setSelectedStatus((prev) => (prev === st ? "" : st));
                  setPage(1);
                }}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {histQ.isPending ? (
        <ListSkeleton rows={5} rowHeight={56} />
      ) : histQ.isError ? (
        <ApiQueryErrorState error={histQ.error} onRetry={() => void histQ.refetch()} />
      ) : tab === "sessions" ? (
        histQ.data.sessions.length === 0 ? (
          <EmptyState
            title="No attendance registers found"
            description="Saved drafts or submitted attendance registers matching your filters appear here."
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            <SectionHeader title={`Registers (${histQ.data.pagination.totalCount})`} />
            <SurfaceGroup>
              {histQ.data.sessions.map((s, idx) => (
                <ListRow
                  key={s.id}
                  title={`${s.className}${s.sectionName ? ` · ${s.sectionName}` : ""}`}
                  subtitle={`${s.attendanceDate} · ${s.recordingMode} · ${s.markedCount}/${s.totalEligible} marked`}
                  showChevron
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
                  showDivider={idx < histQ.data.sessions.length - 1}
                  onPress={() =>
                    router.push({
                      pathname: "/(teacher)/attendance",
                      params: {
                        classId: s.classId,
                        ...(s.sectionId ? { sectionId: s.sectionId } : {}),
                        date: s.attendanceDate,
                      },
                    })
                  }
                />
              ))}
            </SurfaceGroup>

            {histQ.data.pagination.totalPages > 1 ? (
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm }}>
                <SecondaryButton
                  label="Previous"
                  compact
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                />
                <AppText variant="micro" tone="secondary" tabular>
                  Page {histQ.data.pagination.page} of {histQ.data.pagination.totalPages}
                </AppText>
                <SecondaryButton
                  label="Next"
                  compact
                  disabled={!histQ.data.pagination.hasMore}
                  onPress={() => setPage((p) => p + 1)}
                />
              </View>
            ) : null}
          </View>
        )
      ) : histQ.data.corrections.length === 0 ? (
        <EmptyState
          title="No correction requests"
          description="Correction requests filed on submitted attendance registers appear here."
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t("Correction Requests")} />
          <SurfaceGroup>
            {histQ.data.corrections.map((c, idx) => (
              <ListRow
                key={c.id}
                title={`${c.attendanceDate} · ${c.previousStatus} → ${c.requestedStatus}`}
                subtitle={`${c.reason}${c.reviewNotes ? ` · Reviewer: ${c.reviewNotes}` : ""}`}
                trailing={
                  <StatusIndicator
                    label={c.status}
                    tone={
                      c.status === "APPROVED"
                        ? "success"
                        : c.status === "REJECTED"
                          ? "error"
                          : "warning"
                    }
                    showIcon={false}
                  />
                }
                showDivider={idx < histQ.data.corrections.length - 1}
              />
            ))}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
