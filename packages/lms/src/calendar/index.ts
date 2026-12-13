export interface LearningCalendarItem {
  id: string;
  entryType: "HOMEWORK_DUE" | "ASSIGNMENT_DUE" | "QUIZ_WINDOW" | "LESSON_PLAN" | "LIVE_SESSION";
  title: string;
  subjectName: string;
  startsAtIso: string;
  endsAtIso?: string | null;
  targetPath: string;
}

export function sortLearningCalendarItems(items: readonly LearningCalendarItem[]): LearningCalendarItem[] {
  return [...items].sort((a, b) => a.startsAtIso.localeCompare(b.startsAtIso));
}
