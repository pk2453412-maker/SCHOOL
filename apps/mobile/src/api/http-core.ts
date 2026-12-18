export type MobileApiErrorCategory =
  | "offline"
  | "unreachable"
  | "timeout"
  | "aborted"
  | "unauthorized"
  | "revoked"
  | "forbidden"
  | "not_found"
  | "validation"
  | "rate_limited"
  | "maintenance"
  | "update_required"
  | "server"
  | "config"
  | "unknown";

export class MobileApiError extends Error {
  readonly category: MobileApiErrorCategory;
  readonly retryable: boolean;

  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
    readonly correlationId?: string,
  ) {
    super(message);
    this.name = "MobileApiError";
    this.category = classifyMobileApiError(status, code);
    this.retryable =
      this.category === "offline" ||
      this.category === "unreachable" ||
      this.category === "timeout" ||
      this.category === "server" ||
      this.category === "rate_limited";
  }
}

export function classifyMobileApiError(
  status: number,
  code: string,
): MobileApiErrorCategory {
  const upper = code.toUpperCase();
  if (upper === "CONFIG_INVALID") return "config";
  if (upper === "NETWORK_OFFLINE") return "offline";
  if (upper === "NETWORK_UNREACHABLE" || status === 0) return "unreachable";
  if (upper === "REQUEST_ABORTED" || status === 499) return "aborted";
  if (upper === "REQUEST_TIMEOUT" || status === 408) return "timeout";
  if (upper === "MAINTENANCE_MODE") return "maintenance";
  if (upper === "UNSUPPORTED_VERSION" || status === 426) return "update_required";
  if (upper === "SESSION_REVOKED" || upper === "REFRESH_TOKEN_REUSE_DETECTED") {
    return "revoked";
  }
  if (
    status === 401 ||
    upper === "SESSION_EXPIRED" ||
    upper === "UNAUTHORIZED" ||
    upper === "TOKEN_EXPIRED"
  ) {
    return "unauthorized";
  }
  if (status === 403 || upper === "FORBIDDEN") return "forbidden";
  if (status === 404 || upper === "NOT_FOUND") return "not_found";
  if (status === 429 || upper === "RATE_LIMITED") return "rate_limited";
  if (status === 400 || status === 422 || upper.includes("VALIDATION")) {
    return "validation";
  }
  if (status >= 500) return "server";
  return "unknown";
}

export function isSessionAuthError(error: unknown): error is MobileApiError {
  return (
    error instanceof MobileApiError &&
    (error.category === "unauthorized" || error.category === "revoked")
  );
}

export function isPermissionDeniedError(error: unknown): error is MobileApiError {
  return error instanceof MobileApiError && error.category === "forbidden";
}

export function isTransientRetryableHttpFailure(status: number): boolean {
  return status === 408 || status === 502 || status === 504;
}

export function assertRelativeApiPath(path: string): void {
  if (!path.startsWith("/api/") || path.startsWith("//")) {
    throw new Error(
      "Mobile API requests must target a relative /api/ route on the configured host.",
    );
  }
}

export function generateCorrelationId(): string {
  const bytes = new Uint8Array(6);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `mob_${Date.now().toString(36)}_${suffix}`;
}

export function toConciseErrorMessage(
  error: unknown,
  fallback = "Something went wrong.",
): string {
  if (error instanceof MobileApiError) {
    switch (error.category) {
      case "offline":
        return "No internet connection.";
      case "unreachable":
      case "timeout":
        return "Couldn't connect. Try again.";
      case "unauthorized":
      case "revoked":
        return "Session expired. Sign in again.";
      case "forbidden":
        return "You don't have access.";
      case "rate_limited":
        return "Too many attempts. Wait a moment and try again.";
      case "maintenance":
        return "Service is temporarily under maintenance.";
      case "server":
        return "Something went wrong. Please try again.";
      default:
        return error.message || fallback;
    }
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}

export interface SafeApiDiagnosticEntry {
  correlationId: string;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  category: MobileApiErrorCategory | "ok";
  at: string;
}

const MAX_DIAGNOSTIC_LOG = 20;
const recentDiagnostics: SafeApiDiagnosticEntry[] = [];

export function recordSafeApiDiagnostic(entry: SafeApiDiagnosticEntry): void {
  // Strip any query string to avoid leaking identifiers or filters into dev diagnostics.
  const sanitizedPath = entry.path.split("?")[0] ?? entry.path;
  recentDiagnostics.unshift({
    ...entry,
    path: sanitizedPath,
  });
  if (recentDiagnostics.length > MAX_DIAGNOSTIC_LOG) {
    recentDiagnostics.length = MAX_DIAGNOSTIC_LOG;
  }
}

export function getRecentSafeApiDiagnostics(): readonly SafeApiDiagnosticEntry[] {
  return recentDiagnostics;
}

export function getLatestSafeApiDiagnostic(): SafeApiDiagnosticEntry | null {
  return recentDiagnostics[0] ?? null;
}
