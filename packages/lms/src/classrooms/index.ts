export interface DigitalClassroomScopeCheck {
  schoolId: string;
  teacherAssignedSubjectIds: string[];
  teacherAssignedClassSectionIds: string[];
  teacherAssignedTeachingGroupIds: string[];
  studentEnrolledSectionIds: string[];
  studentEnrolledTeachingGroupIds: string[];
  studentEnrolledSubjectIds: string[];
  guardianLinkedStudentIds: string[];
}

export function isTeacherAuthorizedForClassroom(input: {
  subjectId: string;
  classSectionId?: string | null;
  teachingGroupId?: string | null;
  assignedSubjectIds: readonly string[];
  assignedSectionIds: readonly string[];
  assignedTeachingGroupIds: readonly string[];
}): boolean {
  if (!input.assignedSubjectIds.includes(input.subjectId)) return false;
  if (input.teachingGroupId && input.assignedTeachingGroupIds.includes(input.teachingGroupId)) {
    return true;
  }
  if (input.classSectionId && input.assignedSectionIds.includes(input.classSectionId)) {
    return true;
  }
  return input.assignedSectionIds.length > 0 && !input.classSectionId && !input.teachingGroupId;
}

export function isStudentEligibleForClassroom(input: {
  subjectId: string;
  classSectionId?: string | null;
  teachingGroupId?: string | null;
  enrolledSectionId?: string | null;
  enrolledSubjectIds: readonly string[];
  enrolledTeachingGroupIds: readonly string[];
}): boolean {
  if (!input.enrolledSubjectIds.includes(input.subjectId)) return false;
  if (input.teachingGroupId) {
    return input.enrolledTeachingGroupIds.includes(input.teachingGroupId);
  }
  if (input.classSectionId && input.enrolledSectionId) {
    return input.classSectionId === input.enrolledSectionId;
  }
  return Boolean(input.enrolledSectionId);
}
