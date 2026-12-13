import { calculateDiscount, type DiscountConfiguration } from "./discounts";
import {
  assertCurrencyCode,
  assertMinorUnits,
  type BillingAmount,
} from "./money";
import { calculateTax, type TaxRate } from "./taxes";

export interface InvoiceDraftLine {
  description: string;
  quantity: number;
  unitPrice: BillingAmount;
}

export function calculateInvoiceDraftTotals(input: {
  currency: string;
  lines: readonly InvoiceDraftLine[];
  discount?: DiscountConfiguration;
  taxMode: "EXCLUSIVE" | "INCLUSIVE";
  taxRates: readonly TaxRate[];
}) {
  const currency = assertCurrencyCode(input.currency);
  if (input.lines.length === 0 || input.lines.length > 100) {
    throw new RangeError("An invoice draft must have between one and one hundred lines");
  }

  const lines = input.lines.map((line) => {
    const description = line.description.trim();
    if (!description || description.length > 200) {
      throw new TypeError("Invoice line descriptions must contain 1 to 200 characters");
    }
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) {
      throw new RangeError("Invoice line quantity must be a positive safe integer");
    }
    if (assertCurrencyCode(line.unitPrice.currency) !== currency) {
      throw new TypeError("Invoice line currencies must match");
    }
    const unitPriceMinor = assertMinorUnits(line.unitPrice.amountMinor);
    const lineTotalMinor = assertMinorUnits(unitPriceMinor * BigInt(line.quantity));
    return { description, quantity: line.quantity, unitPriceMinor, lineTotalMinor };
  });

  const subtotalMinor = lines.reduce(
    (subtotal, line) => assertMinorUnits(subtotal + line.lineTotalMinor),
    0n,
  );
  const discount = input.discount
    ? calculateDiscount({ currency, amountMinor: subtotalMinor }, input.discount)
    : { currency, amountMinor: 0n };
  const tax = calculateTax({
    currency,
    subtotalMinor,
    discountMinor: discount.amountMinor,
    mode: input.taxMode,
    rates: input.taxRates,
  });

  return {
    currency,
    lines,
    subtotalMinor,
    discountMinor: discount.amountMinor,
    taxableMinor: tax.taxableMinor,
    taxMinor: tax.taxMinor,
    totalMinor: tax.totalMinor,
    taxLines: tax.lines,
  };
}
