import React, { useMemo, useState } from "react";
import { Linking, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, FileText, FolderOpen } from "lucide-react-native";
import { mobileApi, toConciseErrorMessage } from "@/api/session-client";
import { LeadershipContextBar } from "@/components/navigation/LeadershipContextHeader";
import {
  ApiQueryErrorState,
  AppButton,
  AppHeader,
  AppScreen,
  AppText,
  BottomSheet,
  ConfirmationDialog,
  EmptyState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListRow,
  ListSkeleton,
  PermissionDeniedState,
  SearchInput,
  SegmentedControl,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  Toast,
  useAppTheme,
} from "@/design-system";
import { hasCoordPermission, invalidateCoordinator } from "@/features/coordinator/coordinator-api";
import { useCoordinatorLocale } from "@/features/coordinator/coordinator-locale";
import { useAuthStore } from "@/stores/auth.store";

type ResourceTab = "SUBMISSIONS" | "HOMEWORK" | "COURSES" | "MATERIALS";

interface SubmissionRow {
  id: string;
  status: string;
  isLate?: boolean;
  submittedAt?: string | null;
  assignment?: {
    id: string;
    title: string;
    maxMarks?: number | null;
    assignmentType?: string | null;
    dueAt?: string | null;
  } | null;
  student?: {
    firstName?: string | null;
    lastName?: string | null;
    admissionNumber?: string | null;
  } | null;
  grade?: {
    obtainedMarks?: number | null;
    maxMarksSnapshot?: number | null;
    letterGrade?: string | null;
    isFeedbackPublished?: boolean;
  } | null;
  feedbacks?: Array<{ feedbackText?: string | null }>;
}

interface HomeworkRow {
  id: string;
  title: string;
  assignmentType?: string;
  dueAt?: string | null;
  maxMarks?: number | null;
  status?: string;
  subject?: { name?: string | null } | null;
  academicClass?: { name?: string | null } | null;
}

interface CourseRow {
  id: string;
  title: string;
  code?: string | null;
  status: string;
  subject?: { name?: string | null } | null;
  academicClass?: { name?: string | null } | null;
}

interface MaterialRow {
  id: string;
  title: string;
  materialType?: string | null;
  externalUrl?: string | null;
  fileAssetId?: string | null;
  subject?: { name?: string | null } | null;
}

export default function AcademicCoordinatorLmsResourcesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, spacing } = useAppTheme();
  const { t } = useCoordinatorLocale();
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const schoolId = bootstrap?.school.id;
  const epoch = useAuthStore((s) => s.workspaceEpoch);

  const canViewLms = hasCoordPermission(
    bootstrap,
    "school.lms.view",
    "school.lms.assignments.review",
    "school.lms.progress.view",
    "homework.view",
    "homework.review",
  );
  const canGrade = hasCoordPermission(
    bootstrap,
    "school.lms.assignments.review",
    "homework.review",
    "grades.enter",
  );
  const canPublishCourse = hasCoordPermission(
    bootstrap,
    "school.lms.courses.publish",
    "school.lms.courses.create",
  );

  const [tab, setTab] = useState<ResourceTab>("SUBMISSIONS");
  const [search, setSearch] = useState("");
  const [subFilter, setSubFilter] = useState<"ALL" | "PENDING" | "GRADED">("ALL");
  const [selectedSub, setSelectedSub] = useState<SubmissionRow | null>(null);
  const [marksInput, setMarksInput] = useState("");
  const [feedbackInput, setFeedbackInput] = useState("");
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [courseConfirm, setCourseConfirm] = useState<{
    course: CourseRow;
    action: "PUBLISH" | "UNPUBLISH";
  } | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const subQ = useQuery({
    queryKey: ["coord-lms-submissions", schoolId, epoch],
    enabled: canViewLms && Boolean(schoolId) && tab === "SUBMISSIONS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ submissions?: SubmissionRow[] }>("/api/v1/school/lms/submissions", {
        signal,
      }),
  });

  const hwQ = useQuery({
    queryKey: ["coord-lms-homework", schoolId, epoch],
    enabled: canViewLms && Boolean(schoolId) && tab === "HOMEWORK",
    queryFn: ({ signal }) =>
      mobileApi.get<{ homework?: HomeworkRow[] }>("/api/v1/school/lms/homework", { signal }),
  });

  const coursesQ = useQuery({
    queryKey: ["coord-lms-courses", schoolId, epoch],
    enabled: canViewLms && Boolean(schoolId) && tab === "COURSES",
    queryFn: ({ signal }) =>
      mobileApi.get<{ courses?: CourseRow[] }>("/api/v1/school/lms/courses", { signal }),
  });

  const matsQ = useQuery({
    queryKey: ["coord-lms-materials", schoolId, epoch],
    enabled: canViewLms && Boolean(schoolId) && tab === "MATERIALS",
    queryFn: ({ signal }) =>
      mobileApi.get<{ materials?: MaterialRow[] }>("/api/v1/school/lms/materials", { signal }),
  });

  const gradeMut = useMutation({
    mutationFn: (vars: {
      id: string;
      action: "GRADED" | "RETURN_FOR_CORRECTION";
      obtainedMarks?: number;
      feedbackText?: string;
    }) =>
      mobileApi.post(`/api/v1/school/lms/submissions/${encodeURIComponent(vars.id)}/grade`, {
        action: vars.action,
        obtainedMarks: vars.obtainedMarks,
        feedbackText: vars.feedbackText,
        criterionScores: [],
      }),
    onSuccess: (_res, vars) => {
      invalidateCoordinator(queryClient);
      setSelectedSub(null);
      setGradeError(null);
      setNotice({
        text:
          vars.action === "GRADED"
            ? "Submission graded and recorded."
            : "Submission returned to student for correction.",
        tone: "success",
      });
    },
    onError: (err) => {
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const courseMut = useMutation({
    mutationFn: (vars: { id: string; action: "PUBLISH" | "UNPUBLISH" }) =>
      mobileApi.post(`/api/v1/school/lms/courses/${encodeURIComponent(vars.id)}/publish`, {
        action: vars.action,
      }),
    onSuccess: (_res, vars) => {
      invalidateCoordinator(queryClient);
      setCourseConfirm(null);
      setNotice({
        text: `Course ${vars.action.toLowerCase()}ed successfully.`,
        tone: "success",
      });
    },
    onError: (err) => {
      setCourseConfirm(null);
      setNotice({ text: toConciseErrorMessage(err), tone: "error" });
    },
  });

  const submissions = useMemo(() => subQ.data?.submissions ?? [], [subQ.data?.submissions]);
  const homeworkList = useMemo(() => hwQ.data?.homework ?? [], [hwQ.data?.homework]);
  const courses = useMemo(() => coursesQ.data?.courses ?? [], [coursesQ.data?.courses]);
  const materials = useMemo(() => matsQ.data?.materials ?? [], [matsQ.data?.materials]);

  const filteredSubs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((s) => {
      const isGraded = Boolean(s.grade) || s.status.toUpperCase() === "GRADED";
      if (subFilter === "PENDING" && isGraded) return false;
      if (subFilter === "GRADED" && !isGraded) return false;
      if (!q) return true;
      const studentName = `${s.student?.firstName ?? ""} ${s.student?.lastName ?? ""}`.toLowerCase();
      return (
        studentName.includes(q) ||
        (s.assignment?.title ?? "").toLowerCase().includes(q) ||
        (s.student?.admissionNumber ?? "").toLowerCase().includes(q)
      );
    });
  }, [submissions, subFilter, search]);

  if (!canViewLms) {
    return (
      <AppScreen header={<AppHeader title={t("LMS & Resources")} showBack />}>
        <PermissionDeniedState message={t("You don't have access.")} />
      </AppScreen>
    );
  }

  const openSubmission = (row: SubmissionRow) => {
    setSelectedSub(row);
    setMarksInput(
      typeof row.grade?.obtainedMarks === "number" ? String(row.grade.obtainedMarks) : "",
    );
    setFeedbackInput(row.feedbacks?.[0]?.feedbackText ?? "");
    setGradeError(null);
  };

  const handleGrade = (action: "GRADED" | "RETURN_FOR_CORRECTION") => {
    if (!selectedSub) return;
    if (action === "GRADED") {
      const max = selectedSub.assignment?.maxMarks ?? 100;
      const parsed = Number.parseFloat(marksInput);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > max) {
        setGradeError(`Enter marks between 0 and ${max}.`);
        return;
      }
      gradeMut.mutate({
        id: selectedSub.id,
        action,
        obtainedMarks: parsed,
        feedbackText: feedbackInput.trim() || undefined,
      });
    } else {
      gradeMut.mutate({
        id: selectedSub.id,
        action,
        feedbackText: feedbackInput.trim() || "Please revise and resubmit.",
      });
    }
  };

  const openMaterial = (m: MaterialRow) => {
    if (m.fileAssetId || !m.externalUrl) {
      router.push({
        pathname: "/(shared)/document-viewer",
        params: {
          title: m.title,
          path: `/api/v1/school/lms/materials/${encodeURIComponent(m.id)}/stream`,
          mimeType: "application/pdf",
          sensitive: "0",
        },
      } as never);
      return;
    }
    if (m.externalUrl && /^https?:\/\//i.test(m.externalUrl)) {
      void Linking.openURL(m.externalUrl);
    }
  };

  return (
    <AppScreen
      refreshing={subQ.isRefetching || hwQ.isRefetching || coursesQ.isRefetching || matsQ.isRefetching}
      onRefresh={() => {
        if (tab === "SUBMISSIONS") void subQ.refetch();
        else if (tab === "HOMEWORK") void hwQ.refetch();
        else if (tab === "COURSES") void coursesQ.refetch();
        else void matsQ.refetch();
      }}
      header={<AppHeader title={t("LMS & Resources")} showBack />}
    >
      <LeadershipContextBar />

      {notice ? (
        <Toast message={notice.text} tone={notice.tone} onDismiss={() => setNotice(null)} />
      ) : null}

      <SegmentedControl
        options={[
          { value: "SUBMISSIONS", label: t("Submissions") },
          { value: "HOMEWORK", label: t("Homework") },
          { value: "COURSES", label: t("Courses") },
          { value: "MATERIALS", label: t("Study Materials") },
        ]}
        value={tab}
        onChange={setTab}
      />

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search by title, student or subject"
      />

      {tab === "SUBMISSIONS" ? (
        <View style={{ gap: spacing.sm }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: "row", gap: spacing.xs }}>
              {(
                [
                  { key: "ALL", label: t("All") },
                  { key: "PENDING", label: t("Pending") },
                  { key: "GRADED", label: "Graded" },
                ] as const
              ).map((chip) => (
                <FilterChip
                  key={chip.key}
                  label={chip.label}
                  selected={subFilter === chip.key}
                  onPress={() => setSubFilter(chip.key)}
                />
              ))}
            </View>
          </ScrollView>

          {subQ.isLoading && !subQ.data ? (
            <ListSkeleton rows={4} />
          ) : subQ.isError ? (
            <ApiQueryErrorState error={subQ.error} onRetry={() => void subQ.refetch()} />
          ) : filteredSubs.length === 0 ? (
            <EmptyState title="No submissions found" />
          ) : (
            <SurfaceGroup>
              {filteredSubs.map((s, idx, arr) => {
                const name =
                  `${s.student?.firstName ?? ""} ${s.student?.lastName ?? ""}`.trim() ||
                  s.student?.admissionNumber ||
                  "Student";
                const score =
                  typeof s.grade?.obtainedMarks === "number"
                    ? `${s.grade.obtainedMarks}/${s.assignment?.maxMarks ?? s.grade.maxMarksSnapshot ?? 100}`
                    : s.status;
                return (
                  <ListRow
                    key={s.id}
                    title={s.assignment?.title ?? "Submission"}
                    subtitle={`${name}${s.isLate ? " • Late" : ""}`}
                    leading={<FileText size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                    trailing={
                      <StatusIndicator
                        label={score}
                        tone={s.grade ? "success" : "warning"}
                        showIcon={false}
                      />
                    }
                    showChevron={canGrade}
                    showDivider={idx < arr.length - 1}
                    onPress={canGrade ? () => openSubmission(s) : undefined}
                  />
                );
              })}
            </SurfaceGroup>
          )}
        </View>
      ) : null}

      {tab === "HOMEWORK" ? (
        hwQ.isLoading && !hwQ.data ? (
          <ListSkeleton rows={4} />
        ) : hwQ.isError ? (
          <ApiQueryErrorState error={hwQ.error} onRetry={() => void hwQ.refetch()} />
        ) : (
          <SurfaceGroup>
            {homeworkList
              .filter(
                (h) =>
                  !search.trim() ||
                  h.title.toLowerCase().includes(search.trim().toLowerCase()) ||
                  (h.subject?.name ?? "").toLowerCase().includes(search.trim().toLowerCase()),
              )
              .map((h, idx, arr) => (
                <ListRow
                  key={h.id}
                  title={h.title}
                  subtitle={`${h.academicClass?.name ?? "Class"} • ${h.subject?.name ?? "Subject"}${h.dueAt ? ` • Due ${h.dueAt.slice(0, 10)}` : ""}`}
                  leading={<BookOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  trailing={
                    h.status ? (
                      <StatusIndicator
                        label={h.status}
                        tone={h.status === "PUBLISHED" ? "success" : "neutral"}
                        showIcon={false}
                      />
                    ) : null
                  }
                  showDivider={idx < arr.length - 1}
                />
              ))}
          </SurfaceGroup>
        )
      ) : null}

      {tab === "COURSES" ? (
        coursesQ.isLoading && !coursesQ.data ? (
          <ListSkeleton rows={4} />
        ) : coursesQ.isError ? (
          <ApiQueryErrorState error={coursesQ.error} onRetry={() => void coursesQ.refetch()} />
        ) : courses.length === 0 ? (
          <EmptyState title="No LMS courses found" />
        ) : (
          <SurfaceGroup>
            {courses
              .filter(
                (c) =>
                  !search.trim() ||
                  c.title.toLowerCase().includes(search.trim().toLowerCase()),
              )
              .map((c, idx, arr) => {
                const isPub = c.status === "PUBLISHED";
                return (
                  <ListRow
                    key={c.id}
                    title={c.title}
                    subtitle={`${c.academicClass?.name ?? "Class"} • ${c.subject?.name ?? "Subject"}`}
                    leading={
                      <CheckCircle2
                        size={18}
                        color={isPub ? colors.success : colors.accent}
                        strokeWidth={ICON_STROKE_WIDTH}
                      />
                    }
                    trailing={
                      canPublishCourse ? (
                        <AppButton
                          label={isPub ? "Unpublish" : t("Publish")}
                          variant="outline"
                          compact
                          onPress={() =>
                            setCourseConfirm({
                              course: c,
                              action: isPub ? "UNPUBLISH" : "PUBLISH",
                            })
                          }
                        />
                      ) : (
                        <StatusIndicator
                          label={c.status}
                          tone={isPub ? "success" : "neutral"}
                          showIcon={false}
                        />
                      )
                    }
                    showDivider={idx < arr.length - 1}
                  />
                );
              })}
          </SurfaceGroup>
        )
      ) : null}

      {tab === "MATERIALS" ? (
        matsQ.isLoading && !matsQ.data ? (
          <ListSkeleton rows={4} />
        ) : matsQ.isError ? (
          <ApiQueryErrorState error={matsQ.error} onRetry={() => void matsQ.refetch()} />
        ) : materials.length === 0 ? (
          <EmptyState title="No study materials uploaded" />
        ) : (
          <SurfaceGroup>
            {materials
              .filter(
                (m) =>
                  !search.trim() ||
                  m.title.toLowerCase().includes(search.trim().toLowerCase()),
              )
              .map((m, idx, arr) => (
                <ListRow
                  key={m.id}
                  title={m.title}
                  subtitle={`${m.subject?.name ?? "Subject"} • ${m.materialType ?? "Material"}`}
                  leading={<FolderOpen size={18} color={colors.accent} strokeWidth={ICON_STROKE_WIDTH} />}
                  showChevron
                  showDivider={idx < arr.length - 1}
                  onPress={() => openMaterial(m)}
                />
              ))}
          </SurfaceGroup>
        )
      ) : null}

      <BottomSheet
        visible={Boolean(selectedSub)}
        title={selectedSub?.assignment?.title ?? t("Grade")}
        onClose={() => setSelectedSub(null)}
      >
        {selectedSub ? (
          <View style={{ gap: spacing.md }}>
            <AppText variant="bodyMedium">
              {`${selectedSub.student?.firstName ?? ""} ${selectedSub.student?.lastName ?? ""}`.trim() ||
                selectedSub.student?.admissionNumber ||
                "Student"}{" "}
              • Max {selectedSub.assignment?.maxMarks ?? 100} marks
            </AppText>
            <TextInputField
              label="Obtained Marks"
              keyboardType="numeric"
              value={marksInput}
              onChangeText={(txt) => {
                setMarksInput(txt);
                if (gradeError) setGradeError(null);
              }}
              error={gradeError ?? undefined}
            />
            <TextInputField
              label="Teacher / Coordinator Feedback"
              value={feedbackInput}
              onChangeText={setFeedbackInput}
              placeholder="Optional feedback for student"
              multiline
            />
            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label={t("Return for Correction")}
                  variant="outline"
                  loading={gradeMut.isPending}
                  onPress={() => handleGrade("RETURN_FOR_CORRECTION")}
                />
              </View>
              <View style={{ flex: 1 }}>
                <AppButton
                  label={t("Grade")}
                  variant="primary"
                  loading={gradeMut.isPending}
                  onPress={() => handleGrade("GRADED")}
                />
              </View>
            </View>
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(courseConfirm)}
        title={
          courseConfirm?.action === "PUBLISH" ? "Publish Course" : "Unpublish Course"
        }
        message={`Are you sure you want to ${courseConfirm?.action.toLowerCase() ?? "update"} "${courseConfirm?.course.title ?? ""}"?`}
        confirmLabel={courseConfirm?.action === "PUBLISH" ? t("Publish") : "Unpublish"}
        busy={courseMut.isPending}
        onCancel={() => setCourseConfirm(null)}
        onConfirm={() => {
          if (!courseConfirm) return;
          courseMut.mutate({
            id: courseConfirm.course.id,
            action: courseConfirm.action,
          });
        }}
      />
    </AppScreen>
  );
}
