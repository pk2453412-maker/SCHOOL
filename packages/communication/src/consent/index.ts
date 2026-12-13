import type {
  CommChannelType,
  CommConsentStatus,
  CommPurpose,
} from "../types/index.js";

export interface EligibilityCheckInput {
  channel: CommChannelType;
  purpose: CommPurpose;
  consentStatus: CommConsentStatus;
  isSuppressed: boolean;
  suppressionReason?: string | null;
  preferenceOptIn?: boolean;
  isCustodyRestricted?: boolean;
  isVerifiedGuardianForStudent?: boolean;
  requiresStudentPrivacy?: boolean;
}

export interface EligibilityDecision {
  eligible: boolean;
  reason: string;
}

export function evaluateRecipientEligibility(input: EligibilityCheckInput): EligibilityDecision {
  if (input.isCustodyRestricted) {
    return {
      eligible: false,
      reason: "Contact is restricted under student custody/contact policy.",
    };
  }

  if (input.requiresStudentPrivacy && input.isVerifiedGuardianForStudent === false) {
    return {
      eligible: false,
      reason: "Recipient is not an authorized verified guardian for this student.",
    };
  }

  if (input.isSuppressed) {
    return {
      eligible: false,
      reason: input.suppressionReason
        ? `Suppressed: ${input.suppressionReason}`
        : "Recipient is on the school communication suppression list.",
    };
  }

  if (input.consentStatus === "BLOCKED" || input.consentStatus === "WITHDRAWN") {
    return {
      eligible: false,
      reason: `Consent status is ${input.consentStatus}.`,
    };
  }

  if (input.purpose === "PROMOTIONAL") {
    if (input.consentStatus !== "GRANTED") {
      return {
        eligible: false,
        reason: "Promotional communication requires explicit GRANTED consent.",
      };
    }
    return { eligible: true, reason: "Explicit promotional consent verified." };
  }

  if (input.purpose === "EMERGENCY") {
    return {
      eligible: true,
      reason: "Authorized emergency communication permitted unless explicitly blocked/suppressed.",
    };
  }

  if (input.preferenceOptIn === false) {
    return {
      eligible: false,
      reason: `User communication preference disabled notifications for ${input.purpose}.`,
    };
  }

  if (
    input.consentStatus === "GRANTED" ||
    input.consentStatus === "NOT_REQUIRED_UNDER_APPROVED_POLICY"
  ) {
    return { eligible: true, reason: `Authorized via ${input.consentStatus}.` };
  }

  // Operational school notices over Email or In-App can rely on approved operational preference
  // when channel is INTERNAL IN_APP, whereas WhatsApp/SMS with UNKNOWN consent requires policy grant.
  if (input.channel === "IN_APP") {
    return { eligible: true, reason: "In-app portal operational notice allowed." };
  }

  return {
    eligible: false,
    reason: `Consent status UNKNOWN for ${input.channel} (${input.purpose}); obtain consent or approved operational policy.`,
  };
}
