export type DelayMode =
  | "MINUTES"
  | "HOURS"
  | "DAYS"
  | "UNTIL_DATE"
  | "BUSINESS_DAYS"
  | "SCHOOL_CLOCK";

export function computeDelayResumeAt(input: {
  mode: DelayMode;
  amount?: number;
  untilIso?: string;
  timezone?: string;
  fromDate?: Date;
  maxWaitHours?: number;
}): { resumeAt: Date; waitHours: number } {
  const from = input.fromDate ?? new Date();
  const maxHours = input.maxWaitHours ?? 720; // 30 days default ceiling

  let target: Date;
  switch (input.mode) {
    case "MINUTES": {
      const mins = Math.max(1, Math.trunc(input.amount ?? 1));
      target = new Date(from.getTime() + mins * 60_000);
      break;
    }
    case "HOURS": {
      const hrs = Math.max(1, Math.trunc(input.amount ?? 1));
      target = new Date(from.getTime() + hrs * 3600_000);
      break;
    }
    case "DAYS": {
      const days = Math.max(1, Math.trunc(input.amount ?? 1));
      target = new Date(from.getTime() + days * 24 * 3600_000);
      break;
    }
    case "BUSINESS_DAYS": {
      let remaining = Math.max(1, Math.trunc(input.amount ?? 1));
      target = new Date(from.getTime());
      while (remaining > 0) {
        target = new Date(target.getTime() + 24 * 3600_000);
        const day = target.getUTCDay();
        if (day !== 0) {
          remaining -= 1; // School standard Mon-Sat working calendar unless weekend
        }
      }
      break;
    }
    case "UNTIL_DATE": {
      if (!input.untilIso) throw new Error("untilIso is required for UNTIL_DATE delay mode.");
      target = new Date(input.untilIso);
      if (Number.isNaN(target.getTime())) throw new Error("Invalid untilIso timestamp.");
      break;
    }
    case "SCHOOL_CLOCK": {
      target = new Date(from.getTime() + 24 * 3600_000);
      break;
    }
  }

  const waitHours = Math.max(0, (target.getTime() - from.getTime()) / 3600_000);
  if (waitHours > maxHours) {
    throw new Error(
      `Wait duration (${Math.ceil(waitHours)}h) exceeds school automation limit (${maxHours}h).`,
    );
  }

  return { resumeAt: target, waitHours };
}

export function evaluateDelayTimeoutReached(input: {
  expiresAt: Date | null | undefined;
  status: string;
  now?: Date;
}): boolean {
  if (input.status !== "PENDING" && input.status !== "WAITING") return false;
  if (!input.expiresAt) return false;
  return (input.now ?? new Date()).getTime() >= input.expiresAt.getTime();
}
