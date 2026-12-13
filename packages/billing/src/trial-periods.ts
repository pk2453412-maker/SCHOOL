const millisecondsPerDay = 86_400_000;
const maximumTrialDays = 3_650;

export function calculateTrialPeriod(start: Date, trialDays: number): {
  start: Date;
  endExclusive: Date;
} {
  const startTime = start.getTime();
  if (!Number.isSafeInteger(startTime)) throw new TypeError("Trial start must be a valid date");
  if (!Number.isSafeInteger(trialDays) || trialDays < 1 || trialDays > maximumTrialDays) {
    throw new RangeError("Trial duration must be from one to 3650 days");
  }

  const endTime = startTime + trialDays * millisecondsPerDay;
  if (!Number.isSafeInteger(endTime)) throw new RangeError("Trial end is outside the supported date range");
  const endExclusive = new Date(endTime);
  if (!Number.isSafeInteger(endExclusive.getTime())) {
    throw new RangeError("Trial end is outside the supported date range");
  }
  return { start: new Date(startTime), endExclusive };
}
