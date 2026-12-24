import "server-only";

export interface PartnerPayoutInstruction {
  withdrawalId: string;
  withdrawalReference: string;
  amountMinor: string;
  currency: string;
  idempotencyKey: string;
  /** Encrypted immutable snapshot from the approved withdrawal record. */
  beneficiarySnapshot: unknown;
}

export interface PartnerPayoutProviderResult {
  provider: string;
  status: "PROCESSING" | "UNKNOWN";
  providerReference: string | null;
  requiresManualConfirmation: boolean;
}

/**
 * External payout integrations must implement this contract before they can be
 * enabled. The interface accepts only the approved, immutable destination
 * snapshot attached to a withdrawal request.
 */
export interface PartnerPayoutProvider {
  readonly code: string;
  initiatePayout(instruction: PartnerPayoutInstruction): Promise<PartnerPayoutProviderResult>;
  lookupPayout(providerReference: string): Promise<PartnerPayoutProviderResult>;
}

/**
 * Manual mode records a protected processing attempt. It never calls a bank or
 * payment API; a separate authorized Admin confirms the external transfer.
 */
export const manualPartnerPayoutProvider: PartnerPayoutProvider = {
  code: "MANUAL",
  async initiatePayout() {
    return { provider: "MANUAL", status: "PROCESSING", providerReference: null, requiresManualConfirmation: true };
  },
  async lookupPayout() {
    return { provider: "MANUAL", status: "UNKNOWN", providerReference: null, requiresManualConfirmation: true };
  },
};

export function configuredPartnerPayoutProvider() {
  const configured = process.env.PARTNER_PAYOUT_PROVIDER?.trim().toLowerCase();
  if (!configured || configured === "manual" || configured === "disabled") return manualPartnerPayoutProvider;
  throw new Error(`Payout provider "${configured}" has no configured adapter.`);
}
