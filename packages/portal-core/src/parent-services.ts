// Amounts travel as decimal strings of minor units throughout the fee API.
export function paymentMinor(value: string, outstanding: string | number) {
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match || !/^\d+$/.test(String(outstanding))) return null;
  const minor = BigInt(match[1]!) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
  return minor > 0n && minor <= BigInt(outstanding) && minor <= 999999999999n
    ? minor.toString()
    : null;
}

export function paymentInput(minor: string | number) {
  if (!/^\d+$/.test(String(minor))) return "";
  const digits = String(minor).padStart(3, "0");
  return digits.slice(0, -2) + "." + digits.slice(-2);
}

export function payableInvoice(invoice: {
  derivedStatus?: string;
  status?: string;
  outstandingMinor: string | number;
}) {
  return (
    ["ISSUED", "PARTIALLY_PAID", "OVERDUE"].includes(
      invoice.derivedStatus ?? invoice.status ?? "",
    ) &&
    /^\d+$/.test(String(invoice.outstandingMinor)) &&
    BigInt(invoice.outstandingMinor) > 0n
  );
}

export function orderState(order: { status: string; expiresAt?: string }, now = Date.now()) {
  if (order.status === "CREATED" && order.expiresAt && Date.parse(order.expiresAt) <= now)
    return "EXPIRED";
  return order.status;
}

export function paymentNotice(status: string) {
  switch (status) {
    case "CAPTURED":
      return "Payment verified and recorded.";
    case "FAILED":
      return "Payment failed. Check your balance before trying again.";
    case "EXPIRED":
      return "Checkout expired. Check payment history before starting again.";
    case "MISMATCH":
      return "The payment details do not match. Contact the school before paying again.";
    case "CREATED":
      return "Checkout is open. Payment has not been confirmed.";
    default:
      return "Payment confirmation is pending. Check payment history before paying again.";
  }
}

export function parentLeaveError(
  start: string,
  end: string,
  duration: string,
  reason: string,
  allowHalfDay: boolean,
) {
  const valid = (d: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d;
  if (!valid(start) || !valid(end)) return "Choose valid start and end dates.";
  if (start > end) return "End date cannot be earlier than start date.";
  if (Date.parse(end) - Date.parse(start) >= 370 * 86400000)
    return "Select a date range of up to 370 days.";
  if (duration !== "FULL_DAY" && (!allowHalfDay || start !== end))
    return "Half-day leave requires one date and an eligible leave type.";
  if (reason.trim().length < 2 || reason.trim().length > 500)
    return "Enter a reason of 2 to 500 characters.";
  return null;
}

export function canWithdrawLeave(status: string) {
  return status === "SUBMITTED" || status === "PENDING_APPROVAL";
}

export function attendanceHoliday<
  T extends { isWorkingOverride: boolean; startDate: string; endDate: string },
>(holidays: readonly T[], date: string) {
  const matching = holidays.filter((h) => date >= h.startDate && date <= h.endDate);
  return matching.some((h) => h.isWorkingOverride) ? null : (matching[0] ?? null);
}

export function sessionMonth(
  session: { startMonth?: string; endMonth?: string } | undefined,
  month: string,
) {
  if (session?.startMonth && month < session.startMonth) return session.startMonth;
  if (session?.endMonth && month > session.endMonth) return session.endMonth;
  return month;
}
