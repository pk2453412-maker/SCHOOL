import type { CommDeliveryStatus } from "../types/index.js";

export interface DeliveryMetricSummary {
  total: number;
  acceptedByProvider: number;
  delivered: number;
  read: number;
  failed: number;
  suppressed: number;
  deliveryRatePercent: number | null;
  readRatePercent: number | null;
}

export function computeDeliveryMetrics(
  statuses: Array<{ status: CommDeliveryStatus }>,
): DeliveryMetricSummary {
  const total = statuses.length;
  let acceptedByProvider = 0;
  let delivered = 0;
  let read = 0;
  let failed = 0;
  let suppressed = 0;

  for (const row of statuses) {
    switch (row.status) {
      case "PROVIDER_ACCEPTED":
        acceptedByProvider += 1;
        break;
      case "DELIVERED":
        acceptedByProvider += 1;
        delivered += 1;
        break;
      case "READ":
        acceptedByProvider += 1;
        delivered += 1;
        read += 1;
        break;
      case "FAILED":
      case "BOUNCED":
      case "EXPIRED":
        failed += 1;
        break;
      case "SUPPRESSED":
        suppressed += 1;
        break;
      default:
        break;
    }
  }

  const attemptable = total - suppressed;
  return {
    total,
    acceptedByProvider,
    delivered,
    read,
    failed,
    suppressed,
    deliveryRatePercent: attemptable > 0 ? Math.round((delivered / attemptable) * 1000) / 10 : null,
    readRatePercent: delivered > 0 ? Math.round((read / delivered) * 1000) / 10 : null,
  };
}

/**
 * Neutralizes spreadsheet CSV formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvFormulaCell(raw: string | number | null | undefined): string {
  const text = raw === null || raw === undefined ? "" : String(raw);
  const formulaSafe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  if (/[",\n\r]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}
