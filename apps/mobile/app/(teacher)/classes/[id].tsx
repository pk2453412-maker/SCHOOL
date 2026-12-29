import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { formatStudentAttendancePercent, naturalCompareRollNumber } from "@arclivo/portal-core";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  BaseButton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PrimaryButton,
  ScreenHeader,
  SearchInput,
  SecondaryButton,
  SectionHeader,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherClasses } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherClassDetailScreen() {
  const router = useRouter();
  const { id, sectionId } = useLocalSearchParams<{ id: string; sectionId?: string }>();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();

  const [tab, setTab] = useState<"OVERVIEW" | "STUDENTS" | "TIMETABLE" | "SUBJECTS">("OVERVIEW");
  const [rosterSearch, setRosterSearch] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [sort, setSort] = useState<"roll" | "name">("roll");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(rosterSearch.trim());
      setPage(1);
    }, 220);
    return () => clearTimeout(timer);
  }, [rosterSearch]);

  const classesQ = useTeacherClasses({
    classId: id,
    sectionId: sectionId || undefined,
    q: debouncedQ || undefined,
    sort,
    page,
    pageSize: 25,
    includeStudents: true,
  });

  const ambiguous = classesQ.data?.ambiguousSections ?? [];
  const cls = classesQ.data?.selectedClass ?? null;

  const sortedStudents = cls
    ? [...cls.students].sort((a, b) =>
        sort === "roll"
          ? naturalCompareRollNumber(a.rollNumber, b.rollNumber) || a.name.localeCompare(b.name)
          : a.name.localeCompare(b.name) || naturalCompareRollNumber(a.rollNumber, b.rollNumber),
      )
    : [];

  const pag = cls?.rosterPagination ?? {
    page: 1,
    pageSize: 25,
    totalCount: cls?.studentCount ?? 0,
    totalPages: 1,
    hasMore: false,
  };

  return (
    <AppScreen
      refreshing={classesQ.isRefetching}
      onRefresh={() => void classesQ.refetch()}
      header={
        <ScreenHeader
          title={cls ? `${cls.className}${cls.sectionName ? ` · ${cls.sectionName}` : ""}` : t("Class Details")}
          subtitle={
            cls
              ? [cls.isClassTeacher ? t("Class Teacher") : t("Subject Teacher"), cls.branchName]
                  .filter(Boolean)
                  .join(" · ")
              : undefined
          }
          showBack
        />
      }
    >
      {classesQ.isLoading ? (
        <ListSkeleton rows={6} />
      ) : classesQ.isError ? (
        <ApiQueryErrorState error={classesQ.error} onRetry={() => void classesQ.refetch()} />
      ) : ambiguous.length > 0 ? (
        <View style={{ gap: spacing.md }}>
          <SectionHeader title={t("Select a section")} />
          <SurfaceGroup>
            {ambiguous.map((sec, idx, arr) => (
              <ListRow
                key={`${sec.academicClassId}:${sec.sectionId ?? "ALL"}`}
                title={`${sec.className}${sec.sectionName ? ` · ${sec.sectionName}` : ""}`}
                subtitle={`${sec.subjects.map((s) => s.subjectName).join(", ") || t("Homeroom")} · ${sec.studentCount} ${t("Students")}`}
                trailing={
                  <StatusIndicator
                    label={sec.isClassTeacher ? t("Class Teacher") : t("Subject Teacher")}
                    tone={sec.isClassTeacher ? "accent" : "neutral"}
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() =>
                  router.replace({
                    pathname: "/(teacher)/classes/[id]",
                    params: { id: sec.academicClassId, sectionId: sec.sectionId ?? "" },
                  })
                }
              />
            ))}
          </SurfaceGroup>
        </View>
      ) : !cls ? (
        <EmptyState
          title={t("Class or section unavailable")}
          description={t("This class or section is not assigned to you in the active session.")}
        />
      ) : (
        <View style={{ gap: spacing.lg }}>
          {/* Summary Strip */}
          <SurfaceGroup>
            <View style={{ flexDirection: "row" }}>
              {[
                { label: t("Students"), val: cls.studentCount },
                { label: t("Subjects"), val: cls.subjects.length },
                { label: t("Today's Periods"), val: cls.todayPeriods?.length ?? 0 },
              ].map((item, idx, arr) => (
                <View
                  key={item.label}
                  style={{
                    flex: 1,
                    alignItems: "center",
                    paddingVertical: spacing.sm,
                    borderRightWidth: idx < arr.length - 1 ? 1 : 0,
                    borderRightColor: colors.divider,
                  }}
                >
                  <AppText variant="bodyMedium" tabular style={{ fontWeight: "700" }}>
                    {item.val}
                  </AppText>
                  <AppText variant="micro" tone="secondary">
                    {item.label}
                  </AppText>
                </View>
              ))}
            </View>
          </SurfaceGroup>

          <SegmentedControl
            value={tab}
            onChange={(v) => setTab(v as "OVERVIEW" | "STUDENTS" | "TIMETABLE" | "SUBJECTS")}
            options={[
              { label: t("Overview"), value: "OVERVIEW" },
              { label: t("Students"), value: "STUDENTS" },
              { label: t("Timetable"), value: "TIMETABLE" },
              { label: t("Subjects"), value: "SUBJECTS" },
            ]}
          />

          {tab === "OVERVIEW" ? (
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
                    onPress={() =>
                      router.push({
                        pathname: "/(teacher)/homework-create",
                        params: {
                          classId: cls.academicClassId,
                          sectionId: cls.sectionId ?? "",
                          subjectId: cls.subjects.length === 1 ? cls.subjects[0]!.subjectId : "",
                        },
                      })
                    }
                  />
                </View>
              </View>

              <SurfaceGroup>
                <ListRow
                  title={t("Learning Materials")}
                  showChevron
                  onPress={() =>
                    router.push({
                      pathname: "/(teacher)/materials",
                      params: { subjectId: cls.subjects[0]?.subjectId ?? "" },
                    })
                  }
                />
                <ListRow
                  title={t("Syllabus Progress")}
                  showChevron
                  onPress={() =>
                    router.push({
                      pathname: "/(teacher)/syllabus",
                      params: {
                        classId: cls.academicClassId,
                        subjectId: cls.subjects[0]?.subjectId ?? "",
                      },
                    })
                  }
                />
                <ListRow
                  title={t("Marks Entry")}
                  showChevron
                  onPress={() => router.push("/(teacher)/marks")}
                />
                <ListRow
                  title={t("Student Directory")}
                  showChevron
                  showDivider={false}
                  onPress={() =>
                    router.push({
                      pathname: "/(teacher)/students",
                      params: { classId: cls.academicClassId, sectionId: cls.sectionId ?? "" },
                    })
                  }
                />
              </SurfaceGroup>
            </View>
          ) : null}

          {tab === "OVERVIEW" || tab === "TIMETABLE" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title={t("Today's Classes")}
                actionLabel={t("Weekly View")}
                onActionPress={() => router.push("/(teacher)/schedule")}
              />
              {!cls.todayPeriods || cls.todayPeriods.length === 0 ? (
                <EmptyState title={t("No periods scheduled today")} />
              ) : (
                <SurfaceGroup>
                  {cls.todayPeriods.map((p, idx, arr) => (
                    <ListRow
                      key={p.id}
                      title={p.subjectName}
                      subtitle={`${p.startTime}–${p.endTime}${p.roomCode ? ` · ${t("Room")} ${p.roomCode}` : ""}`}
                      trailing={
                        <StatusIndicator
                          label={
                            p.kind === "CANCELLED"
                              ? t("Cancelled")
                              : p.isSubstitute
                                ? t("Substitute")
                                : p.isCurrent
                                  ? t("Current")
                                  : t("Scheduled")
                          }
                          tone={
                            p.kind === "CANCELLED"
                              ? "error"
                              : p.isSubstitute
                                ? "warning"
                                : p.isCurrent
                                  ? "success"
                                  : "neutral"
                          }
                          showIcon={false}
                        />
                      }
                      showDivider={idx < arr.length - 1}
                    />
                  ))}
                </SurfaceGroup>
              )}
            </View>
          ) : null}

          {tab === "SUBJECTS" ? (
            <View style={{ gap: spacing.md }}>
              <SectionHeader title={t("Assigned Subjects")} />
              {cls.subjects.length === 0 ? (
                <EmptyState title={t("Homeroom oversight")} />
              ) : (
                <SurfaceGroup>
                  {cls.subjects.map((sub, idx, arr) => (
                    <ListRow
                      key={sub.subjectId}
                      title={sub.subjectName}
                      subtitle={sub.subjectCode}
                      showChevron
                      showDivider={idx < arr.length - 1}
                      onPress={() =>
                        router.push({
                          pathname: "/(teacher)/materials",
                          params: { subjectId: sub.subjectId },
                        })
                      }
                    />
                  ))}
                </SurfaceGroup>
              )}

              {cls.digitalClassrooms.length > 0 ? (
                <View style={{ gap: spacing.sm }}>
                  <SectionHeader title={t("Digital Classrooms")} />
                  <SurfaceGroup>
                    {cls.digitalClassrooms.map((dc, idx, arr) => (
                      <ListRow
                        key={dc.id}
                        title={dc.title}
                        subtitle={dc.subjectName}
                        showDivider={idx < arr.length - 1}
                      />
                    ))}
                  </SurfaceGroup>
                </View>
              ) : null}
            </View>
          ) : null}

          {tab === "OVERVIEW" || tab === "STUDENTS" ? (
            <View style={{ gap: spacing.sm }}>
              <SectionHeader title={`${t("Student Roster")} (${cls.studentCount})`} />
              <SearchInput
                value={rosterSearch}
                onChangeText={setRosterSearch}
                placeholder={t("Search name, roll number or admission number...")}
              />
              <View style={{ flexDirection: "row", gap: spacing.xs }}>
                <FilterChip
                  label={t("Roll Number")}
                  selected={sort === "roll"}
                  onPress={() => {
                    setSort("roll");
                    setPage(1);
                  }}
                />
                <FilterChip
                  label="Name"
                  selected={sort === "name"}
                  onPress={() => {
                    setSort("name");
                    setPage(1);
                  }}
                />
              </View>

              {sortedStudents.length === 0 ? (
                <EmptyState title={t("No Students Found")} />
              ) : (
                <SurfaceGroup>
                  {sortedStudents.map((st, idx, arr) => (
                    <ListRow
                      key={st.enrollmentId}
                      title={st.name}
                      subtitle={[
                        st.rollNumber ? `${t("Roll No.")} ${st.rollNumber}` : null,
                        st.admissionNumber,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      trailing={
                        st.attendancePercentage !== null ? (
                          <StatusIndicator
                            label={formatStudentAttendancePercent(st.attendancePercentage)}
                            tone={st.attendancePercentage >= 75 ? "success" : "warning"}
                            showIcon={false}
                          />
                        ) : (
                          <StatusIndicator label={t("View")} tone="neutral" showIcon={false} />
                        )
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

              {pag.totalPages > 1 ? (
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <AppText variant="micro" tone="secondary" tabular>
                    Page {pag.page} / {pag.totalPages} ({pag.totalCount})
                  </AppText>
                  <View style={{ flexDirection: "row", gap: spacing.xs }}>
                    <BaseButton
                      label={t("Previous")}
                      variant="secondary"
                      compact
                      disabled={pag.page <= 1}
                      onPress={() => setPage((p) => Math.max(1, p - 1))}
                      icon={<ChevronLeft size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                    />
                    <BaseButton
                      label={t("Next")}
                      variant="secondary"
                      compact
                      disabled={!pag.hasMore}
                      onPress={() => setPage((p) => p + 1)}
                      trailingIcon={<ChevronRight size={14} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      )}
    </AppScreen>
  );
}
