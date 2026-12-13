import { sha256Hex } from "../crypto/index.js";
import { normalizeEmailAddress, normalizePhoneE164 } from "../schemas/index.js";
import type { CommChannelType, CommPurpose } from "../types/index.js";

export interface RecipientCandidateInput {
  schoolId: string;
  channel: CommChannelType;
  purpose: CommPurpose;
  businessEventKey: string;
  contactEndpointId?: string;
  recipientUserId?: string;
  studentId?: string;
  employeeId?: string;
  rawAddress: string;
  displayName: string;
  preferredLanguage?: string;
  requiresStudentContextSplit: boolean;
}

export interface DeduplicatedRecipient extends RecipientCandidateInput {
  normalizedAddress: string;
  dedupeHash: string;
}

export function normalizeAddressForChannel(channel: CommChannelType, rawAddress: string): string {
  switch (channel) {
    case "WHATSAPP":
    case "SMS":
      return normalizePhoneE164(rawAddress);
    case "EMAIL":
      return normalizeEmailAddress(rawAddress);
    case "WEB_PUSH":
    case "MOBILE_PUSH":
    case "IN_APP":
      return rawAddress.trim();
  }
}

export function buildRecipientDedupeHash(input: {
  schoolId: string;
  channel: CommChannelType;
  purpose: CommPurpose;
  businessEventKey: string;
  normalizedAddress: string;
  studentId?: string;
  requiresStudentContextSplit: boolean;
}): string {
  // Never merge private student-specific notices (fees, results, attendance) across siblings.
  const studentDiscriminator = input.requiresStudentContextSplit ? input.studentId ?? "NO_STUDENT" : "SHARED";
  return sha256Hex(
    [
      input.schoolId.toLowerCase(),
      input.channel,
      input.purpose,
      input.businessEventKey,
      input.normalizedAddress.toLowerCase(),
      studentDiscriminator,
    ].join("|"),
  );
}

export function deduplicateResolvedRecipients(
  candidates: RecipientCandidateInput[],
): {
  uniqueRecipients: DeduplicatedRecipient[];
  skippedDuplicates: number;
  invalidAddresses: Array<{ displayName: string; reason: string }>;
} {
  const seen = new Set<string>();
  const uniqueRecipients: DeduplicatedRecipient[] = [];
  const invalidAddresses: Array<{ displayName: string; reason: string }> = [];
  let skippedDuplicates = 0;

  for (const candidate of candidates) {
    let normalizedAddress: string;
    try {
      normalizedAddress = normalizeAddressForChannel(candidate.channel, candidate.rawAddress);
    } catch (error) {
      invalidAddresses.push({
        displayName: candidate.displayName,
        reason: error instanceof Error ? error.message : "Invalid destination address",
      });
      continue;
    }

    const dedupeHash = buildRecipientDedupeHash({
      schoolId: candidate.schoolId,
      channel: candidate.channel,
      purpose: candidate.purpose,
      businessEventKey: candidate.businessEventKey,
      normalizedAddress,
      studentId: candidate.studentId,
      requiresStudentContextSplit: candidate.requiresStudentContextSplit,
    });

    if (seen.has(dedupeHash)) {
      skippedDuplicates += 1;
      continue;
    }

    seen.add(dedupeHash);
    uniqueRecipients.push({
      ...candidate,
      normalizedAddress,
      dedupeHash,
    });
  }

  return { uniqueRecipients, skippedDuplicates, invalidAddresses };
}
