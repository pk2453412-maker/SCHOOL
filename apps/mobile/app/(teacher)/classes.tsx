import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { BookOpen, Clock3, Users } from "lucide-react-native";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  AppText,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  SearchInput,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { useTeacherClasses } from "@/features/teacher/teacher-queries";
import { performWorkspaceSwitch } from "@/features/workspace/session-lifecycle";
import { useAppLocale } from "@/localization/i18n";

export default function TeacherClassesScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const [searchText, setSearchText] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  const classesQ = useTeacherClasses({ includeStudents: false });
  const data = classesQ.data;
  const classes = useMemo(() => data?.classes ?? [], [data?.classes]);

  const subjectOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of classes) {
      for (const s of c.subjects) {
        if (!map.has(s.subjectId)) map.set(s.subjectId, s.subjectName);
      }
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [classes]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return classes.filter((c) => {
      if (subjectFilter && !c.subjects.some((s) => s.subjectId === subjectFilter)) return false;
      if (!q) return true;
      const hay = [
        c.className,
        c.sectionName ?? "",
        c.branchName,
        ...c.subjects.map((s) => `${s.subjectName} ${s.subjectCode}`),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [classes, searchText, subjectFilter]);

  const summary = data?.summary ?? {
    assignedClassesCount: classes.length,
    totalStudentsCount: classes.reduce((a, b) => a + b.studentCount, 0),
    assignedSubjectsCount: subjectOptions.length,
    homeroomClassesCount: classes.filter((c) => c.isClassTeacher).length,
  };
  const ctx = data?.context;

  const handleSessionSwitch = async (academicSessionId: string) => {
    if (switching || academicSessionId === ctx?.academicSessionId) return;
    setSwitching(true);
    setSwitchError(null);
    try {
      await performWorkspaceSwitch({ academicSessionId });
    } catch (err) {
      setSwitchError(err instanceof Error ? err.message : t("Unable to load data"));
    } finally {
      setSwitching(false);
    }
  };

  const handleBranchSwitch = async (branchId: string) => {
    if (switching || branchId === ctx?.branchId) return;
    setSwitching(true);
    setSwitchError(null);
    try {
      await performWorkspaceSwitch({ branchId });
    } catch (err) {
      setSwitchError(err instanceof Error ? err.message : t("Unable to load data"));
    } finally {
      setSwitching(false);
    }
  };

  return (
    <AppScreen
      refreshing={classesQ.isRefetching}
      onRefresh={() => void classesQ.refetch()}
      header={
        <AppHeader
          title={t("My Classes")}
          subtitle={
            ctx
              ? [ctx.academicSessionName, ctx.branchName].filter(Boolean).join(" · ")
              : t("Authorized classes, sections and student rosters")
          }
        />
      }
    >
      {ctx && ctx.availableSessions.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          {ctx.availableSessions.map((ses) => (
            <FilterChip
              key={ses.id}
              label={`${ses.name}${ses.isArchived ? ` · ${t("Archived")}` : ""}`}
              selected={ses.id === ctx.academicSessionId}
              onPress={() => void handleSessionSwitch(ses.id)}
            />
          ))}
        </ScrollView>
      ) : null}

      {ctx && ctx.canSwitchBranch && ctx.authorizedBranches.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          {ctx.authorizedBranches.map((br) => (
            <FilterChip
              key={br.id}
              label={br.name}
              selected={br.id === ctx.branchId}
              onPress={() => void handleBranchSwitch(br.id)}
            />
          ))}
        </ScrollView>
      ) : null}

      {switchError ? (
        <AppText variant="micro" color={colors.error}>
          {switchError}
        </AppText>
      ) : null}

      {/* Horizontal Summary Strip */}
      <SurfaceGroup>
        <View style={{ flexDirection: "row" }}>
          {[
            { label: t("Classes"), val: summary.assignedClassesCount },
            { label: t("Students"), val: summary.totalStudentsCount },
            { label: t("Subjects"), val: summary.assignedSubjectsCount },
            { label: t("Homeroom"), val: summary.homeroomClassesCount },
          ].map((item, idx, arr) => (
            <View
              key={item.label}
              style={{
                flex: 1,
                alignItems: "center",
                paddingVertical: spacing.sm,
                paddingHorizontal: 4,
                borderRightWidth: idx < arr.length - 1 ? 1 : 0,
                borderRightColor: colors.divider,
              }}
            >
              <AppText variant="bodyMedium" tabular style={{ fontWeight: "700" }}>
                {String(item.val).padStart(2, "0")}
              </AppText>
              <AppText variant="micro" tone="secondary" numberOfLines={1}>
                {item.label}
              </AppText>
            </View>
          ))}
        </View>
      </SurfaceGroup>

      <SearchInput
        value={searchText}
        onChangeText={setSearchText}
        placeholder={t("Search classes or subjects...")}
      />

      {subjectOptions.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
          <FilterChip label={t("All Subjects")} selected={!subjectFilter} onPress={() => setSubjectFilter("")} />
          {subjectOptions.map((s) => (
            <FilterChip
              key={s.id}
              label={s.name}
              selected={subjectFilter === s.id}
              onPress={() => setSubjectFilter(s.id)}
            />
          ))}
        </ScrollView>
      ) : null}

      <SurfaceGroup>
        <ListRow
          leading={<Users size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
          title={t("Student Directory")}
          subtitle={t("Search students across assigned classes")}
          showChevron
          showDivider={false}
          onPress={() => router.push("/(teacher)/students")}
        />
      </SurfaceGroup>

      {classesQ.isLoading ? (
        <ListSkeleton rows={5} />
      ) : classesQ.isError ? (
        <ApiQueryErrorState error={classesQ.error} onRetry={() => void classesQ.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={classes.length === 0 ? t("No Classes Assigned") : t("No classes match your filter")}
          description={t("Assigned classes and sections appear once allocated by school administration.")}
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={`${t("Assigned Classes")} (${filtered.length})`} />
          <SurfaceGroup>
            {filtered.map((cls, idx, arr) => (
              <ListRow
                key={`${cls.branchId}:${cls.academicSessionId}:${cls.academicClassId}:${cls.sectionId ?? "all"}`}
                leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                title={`${cls.className}${cls.sectionName ? ` · ${cls.sectionName}` : ""}`}
                subtitle={[
                  cls.subjects.map((s) => s.subjectName).join(", ") || t("Homeroom"),
                  `${cls.studentCount} ${t("Students")}`,
                  cls.branchName,
                  cls.nextLesson ? `${cls.nextLesson.subjectName} ${cls.nextLesson.startTime}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                trailing={
                  <StatusIndicator
                    label={cls.isClassTeacher ? t("Class Teacher") : t("Subject Teacher")}
                    tone={cls.isClassTeacher ? "accent" : "neutral"}
                    showIcon={false}
                  />
                }
                showChevron
                showDivider={idx < arr.length - 1}
                onPress={() =>
                  router.push({
                    pathname: "/(teacher)/classes/[id]",
                    params: {
                      id: cls.academicClassId,
                      sectionId: cls.sectionId ?? "",
                    },
                  })
                }
              />
            ))}
          </SurfaceGroup>
        </View>
      )}
    </AppScreen>
  );
}
