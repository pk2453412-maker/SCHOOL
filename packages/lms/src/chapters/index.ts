export { calculateSyllabusCompletion } from "../syllabus/index";

export function validateChapterOrderList(orders: readonly number[]): boolean {
  const unique = new Set(orders);
  return unique.size === orders.length && orders.every((n) => Number.isInteger(n) && n >= 1);
}
