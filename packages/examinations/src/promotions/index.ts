import type { PromotionRecommendationStatus, StudentResultStatus } from "../types/index";

/** Classifies advisory promotion recommendation strictly from reviewed result status; never auto-enrolls students. */
export function buildPromotionRecommendationFromResult(input: {
  overallResultStatus: StudentResultStatus;
  compulsorySubjectsPassed: boolean;
  isFinalGraduatingGrade: boolean;
}): { recommendedStatus: PromotionRecommendationStatus; requiresHumanConfirmation: true } {
  if (input.overallResultStatus === "COMPARTMENT") {
    return { recommendedStatus: "SUPPLEMENTARY_REQUIRED", requiresHumanConfirmation: true };
  }
  if (input.overallResultStatus === "FAIL") {
    return { recommendedStatus: "REVIEW_REQUIRED", requiresHumanConfirmation: true };
  }
  if (input.overallResultStatus === "PASS" && input.compulsorySubjectsPassed) {
    return {
      recommendedStatus: input.isFinalGraduatingGrade ? "GRADUATION_APPROVED" : "RECOMMENDED_FOR_PROMOTION",
      requiresHumanConfirmation: true,
    };
  }
  return { recommendedStatus: "REVIEW_REQUIRED", requiresHumanConfirmation: true };
}
