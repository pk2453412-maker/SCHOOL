/** Leave and attendance decisions come from their own permission-scoped inboxes. */
export function isPrincipalApprovalTask(task: { id: string; category: string }): boolean {
  switch (task.category) {
    case "CMS_APPROVAL":
    case "WEBSITE_PUBLICATION":
    case "AUTOMATION_APPROVAL":
      return true;
    case "ADMISSION_REVIEW":
      // The task feed also uses ADMISSION_REVIEW for post-admission class placement.
      return task.id.startsWith("admission:");
    default:
      return false;
  }
}

export function isPendingLeave(status: string): boolean {
  return status === "SUBMITTED" || status === "PENDING_APPROVAL" || status === "PENDING";
}
