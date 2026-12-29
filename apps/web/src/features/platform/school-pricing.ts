import { parseBillingAmount } from "./billing-format";

export type Offer = {
  id: string;
  name: string;
  currency: string;
  model: string;
  features: string[];
  cycles: { key: string; minor: string }[];
  trialDays: number;
  storageBytes?: string | null;
  customRoleLimit: number | null;
};
export type PricingPanel = {
  current: null | {
    id: string;
    updatedAt: string;
    status: string;
    name: string;
    currency: string;
    cycle: string;
    minor: string;
    custom: boolean;
    end: string;
    cancel: boolean;
    canSchedule: boolean;
    canEditPrice: boolean;
    nextOnly: boolean;
    pendingFeatures: string[];
    customRoleLimit: number | null;
  };
  offers: Offer[];
  canNegotiate: boolean;
  demo: boolean;
};
export type PricingDraft = {
  offerId: string;
  cycle: string;
  trial: boolean;
  days: string;
  price: string;
  cancel?: boolean;
};
export function emptyPricing(): PricingDraft {
  return { offerId: "", cycle: "", trial: false, days: "", price: "" };
}
export function toMinor(input: string, currency: string): string | null {
  const minor = parseBillingAmount(currency, input);
  return minor && BigInt(minor) <= 9223372036854775807n ? minor : null;
}
export function pricingPreview(panel: PricingPanel | undefined, draft: PricingDraft) {
  const current = panel?.current;
  const offer = panel?.offers.find((o) => o.id === draft.offerId);
  const cycle = offer?.cycles.find((c) => c.key === draft.cycle);
  const currency = offer?.currency ?? current?.currency;
  const amount = currency && draft.price.trim() ? toMinor(draft.price, currency) : undefined;
  const changed = !!offer || !!draft.price.trim() || draft.cancel !== undefined;
  const issue =
    amount === null
      ? "Enter a positive price using the subscription currency’s decimal places."
      : offer && !cycle
        ? "Choose a billing cycle."
        : offer &&
            draft.trial &&
            (!/^\d{1,3}$/.test(draft.days) || Number(draft.days) < 1 || Number(draft.days) > 365)
          ? "Choose a trial of 1 to 365 days."
          : "";
  const request =
    changed && !issue
      ? offer
        ? {
            kind: "start",
            planVersionId: offer.id,
            cycle: draft.cycle,
            trial: draft.trial,
            trialDays: draft.trial ? Number(draft.days) : undefined,
            priceMinor: amount ?? undefined,
            expectedMinor: cycle?.minor,
          }
        : {
            kind: "update",
            subscriptionId: current?.id,
            updatedAt: current?.updatedAt,
            priceMinor: amount ?? undefined,
            cancel: draft.cancel,
          }
      : undefined;
  return {
    issue,
    changed,
    request,
    offer,
    currency,
    cycle: cycle?.key ?? current?.cycle,
    minor: amount ?? cycle?.minor ?? current?.minor,
  };
}
