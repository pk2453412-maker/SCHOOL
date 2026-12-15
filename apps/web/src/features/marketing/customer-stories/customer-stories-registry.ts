export interface ApprovedCustomerStory {
  slug: string;
  schoolName: string;
  cityAndStage: string;
  summary: string;
  challenge: string;
  implementation: string;
  verifiedFeedbackQuote: string;
  approvedOutcomes: readonly string[];
  approvalRecord: {
    signedAuthorization: true;
    privacyNonPiiVerified: true;
    mediaUsageSignedOff: true;
    outcomesVerified: true;
    publicationStatus: "PUBLISHED";
  };
}

/**
 * Strictly empty until real participating customer institutions sign publication approvals.
 * Fictional schools (e.g., Northbridge, Arclivo Demo Academy, Sunrise Horizon) must NEVER
 * appear disguised as real customer stories.
 */
export const APPROVED_CUSTOMER_STORIES: readonly ApprovedCustomerStory[] = [];

export function getPublishedCustomerStoryBySlug(
  slug: string,
): ApprovedCustomerStory | null {
  return (
    APPROVED_CUSTOMER_STORIES.find(
      (story) =>
        story.slug === slug &&
        story.approvalRecord.publicationStatus === "PUBLISHED" &&
        story.approvalRecord.signedAuthorization &&
        story.approvalRecord.privacyNonPiiVerified &&
        story.approvalRecord.mediaUsageSignedOff &&
        story.approvalRecord.outcomesVerified,
    ) ?? null
  );
}
