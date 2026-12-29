import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { MOBILE_ENDPOINTS } from "@arclivo/api-client";
import { useLocalSearchParams } from "expo-router";
import { BookOpen, CheckCircle2, Edit3 } from "lucide-react-native";
import { mobileApi } from "@/api/session-client";
import {
  AppScreen,
  AppText,
  EmptyState,
  ErrorState,
  FilterChip,
  ICON_STROKE_WIDTH,
  ListSkeleton,
  PrimaryButton,
  ProgressIndicator,
  ScreenHeader,
  SecondaryButton,
  SectionHeader,
  StatusIndicator,
  SurfaceGroup,
  TextInputField,
  useAppTheme,
} from "@/design-system";
import {
  useInvalidateTeacherLms,
  useTeacherSyllabuses,
} from "@/features/teacher/teacher-queries";
import { useAppLocale } from "@/localization/i18n";

const CHAPTER_STATUSES = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
  "REVIEW_REQUIRED",
] as const;

type ChapterStatus = (typeof CHAPTER_STATUSES)[number];

function chapterTone(status: string): "success" | "warning" | "error" | "neutral" | "accent" {
  switch (status) {
    case "COMPLETED":
      return "success";
    case "IN_PROGRESS":
      return "accent";
    case "REVIEW_REQUIRED":
      return "warning";
    default:
      return "neutral";
  }
}

export default function TeacherSyllabusScreen() {
  const { colors, spacing } = useAppTheme();
  const { t } = useAppLocale();
  const params = useLocalSearchParams<{ classId?: string; subjectId?: string }>();

  const syllabusesQ = useTeacherSyllabuses();
  const invalidateLms = useInvalidateTeacherLms();
  const syllabuses = syllabusesQ.data ?? [];

  const [selectedId, setSelectedId] = useState("");
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [completedInput, setCompletedInput] = useState("0");
  const [statusInput, setStatusInput] = useState<ChapterStatus>("IN_PROGRESS");
  const [notesInput, setNotesInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (syllabuses.length === 0 || syllabuses.some((s) => s.id === selectedId)) return;
    const matched =
      params.classId || params.subjectId
        ? syllabuses.find(
            (s) =>
              (!params.classId || s.academicClassId === params.classId) &&
              (!params.subjectId || s.subjectId === params.subjectId),
          )
        : null;
    setSelectedId(matched?.id ?? syllabuses[0]!.id);
  }, [syllabuses, selectedId, params.classId, params.subjectId]);

  const active = useMemo(
    () => syllabuses.find((s) => s.id === selectedId) ?? syllabuses[0] ?? null,
    [syllabuses, selectedId],
  );
  const chapters = active?.versions[0]?.chapters ?? [];

  async function saveChapter(chapterId: string, maxTopics: number) {
    if (saving) return;
    setErrorMsg(null);
    setNotice(null);
    const completed = Number(completedInput);
    if (!Number.isInteger(completed) || completed < 0 || completed > maxTopics) {
      setErrorMsg(`Completed topics must be between 0 and ${maxTopics}.`);
      return;
    }

    setSaving(true);
    try {
      await mobileApi.post(MOBILE_ENDPOINTS.lmsSyllabusProgress, {
        syllabusChapterId: chapterId,
        status: statusInput,
        completedTopicsCount: completed,
        totalTopicsCount: maxTopics,
        notes: notesInput.trim() || undefined,
      });
      setEditingChapterId(null);
      setNotice("Syllabus progress updated and synced.");
      invalidateLms();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update chapter progress.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppScreen
      refreshing={syllabusesQ.isRefetching}
      onRefresh={() => void syllabusesQ.refetch()}
      header={
        <ScreenHeader
          title={t("Syllabus Progress")}
          subtitle={`${syllabuses.length} subjects`}
          showBack
        />
      }
    >
      <View style={{ gap: spacing.md }}>
        {notice ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.success }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <CheckCircle2 size={15} color={colors.success} strokeWidth={ICON_STROKE_WIDTH} />
              <AppText variant="bodyMedium" color={colors.success}>
                {notice}
              </AppText>
            </View>
          </SurfaceGroup>
        ) : null}

        {errorMsg ? (
          <SurfaceGroup style={{ padding: spacing.md, borderColor: colors.error }}>
            <AppText variant="bodyMedium" color={colors.error}>
              {errorMsg}
            </AppText>
          </SurfaceGroup>
        ) : null}

        {syllabusesQ.isLoading ? (
          <ListSkeleton rows={4} />
        ) : syllabusesQ.isError ? (
          <ErrorState
            message={syllabusesQ.error?.message}
            onRetry={() => void syllabusesQ.refetch()}
          />
        ) : syllabuses.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={18} color={colors.textSecondary} strokeWidth={ICON_STROKE_WIDTH} />}
            title="No published syllabus found"
            description="Published curriculum syllabuses for your subjects appear here."
          />
        ) : (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
              {syllabuses.map((s) => (
                <FilterChip
                  key={s.id}
                  label={`${s.academicClass?.name ?? ""} · ${s.subject?.name ?? s.title}`}
                  selected={active?.id === s.id}
                  onPress={() => {
                    setSelectedId(s.id);
                    setEditingChapterId(null);
                  }}
                />
              ))}
            </View>

            {active ? (
              <SurfaceGroup style={{ padding: spacing.md, gap: spacing.sm }}>
                <SectionHeader title={`${active.subject?.name ?? ""} · ${active.title}`} />
                <ProgressIndicator
                  label={`${active.completionSummary.completedChapters}/${active.completionSummary.totalChapters} chapters · ${active.completionSummary.completedTopics}/${active.completionSummary.totalTopics} topics`}
                  value={Math.round(active.completionSummary.completionPercentage)}
                />
              </SurfaceGroup>
            ) : null}

            <View style={{ gap: spacing.md }}>
              {chapters.map((ch) => {
                const pr = ch.progressRecords[0];
                const maxTopics = Math.max(1, ch.topics.length);
                const completed = pr?.completedTopics ?? 0;
                const status = (pr?.status ?? "NOT_STARTED") as ChapterStatus;
                const editing = editingChapterId === ch.id;

                return (
                  <SurfaceGroup key={ch.id} style={{ padding: spacing.md, gap: spacing.sm }}>
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        alignItems: "flex-start",
                        gap: spacing.sm,
                      }}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <AppText variant="rowTitle">
                          {String(ch.chapterNumber).padStart(2, "0")} · {ch.title}
                        </AppText>
                        <AppText variant="micro" tone="secondary">
                          {completed} / {maxTopics} topics covered
                          {pr?.teachingNotes ? ` · ${pr.teachingNotes}` : ""}
                        </AppText>
                      </View>
                      <StatusIndicator
                        label={status.replace(/_/g, " ")}
                        tone={chapterTone(status)}
                      />
                    </View>

                    {!editing ? (
                      <SecondaryButton
                        label="Update Progress"
                        compact
                        icon={<Edit3 size={13} color={colors.textPrimary} strokeWidth={ICON_STROKE_WIDTH} />}
                        onPress={() => {
                          setEditingChapterId(ch.id);
                          setCompletedInput(String(completed));
                          setStatusInput(status);
                          setNotesInput(pr?.teachingNotes ?? "");
                          setErrorMsg(null);
                        }}
                      />
                    ) : (
                      <View style={{ gap: spacing.sm, paddingTop: 4 }}>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
                          {CHAPTER_STATUSES.map((st) => (
                            <FilterChip
                              key={st}
                              label={st.replace(/_/g, " ")}
                              selected={statusInput === st}
                              onPress={() => setStatusInput(st)}
                            />
                          ))}
                        </View>
                        <TextInputField
                          label={`Topics Covered (0 - ${maxTopics})`}
                          value={completedInput}
                          onChangeText={setCompletedInput}
                          keyboardType="numeric"
                        />
                        <TextInputField
                          label="Teaching Notes"
                          value={notesInput}
                          onChangeText={setNotesInput}
                          placeholder="Optional remarks or revision note"
                        />
                        <View style={{ flexDirection: "row", gap: spacing.sm }}>
                          <PrimaryButton
                            label={t("Save")}
                            compact
                            loading={saving}
                            onPress={() => void saveChapter(ch.id, maxTopics)}
                          />
                          <SecondaryButton
                            label={t("Cancel")}
                            compact
                            onPress={() => setEditingChapterId(null)}
                          />
                        </View>
                      </View>
                    )}
                  </SurfaceGroup>
                );
              })}
            </View>
          </>
        )}
      </View>
    </AppScreen>
  );
}
