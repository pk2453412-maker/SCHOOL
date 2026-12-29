import React, { useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { formatStudentAttendancePercent } from "@arclivo/portal-core";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppScreen,
  AppText,
  Avatar,
  BaseButton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  ScreenHeader,
  SearchInput,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherStudents } from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherStudentsDirectoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ classId?: string; sectionId?: string; subjectId?: string }>();
  const { colors, radius, spacing } = useAppTheme();
  const { t } = useAppLocale();

  const [searchText, setSearchText] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedClassId, setSelectedClassId] = useState(params.classId ?? "");
  const [selectedSectionId, setSelectedSectionId] = useState(params.sectionId ?? "");
  const [selectedSubjectId, setSelectedSubjectId] = useState(params.subjectId ?? "");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchText.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchText]);

  const studentsQ = useTeacherStudents({
    q: debouncedQuery || undefined,
    classId: selectedClassId || undefined,
    sectionId: selectedSectionId || undefined,
    subjectId: selectedSubjectId || undefined,
    page,
    pageSize: 25,
  });

  const data = studentsQ.data;
  const students = data?.students ?? [];
  const filterOptions = data?.filterOptions;
  const availableSections = useMemo(() => {
    const all = filterOptions?.sections ?? [];
    return selectedClassId ? all.filter((s) => s.classId === selectedClassId) : all;
  }, [filterOptions?.sections, selectedClassId]);

  const pag = data?.pagination ?? { page: 1, pageSize: 25, totalCount: 0, totalPages: 1, hasMore: false };
  const summary = data?.summary ?? { totalStudentsCount: 0, assignedClassesCount: 0, assignedSubjectsCount: 0 };
  const hasFilters = Boolean(searchText || selectedClassId || selectedSectionId || selectedSubjectId);

  return (
    <AppScreen scrollable={false} header={<ScreenHeader title={t("My Students")} showBack />}>
      <View style={{ gap: spacing.sm, paddingBottom: spacing.sm }}>
        <SurfaceGroup>
          <View style={{ flexDirection: "row" }}>
            {[
              { label: t("Students"), val: summary.totalStudentsCount },
              { label: t("Classes"), val: summary.assignedClassesCount },
              { label: t("Subjects"), val: summary.assignedSubjectsCount },
            ].map((item, idx, arr) => (
              <View
                key={item.label}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: spacing.xs + 2,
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

        <SearchInput
          value={searchText}
          onChangeText={setSearchText}
          placeholder={t("Search name, roll number or admission number...")}
        />

        {(filterOptions?.classes.length ?? 0) > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            <FilterChip
              label={t("All Classes")}
              selected={!selectedClassId}
              onPress={() => {
                setSelectedClassId("");
                setSelectedSectionId("");
                setPage(1);
              }}
            />
            {filterOptions!.classes.map((c) => (
              <FilterChip
                key={c.id}
                label={c.name}
                selected={selectedClassId === c.id}
                onPress={() => {
                  setSelectedClassId(c.id);
                  if (
                    selectedSectionId &&
                    !(filterOptions?.sections ?? []).some(
                      (s) => s.id === selectedSectionId && s.classId === c.id,
                    )
                  ) {
                    setSelectedSectionId("");
                  }
                  setPage(1);
                }}
              />
            ))}
          </ScrollView>
        ) : null}

        {availableSections.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            <FilterChip
              label={t("All Sections")}
              selected={!selectedSectionId}
              onPress={() => {
                setSelectedSectionId("");
                setPage(1);
              }}
            />
            {availableSections.map((s) => (
              <FilterChip
                key={s.id}
                label={selectedClassId ? s.name : `${s.className} ${s.name}`}
                selected={selectedSectionId === s.id}
                onPress={() => {
                  setSelectedSectionId(s.id);
                  setPage(1);
                }}
              />
            ))}
          </ScrollView>
        ) : null}

        {hasFilters ? (
          <View style={{ flexDirection: "row" }}>
            <FilterChip
              label={t("Clear Filters")}
              selected={false}
              onPress={() => {
                setSearchText("");
                setDebouncedQuery("");
                setSelectedClassId("");
                setSelectedSectionId("");
                setSelectedSubjectId("");
                setPage(1);
              }}
            />
          </View>
        ) : null}
      </View>

      {studentsQ.isLoading && !data ? (
        <ListSkeleton rows={6} />
      ) : studentsQ.isError && !data ? (
        <ApiQueryErrorState error={studentsQ.error} onRetry={() => void studentsQ.refetch()} />
      ) : (
        <FlatList
          data={students}
          keyExtractor={(item) => item.enrollmentId}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={studentsQ.isRefetching}
              onRefresh={() => void studentsQ.refetch()}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={t("No Students Found")}
              description={t("Only students enrolled in your assigned classes and sections appear here.")}
            />
          }
          renderItem={({ item: st, index }) => (
            <View
              style={{
                backgroundColor: colors.surface,
                borderLeftWidth: 1,
                borderRightWidth: 1,
                borderTopWidth: index === 0 ? 1 : 0,
                borderBottomWidth: index === students.length - 1 ? 1 : 0,
                borderColor: colors.border,
                borderTopLeftRadius: index === 0 ? radius.md : 0,
                borderTopRightRadius: index === 0 ? radius.md : 0,
                borderBottomLeftRadius: index === students.length - 1 ? radius.md : 0,
                borderBottomRightRadius: index === students.length - 1 ? radius.md : 0,
                overflow: "hidden",
              }}
            >
              <ListRow
                leading={<Avatar name={st.name} size={36} />}
                title={st.name}
                subtitle={[
                  st.className,
                  st.sectionName,
                  st.rollNumber ? `${t("Roll No.")} ${st.rollNumber}` : null,
                  st.admissionNumber,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={formatStudentAttendancePercent(st.attendancePercentage)}
                    tone={
                      st.attendancePercentage !== null && st.attendancePercentage < 75
                        ? "warning"
                        : st.attendancePercentage !== null
                          ? "success"
                          : "neutral"
                    }
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={index < students.length - 1}
                onPress={() =>
                  router.push({
                    pathname: "/(teacher)/students/[id]",
                    params: { id: st.id },
                  })
                }
              />
            </View>
          )}
          ListFooterComponent={
            pag.totalPages > 1 ? (
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingTop: spacing.md,
                  paddingBottom: spacing.xl,
                }}
              >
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
            ) : (
              <View style={{ height: spacing.xl }} />
            )
          }
        />
      )}
    </AppScreen>
  );
}
