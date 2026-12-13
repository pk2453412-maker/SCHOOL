import { sha256Hex } from "../crypto/index.js";
import type { CommCampaignStatus, CommChannelType, CommPurpose } from "../types/index.js";

const VALID_CAMPAIGN_TRANSITIONS: Record<CommCampaignStatus, readonly CommCampaignStatus[]> = {
  DRAFT: ["PENDING_APPROVAL", "APPROVED", "SCHEDULED", "CANCELLED"],
  PENDING_APPROVAL: ["APPROVED", "DRAFT", "CANCELLED"],
  APPROVED: ["SCHEDULED", "DISPATCHING", "CANCELLED"],
  SCHEDULED: ["DISPATCHING", "PAUSED", "CANCELLED"],
  DISPATCHING: ["COMPLETED", "PARTIALLY_FAILED", "FAILED", "PAUSED", "CANCELLED"],
  PAUSED: ["DISPATCHING", "SCHEDULED", "CANCELLED"],
  COMPLETED: [],
  PARTIALLY_FAILED: ["DISPATCHING", "CANCELLED"],
  FAILED: ["DRAFT", "CANCELLED"],
  CANCELLED: [],
};

export function assertValidCampaignTransition(
  from: CommCampaignStatus,
  to: CommCampaignStatus,
): void {
  if (!VALID_CAMPAIGN_TRANSITIONS[from].includes(to)) {
    throw new Error(`Invalid campaign status transition from ${from} to ${to}.`);
  }
}

export function requiresCampaignApproval(input: {
  recipientCount: number;
  purpose: CommPurpose;
  scope: string;
  approvalThreshold?: number;
}): boolean {
  if (input.purpose === "EMERGENCY") {
    // Emergency uses dedicated send_emergency permission + audit, without blocking on standard batch queue.
    return false;
  }
  const threshold = input.approvalThreshold ?? 100;
  if (input.scope === "WHOLE_SCHOOL") return true;
  if (input.recipientCount >= threshold) return true;
  if (input.purpose === "PROMOTIONAL") return true;
  return false;
}

export function buildCampaignSnapshotHash(input: {
  schoolId: string;
  campaignId: string;
  channel: CommChannelType;
  purpose: CommPurpose;
  templateVersionId?: string | null;
  subject?: string | null;
  bodyText: string;
  targetFilterJson: unknown;
  eligibleCount: number;
}): string {
  return sha256Hex(
    JSON.stringify({
      schoolId: input.schoolId,
      campaignId: input.campaignId,
      channel: input.channel,
      purpose: input.purpose,
      templateVersionId: input.templateVersionId ?? null,
      subject: input.subject ?? null,
      bodyText: input.bodyText,
      targetFilterJson: input.targetFilterJson,
      eligibleCount: input.eligibleCount,
    }),
  );
}
