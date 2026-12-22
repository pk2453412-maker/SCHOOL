import React, { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  Calendar,
  CheckSquare,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  UserCheck,
  Users,
} from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppHeader,
  AppScreen,
  BottomSheet,
  EmptyState,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  useAppTheme,
} from "@/design-system";
import { hasCoordPermission } from "@/features/coordinator/coordinator-api";
import { useCoordinatorLocale } from "@/features/coordinator/coordinator-locale";
import { useMobileCapabilities } from "@/permissions/role-capabilities";
import { useAuthStore } from "@/stores/auth.store";

interface CurriculumRow {
  id: string;
  grade_name: string;
  title: string;
  version: number;
  status: string;
}

export default function AcademicCoordinatorAcademicsScreen() {
  const router = useRouter();
  const { colors, spacing } = useAppTheme();
  const { t } = useCoordinatorLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const sessionId = bootstrap?.academicSession.currentSession?.id ?? "NONE";
  const epoch = useAuthStore((s) => s.workspaceEpoch);
  const caps = useMobileCapabilities();

  const [curriculumOpen, setCurriculumOpen] = useState(false);
  const canViewCurriculum = hasCoordPermission(bootstrap, "curriculum.view");
  const canManageQuestions = hasCoordPermission(
    bootstrap,
    "school.lms.questions.manage",
    "school.lms.quizzes.create",
    "school.lms.view",
  );

  const curriculumQ = useQuery({
    queryKey: ["coord-curriculums", schoolId, sessionId, epoch],
    enabled: curriculumOpen && canViewCurriculum && Boolean(schoolId),
    queryFn: ({ signal }) =>
      mobileApi.get<CurriculumRow[]>("/api/v1/school/academics/curriculum", { signal }),
  });

  if (!caps.canViewAcademics && !caps.canViewHomeworkPlans) {
    return (
      <AppScreen header={<AppHeader title={t("Academics")} />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  return (
    <AppScreen header={<AppHeader title={t("Academics")} subtitle={bootstrap?.school.name} />}>
      <LeadershipContextBar />

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Academic Planning")} />
        <SurfaceGroup>
          <ListRow
            title={t("Academic Sessions")}
            subtitle="Configure sessions & transition config"
            leading={<Calendar size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(leadership)/academics/sessions" as never)}
          />
          <ListRow
            title={t("Classes & Sections")}
            subtitle="Class structure, student count & sections"
            leading={<Layers size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(leadership)/academics/classes" as never)}
          />
          <ListRow
            title={t("Subjects")}
            subtitle="Core, elective, language & lab catalog"
            leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(leadership)/academics/subjects" as never)}
          />
          {canViewCurriculum ? (
            <ListRow
              title={t("Curriculum")}
              subtitle="Grade-wise curriculum & weekly subject loads"
              leading={<FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              onPress={() => setCurriculumOpen(true)}
            />
          ) : null}
          <ListRow
            title={t("Teacher Allocation")}
            subtitle="Assign subject teachers & class teachers"
            leading={<UserCheck size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(leadership)/academics/allocations" as never)}
          />
          <ListRow
            title={t("Teacher Workload")}
            subtitle="Weekly scheduled vs preferred limits"
            leading={<Users size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(leadership)/academics/workload" as never)}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("Lesson Plans")} />
        <SurfaceGroup>
          <ListRow
            title={t("Lesson Plan Review")}
            subtitle="Review objectives, activities, approve or request revisions"
            leading={<CheckSquare size={18} color={colors.warning} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(academic-coordinator)/lesson-plans" as never)}
          />
          <ListRow
            title={t("Syllabus Progress")}
            subtitle="Chapters, topics, weighted progress & outcomes"
            leading={<GraduationCap size={18} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            showDivider={false}
            onPress={() => router.push("/(academic-coordinator)/syllabus" as never)}
          />
        </SurfaceGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t("LMS & Resources")} />
        <SurfaceGroup>
          <ListRow
            title={t("LMS & Resources")}
            subtitle="Courses, homework, submissions & study materials"
            leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
            showChevron
            onPress={() => router.push("/(academic-coordinator)/lms-resources" as never)}
          />
          {canManageQuestions ? (
            <ListRow
              title={t("Question Bank & Quizzes")}
              subtitle="Browse questions, quizzes & publication controls"
              leading={<HelpCircle size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
              showChevron
              showDivider={false}
              onPress={() => router.push("/(academic-coordinator)/question-bank" as never)}
            />
          ) : null}
        </SurfaceGroup>
      </View>

      <BottomSheet
        visible={curriculumOpen}
        title={t("Curriculum")}
        onClose={() => setCurriculumOpen(false)}
      >
        {curriculumQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : curriculumQ.isError ? (
          <ApiQueryErrorState error={curriculumQ.error} onRetry={() => void curriculumQ.refetch()} />
        ) : (curriculumQ.data ?? []).length === 0 ? (
          <EmptyState title="No curriculums defined for this session" />
        ) : (
          <SurfaceGroup>
            {(curriculumQ.data ?? []).map((cur, idx, arr) => (
              <ListRow
                key={cur.id}
                title={cur.title}
                subtitle={`${cur.grade_name} • v${cur.version}`}
                trailing={
                  <StatusIndicator
                    label={cur.status}
                    tone={cur.status === "PUBLISHED" || cur.status === "ACTIVE" ? "success" : "accent"}
                    showIcon={false}
                  />
                }
                showDivider={idx < arr.length - 1}
              />
            ))}
          </SurfaceGroup>
        )}
      </BottomSheet>
    </AppScreen>
  );
}
