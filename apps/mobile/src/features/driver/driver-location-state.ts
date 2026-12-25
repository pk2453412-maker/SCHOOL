export type DriverLocationSharingState =
  "off" | "waiting" | "foreground-only" | "denied" | "weak" | "unavailable" | "pending" | "sent";

export function isDriverTripLocationActive(
  status: string,
  actualDepartAt?: string | null,
): boolean {
  return status === "IN_PROGRESS" || (status === "DELAYED" && Boolean(actualDepartAt));
}

export function shouldStopDriverTripLocation(status: string): boolean {
  return status === "COMPLETED" || status === "CANCELLED";
}

export function isDriverLocationFresh(input: {
  tripId?: string;
  consentTripId?: string;
  consentEpoch?: number;
  workspaceEpoch: number;
  state: DriverLocationSharingState;
  expiresAt: number;
  now: number;
}): boolean {
  return Boolean(
    input.tripId &&
    input.consentTripId === input.tripId &&
    input.consentEpoch === input.workspaceEpoch &&
    input.state === "sent" &&
    input.expiresAt > input.now,
  );
}
