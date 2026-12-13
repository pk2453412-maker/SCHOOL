export { calculateSyllabusCompletion } from "../syllabus/index";

export function normalizeTopicLearningObjectives(items: readonly string[]): string[] {
  return [...new Set(items.map((item) => item.trim()).filter(Boolean))].slice(0, 15);
}
