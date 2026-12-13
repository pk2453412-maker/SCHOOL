export type UsageObservation =
  | { status: "KNOWN"; used: bigint; reserved: bigint }
  | { status: "UNKNOWN" };

export type UsageLimit =
  | { kind: "LIMITED"; value: bigint }
  | { kind: "UNLIMITED" };

export type UsageCapacityResult =
  | { allowed: true; remainingAfterRequest: bigint | null; reason: "WITHIN_LIMIT" | "UNLIMITED" }
  | { allowed: false; available: bigint | null; reason: "USAGE_UNKNOWN" | "LIMIT_REACHED" };

export function checkUsageCapacity(input: {
  observation: UsageObservation;
  limit: UsageLimit;
  requested: bigint;
}): UsageCapacityResult {
  if (input.requested < 0n) throw new RangeError("Requested usage cannot be negative");
  if (input.limit.kind === "UNLIMITED") {
    return { allowed: true, remainingAfterRequest: null, reason: "UNLIMITED" };
  }
  if (input.limit.value < 0n) throw new RangeError("Usage limit cannot be negative");
  if (input.observation.status === "UNKNOWN") {
    return { allowed: false, available: null, reason: "USAGE_UNKNOWN" };
  }
  if (input.observation.used < 0n || input.observation.reserved < 0n) {
    throw new RangeError("Observed and reserved usage cannot be negative");
  }

  const occupied = input.observation.used + input.observation.reserved;
  const remaining = occupied >= input.limit.value ? 0n : input.limit.value - occupied;
  if (input.requested > remaining) {
    return { allowed: false, available: remaining, reason: "LIMIT_REACHED" };
  }
  return {
    allowed: true,
    remainingAfterRequest: remaining - input.requested,
    reason: "WITHIN_LIMIT",
  };
}
