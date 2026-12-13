export interface StudentCourseProgressSummary {
  lessonsOpenedCount: number;
  lessonsExplicitlyCompletedCount: number;
  totalPublishedLessonsCount: number;
  materialsAccessedCount: number;
  assignmentsSubmittedCount: number;
  quizzesCompletedCount: number;
  explicitCompletionPercent: number;
}

/**
 * Computes actual student progress strictly from explicit lesson completions divided by
 * published lessons (opening a lesson without explicit completion does NOT count as completed).
 */
export function calculateStudentLessonCompletion(input: {
  openedLessonIds: readonly string[];
  explicitlyCompletedLessonIds: readonly string[];
  totalPublishedLessonsCount: number;
}): { openedCount: number; completedCount: number; completionPercent: number } {
  const openedSet = new Set(input.openedLessonIds);
  const completedSet = new Set(input.explicitlyCompletedLessonIds);
  const total = Math.max(0, input.totalPublishedLessonsCount);
  if (total === 0) {
    return { openedCount: openedSet.size, completedCount: 0, completionPercent: 0 };
  }
  const boundedCompleted = Math.min(total, completedSet.size);
  return {
    openedCount: openedSet.size,
    completedCount: boundedCompleted,
    completionPercent: Math.round((boundedCompleted / total) * 10000) / 100,
  };
}
