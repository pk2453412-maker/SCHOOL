import type { CommAnnouncementPriority } from "../types/index.js";

export interface AnnouncementPolicyInput {
  isEmergency: boolean;
  priority: CommAnnouncementPriority;
  canPublishAnnouncement: boolean;
  canSendEmergency: boolean;
}

export function assertCanPublishAnnouncement(input: AnnouncementPolicyInput): void {
  if (input.isEmergency || input.priority === "EMERGENCY") {
    if (!input.canSendEmergency) {
      throw new Error(
        "Emergency announcements require explicit school.communication.send_emergency permission.",
      );
    }
    return;
  }
  if (!input.canPublishAnnouncement) {
    throw new Error(
      "Publishing school announcements requires school.announcements.publish permission.",
    );
  }
}
