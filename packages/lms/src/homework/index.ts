export interface HomeworkSummaryDescriptor {
  assignmentId: string;
  title: string;
  subjectId: string;
  assignedAtIso: string;
  dueAtIso: string;
  submissionMode: string;
  requiresDigitalSubmission: boolean;
}

export function requiresDigitalSubmission(submissionMode: string): boolean {
  return submissionMode !== "NONE" && submissionMode !== "OFFLINE_APPROVED";
}
