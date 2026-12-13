import { sha256Hex } from "../crypto/index.js";

export function buildProviderEventDedupeKey(input: {
  schoolId: string;
  providerAccountId: string;
  providerEventId: string;
}): string {
  return sha256Hex(
    `${input.schoolId.toLowerCase()}|${input.providerAccountId.toLowerCase()}|${input.providerEventId}`,
  );
}

export function isWebhookTimestampFresh(input: {
  occurredAtIso: string;
  maxAgeSeconds?: number;
  now?: Date;
}): boolean {
  const occurred = new Date(input.occurredAtIso);
  if (Number.isNaN(occurred.getTime())) return false;
  const maxAgeMs = (input.maxAgeSeconds ?? 7 * 24 * 3600) * 1000;
  const nowMs = (input.now ?? new Date()).getTime();
  return nowMs - occurred.getTime() <= maxAgeMs;
}
