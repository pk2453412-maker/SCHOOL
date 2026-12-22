import React, { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Plus, Users } from "lucide-react-native";
import { buildQueryPath } from "@arclivo/api-client";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  BottomSheet,
  DirectorySkeleton,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  IconButton,
  ListRow,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import {
  useAdminClasses,
  useAdminSections,
  useAdminSubjects,
  useAdminTeacherAssignments,
} from "@/features/admin/admin-api";
import { useAdminLocale } from "@/features/admin/admin-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface TeacherOption {
  id: string;
  display_name?: string;
  fullName?: string;
  employee_code?: string;
}

export default function TeacherAllocationsScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useAdminLocale();
  const queryClient = useQueryClient();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const caps = useMobileCapabilities();

  const branchId =
    bootstrap?.branch.currentBranch?.id ?? bootstrap?.branch.authorizedBranches[0]?.id ?? "";
  const sessionId =
    bootstrap?.academicSession.currentSession?.id ??
    bootstrap?.academicSession.availableSessions[0]?.id ??
    "";

  const perms = new Set(bootstrap?.capabilities.permissions ?? []);
  const canAssignSubject = perms.has("academics.assign_teachers");
  const canAssignClassTeacher = perms.has("academics.assign_class_teachers");
  const canAssign = canAssignSubject || canAssignClassTeacher;

  const assignmentsQ = useAdminTeacherAssignments(sessionId || undefined, caps.canViewAcademics);
  const classesQ = useAdminClasses(sessionId || undefined, caps.canViewAcademics);
  const subjectsQ = useAdminSubjects(caps.canViewAcademics);

  const [mode, setMode] = useState<"SUBJECT" | "CLASS_TEACHER">("SUBJECT");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSectionId, setSelectedSectionId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [weeklyPeriods, setWeeklyPeriods] = useState("5");
  const [ctReason, setCtReason] = useState("Annual class teacher assignment");
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const sectionsQ = useAdminSections(selectedClassId || undefined, sessionId || undefined, Boolean(selectedClassId));
  const teachersQ = useQuery({
    queryKey: ["admin-teacher-options", bootstrap?.school.id],
    enabled: sheetOpen,
    queryFn: () =>
      mobileApi.get<{ items?: TeacherOption[]; employees?: TeacherOption[] }>(
        buildQueryPath("/api/v1/school/teachers", { page: 0, pageSize: 50 }),
      ),
  });

  const teacherOptions = useMemo(
    () => teachersQ.data?.items ?? teachersQ.data?.employees ?? [],
    [teachersQ.data],
  );
  const classes = classesQ.data ?? [];
  const sections = sectionsQ.data ?? [];
  const subjects = subjectsQ.data?.subjects ?? [];
  const assignments = assignmentsQ.data ?? [];

  const assignM = useMutation({
    mutationFn: () => {
      const todayIso = new Date().toISOString().slice(0, 10);
      if (mode === "CLASS_TEACHER") {
        return mobileApi.post("/api/v1/school/academics/teachers", {
          kind: "CLASS_TEACHER",
          branchId,
          academicSessionId: sessionId,
          sectionId: selectedSectionId,
          employeeId: selectedTeacherId,
          role: "PRIMARY",
          effectiveFrom: todayIso,
          reason: ctReason.trim() || "Class teacher assignment",
        });
      }
      return mobileApi.post("/api/v1/school/academics/teachers", {
        branchId,
        academicSessionId: sessionId,
        employeeId: selectedTeacherId,
        academicClassId: selectedClassId,
        sectionId: selectedSectionId,
        subjectId: selectedSubjectId,
        assignmentRole: "PRIMARY_TEACHER",
        requiredWeeklyPeriods: Math.max(1, Math.min(40, Number(weeklyPeriods) || 5)),
        effectiveFrom: todayIso,
      });
    },
    onSuccess: () => {
      setSheetOpen(false);
      setNotice({
        text: mode === "CLASS_TEACHER" ? "Class teacher assigned." : "Subject teacher assigned.",
        tone: "success",
      });
      void queryClient.invalidateQueries({ queryKey: ["admin-teacher-assignments"] });
    },
    onError: (err) => setNotice({ text: t(toConciseErrorMessage(err, "Assignment failed.")), tone: "error" }),
  });

  if (!caps.canViewAcademics) {
    return (
      <AppScreen header={<AppHeader title={t("Teacher Allocation")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const canSubmit =
    Boolean(branchId) &&
    Boolean(sessionId) &&
    Boolean(selectedTeacherId) &&
    Boolean(selectedSectionId) &&
    (mode === "CLASS_TEACHER"
      ? ctReason.trim().length >= 2
      : Boolean(selectedClassId) && Boolean(selectedSubjectId));

  return (
    <AppScreen
      refreshing={assignmentsQ.isRefetching}
      onRefresh={() => void assignmentsQ.refetch()}
      header={
        <AppHeader
          title={t("Teacher Allocation")}
          subtitle={`${assignments.length} active`}
          showBack
          rightAction={
            canAssign ? (
              <IconButton
                accessibilityLabel={t("Assign Teacher")}
                onPress={() => setSheetOpen(true)}
                icon={<Plus size={20} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              />
            ) : undefined
          }
        />
      }
    >
      {notice ? <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} /> : null}

      {assignmentsQ.isLoading ? (
        <DirectorySkeleton rows={6} />
      ) : assignmentsQ.isError ? (
        <ApiQueryErrorState error={assignmentsQ.error} onRetry={() => void assignmentsQ.refetch()} />
      ) : assignments.length === 0 ? (
        <EmptyState title="No teacher assignments configured" />
      ) : (
        <SurfaceGroup>
          {assignments.map((a, idx, arr) => (
            <ListRow
              key={a.id}
              leading={<BookOpen size={17} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              title={`${a.teacher_name} • ${a.subject_name}`}
              subtitle={[a.class_name, a.section_name, `${a.required_weekly_periods} periods/wk`]
                .filter(Boolean)
                .join(" · ")}
              trailing={
                <StatusIndicator
                  label={a.assignment_role.replace(/_/g, " ")}
                  tone={a.status === "ACTIVE" ? "success" : "neutral"}
                  showIcon={false}
                />
              }
              showDivider={idx < arr.length - 1}
            />
          ))}
        </SurfaceGroup>
      )}

      <BottomSheet visible={sheetOpen} title={t("Assign Teacher")} onClose={() => setSheetOpen(false)}>
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: "row", gap: spacing.xs }}>
            {canAssignSubject ? (
              <FilterChip label="Subject Teacher" selected={mode === "SUBJECT"} onPress={() => setMode("SUBJECT")} />
            ) : null}
            {canAssignClassTeacher ? (
              <FilterChip label={t("Class Teacher")} selected={mode === "CLASS_TEACHER"} onPress={() => setMode("CLASS_TEACHER")} />
            ) : null}
          </View>

          <SectionHeader title="Teacher" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {teacherOptions.map((tc) => (
              <FilterChip
                key={tc.id}
                label={tc.display_name ?? tc.fullName ?? tc.employee_code ?? "Teacher"}
                selected={selectedTeacherId === tc.id}
                onPress={() => setSelectedTeacherId(tc.id)}
              />
            ))}
          </ScrollView>

          <SectionHeader title="Class" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            {classes.map((c) => (
              <FilterChip
                key={c.id}
                label={c.name}
                selected={selectedClassId === c.id}
                onPress={() => {
                  setSelectedClassId(c.id);
                  setSelectedSectionId("");
                }}
              />
            ))}
          </ScrollView>

          {selectedClassId ? (
            <>
              <SectionHeader title="Section" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
                {sections.map((sec) => (
                  <FilterChip
                    key={sec.id}
                    label={sec.name}
                    selected={selectedSectionId === sec.id}
                    onPress={() => setSelectedSectionId(sec.id)}
                  />
                ))}
              </ScrollView>
            </>
          ) : null}

          {mode === "SUBJECT" ? (
            <>
              <SectionHeader title="Subject" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
                {subjects.map((sub) => (
                  <FilterChip
                    key={sub.id}
                    label={sub.name}
                    selected={selectedSubjectId === sub.id}
                    onPress={() => setSelectedSubjectId(sub.id)}
                  />
                ))}
              </ScrollView>
              <TextInputField
                label="Weekly Periods"
                value={weeklyPeriods}
                onChangeText={setWeeklyPeriods}
                keyboardType="numeric"
                placeholder="5"
              />
            </>
          ) : (
            <TextInputField
              label="Assignment Reason *"
              value={ctReason}
              onChangeText={setCtReason}
              placeholder="Annual class teacher assignment"
            />
          )}

          <AppButton
            label={mode === "CLASS_TEACHER" ? t("Assign Class Teacher") : t("Assign Teacher")}
            icon={<Users size={15} color={colors.surface} strokeWidth={ICON_STROKE_WIDTH} />}
            loading={assignM.isPending}
            disabled={!canSubmit || assignM.isPending}
            onPress={() => assignM.mutate()}
          />
        </View>
      </BottomSheet>
    </AppScreen>
  );
}
