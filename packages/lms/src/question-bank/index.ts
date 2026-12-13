import type { QuestionVisibility } from "../types/index";

export function canTeacherViewBankQuestion(input: {
  visibility: QuestionVisibility;
  authorUserId: string;
  actorUserId: string;
  subjectId: string;
  actorDepartmentSubjectIds: readonly string[];
  isAcademicAdmin: boolean;
}): boolean {
  if (input.isAcademicAdmin) return true;
  if (input.visibility === "SCHOOL_WIDE") return true;
  if (input.authorUserId === input.actorUserId) return true;
  if (input.visibility === "DEPARTMENT") {
    return input.actorDepartmentSubjectIds.includes(input.subjectId);
  }
  return false;
}

export function buildNextQuestionVersionNumber(currentMaxVersion: number): number {
  return Math.max(0, Math.floor(currentMaxVersion)) + 1;
}
