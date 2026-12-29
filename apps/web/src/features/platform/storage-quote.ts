import type { BillingCycle } from "@arclivo/billing/billing-periods";
import { calculateInvoiceDraftTotals } from "@arclivo/billing/invoice-calculation";

export type StorageOffer = {
  code: string;
  name: string;
  cycle: BillingCycle;
  currency: string;
  price: string;
  gib: number;
  tax: { code: string; basisPoints: number; mode: "EXCLUSIVE" | "INCLUSIVE" } | null;
};

export function storageQuote(pack: StorageOffer, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) return null;
  try {
    const totals = calculateInvoiceDraftTotals({
      currency: pack.currency,
      lines: [
        {
          description: [pack.name, pack.gib + " GiB", pack.cycle, pack.code].join(" · "),
          quantity,
          unitPrice: { currency: pack.currency, amountMinor: BigInt(pack.price) },
        },
      ],
      taxMode: pack.tax?.mode ?? "EXCLUSIVE",
      taxRates: pack.tax ? [{ key: pack.tax.code, basisPoints: pack.tax.basisPoints }] : [],
    });
    return totals.totalMinor > BigInt(Number.MAX_SAFE_INTEGER) ? null : totals;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
