import { errorResponse } from "../api-response";
import { PlatformReportingError } from "./platform-reporting.service";

export function platformQueryInput(searchParams: URLSearchParams): Record<string, string> {
  return Object.fromEntries(
    Array.from(searchParams.entries()).filter(([, value]) => value.trim().length > 0),
  );
}

export function respondPlatformError(error: unknown) {
  if (error instanceof PlatformReportingError) {
    const code = error.status === 403 ? "FORBIDDEN" : error.status === 400 ? "INVALID_INPUT" : "REPORTING_UNAVAILABLE";
    return errorResponse(code, error.message, error.status);
  }
  throw error;
}
