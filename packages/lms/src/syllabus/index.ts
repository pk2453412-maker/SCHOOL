import type { SyllabusProgressStatus } from "../types/index";

export interface ChapterProgressInput {
  chapterId: string;
  weightPoints: number;
  completedTopicsCount: number;
  totalTopicsCount: number;
  status: SyllabusProgressStatus;
}

/**
 * Calculates teacher syllabus completion percentage strictly from topic weights/counts.
 * Explicitly distinct from individual student mastery.
 */
export function calculateSyllabusCompletion(chapters: readonly ChapterProgressInput[]): {
  completionPercentage: number;
  completedChapters: number;
  totalChapters: number;
  completedTopics: number;
  totalTopics: number;
} {
  if (chapters.length === 0) {
    return {
      completionPercentage: 0,
      completedChapters: 0,
      totalChapters: 0,
      completedTopics: 0,
      totalTopics: 0,
    };
  }
  let weightedHundredths = 0;
  let totalWeight = 0;
  let completedChapters = 0;
  let completedTopics = 0;
  let totalTopics = 0;

  for (const ch of chapters) {
    const safeTotal = Math.max(1, ch.totalTopicsCount);
    const safeCompleted = Math.min(safeTotal, Math.max(0, ch.completedTopicsCount));
    const safeWeight = Math.max(1, ch.weightPoints);
    if (ch.status === "COMPLETED") {
      completedChapters += 1;
    }
    completedTopics += safeCompleted;
    totalTopics += safeTotal;
    totalWeight += safeWeight;
    weightedHundredths += Math.round((safeCompleted / safeTotal) * safeWeight * 10000);
  }

  const pct = totalWeight > 0 ? Math.round(weightedHundredths / totalWeight) / 100 : 0;
  return {
    completionPercentage: Math.min(100, Math.max(0, pct)),
    completedChapters,
    totalChapters: chapters.length,
    completedTopics,
    totalTopics,
  };
}
