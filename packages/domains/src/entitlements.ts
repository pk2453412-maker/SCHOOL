export type DomainLimit =
  | { kind: "LIMITED"; value: bigint }
  | { kind: "UNLIMITED" };

export function checkDomainCapacity(input: {
  limit: DomainLimit;
  activeCount: bigint;
  pendingCount: bigint;
  requested: bigint;
}): { allowed: true; remaining: bigint | null } | { allowed: false; available: bigint | null; reason: "LIMIT_REACHED" } {
  if (input.requested < 0n) throw new RangeError("Requested domain capacity cannot be negative");
  if (input.activeCount < 0n || input.pendingCount < 0n) throw new RangeError("Domain counts cannot be negative");
  if (input.limit.kind === "UNLIMITED") return { allowed: true, remaining: null };
  if (input.limit.value < 0n) throw new RangeError("Domain limit cannot be negative");
  const occupied = input.activeCount + input.pendingCount;
  const remaining = occupied >= input.limit.value ? 0n : input.limit.value - occupied;
  if (input.requested > remaining) return { allowed: false, available: remaining, reason: "LIMIT_REACHED" };
  return { allowed: true, remaining: remaining - input.requested };
}
