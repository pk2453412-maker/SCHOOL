export interface AdmissionIntakeWindow {
  isOpen: boolean;
  opensOn?: string | Date | null;
  closesOn?: string | Date | null;
  availableClasses: readonly string[];
}

export type AdmissionIntakeAvailabilityReason =
  "AVAILABLE" | "CLOSED" | "NOT_YET_OPEN" | "DEADLINE_PASSED" | "CLASS_UNAVAILABLE";

function dateOnly(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString().slice(0, 10) : value.slice(0, 10);
}

export function getAdmissionIntakeAvailability(
  config: AdmissionIntakeWindow,
  today: string,
  applyingClass?: string,
): AdmissionIntakeAvailabilityReason {
  if (!config.isOpen) return "CLOSED";

  const opensOn = dateOnly(config.opensOn);
  if (opensOn && today < opensOn) return "NOT_YET_OPEN";

  const closesOn = dateOnly(config.closesOn);
  if (closesOn && today > closesOn) return "DEADLINE_PASSED";

  if (applyingClass !== undefined && !config.availableClasses.includes(applyingClass)) {
    return "CLASS_UNAVAILABLE";
  }

  return "AVAILABLE";
}
