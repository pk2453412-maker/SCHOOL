import { sanitizeLmsRichText } from "../lessons/index";

export function sanitizeDiscussionContent(text: string): string {
  return sanitizeLmsRichText(text).slice(0, 5000);
}

export function canPostInDiscussionThread(input: {
  isLocked: boolean;
  isParticipantEnrolledOrAssigned: boolean;
  isModerator: boolean;
}): { allowed: boolean; reason?: string } {
  if (!input.isParticipantEnrolledOrAssigned && !input.isModerator) {
    return { allowed: false, reason: "Only classroom participants can access this discussion." };
  }
  if (input.isLocked && !input.isModerator) {
    return { allowed: false, reason: "This discussion thread has been locked by a moderator." };
  }
  return { allowed: true };
}
