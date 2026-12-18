import {
  MOBILE_API_VERSION,
  MOBILE_ENDPOINTS,
  type MobileAuthResponse,
  type PortalApiEnvelope,
} from "@arclivo/api-client";
import { z } from "zod";
import { assertMobileApiConfigured } from "@/config/public-env";
import {
  clearRefreshTokenSecurely,
  getOrCreateDeviceKeyId,
  readRefreshTokenSecurely,
  saveRefreshTokenSecurely,
} from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";
import {
  assertRelativeApiPath,
  generateCorrelationId,
  isPermissionDeniedError,
  isSessionAuthError,
  isTransientRetryableHttpFailure,
  MobileApiError,
  recordSafeApiDiagnostic,
  toConciseErrorMessage,
} from "./http-core";
import { clearPrivateMobileQueryCache } from "./query-client";

export {
  MobileApiError,
  isPermissionDeniedError,
  isSessionAuthError,
  toConciseErrorMessage,
  assertRelativeApiPath,
};

export interface RequestOptions {
  signal?: AbortSignal;
  body?: unknown;
  idempotencyKey?: string;
  timeoutMs?: number;
  skipAuth?: boolean;
  skipRefreshRetry?: boolean;
  maxTransientRetries?: number;
}

const publicSchoolSchema = z.object({
  name: z.string().trim().min(1),
  schoolCode: z.string().trim().min(1),
  logoUrl: z.string().url().nullable(),
  supportedLoginMethods: z.array(z.enum(["school-code", "school-domain", "email"])),
});

const discoveryResponseSchema = z.object({
  school: publicSchoolSchema.nullable().optional(),
  error: z
    .union([
      z.string(),
      z.object({
        code: z.string().optional(),
        message: z.string().optional(),
      }),
    ])
    .optional(),
});

// Single-flight locks so concurrent 401s or workspace transitions never race refresh rotation.
let inflightRefreshPromise: Promise<string | null> | null = null;
let inflightTransitionPromise: Promise<unknown> | null = null;

type SessionInvalidationListener = (reason: "expired" | "revoked") => void;
const sessionInvalidationListeners = new Set<SessionInvalidationListener>();

export function subscribeSessionInvalidated(
  listener: SessionInvalidationListener,
): () => void {
  sessionInvalidationListeners.add(listener);
  return () => {
    sessionInvalidationListeners.delete(listener);
  };
}

function notifySessionInvalidated(reason: "expired" | "revoked"): void {
  for (const listener of sessionInvalidationListeners) {
    try {
      listener(reason);
    } catch {
      // Listeners must not break centralized cleanup.
    }
  }
}

export async function runWithSessionTransitionLock<T>(fn: () => Promise<T>): Promise<T> {
  if (inflightTransitionPromise) {
    await inflightTransitionPromise.catch(() => undefined);
  }
  const current = fn();
  inflightTransitionPromise = current;
  try {
    return await current;
  } finally {
    if (inflightTransitionPromise === current) {
      inflightTransitionPromise = null;
    }
  }
}

function buildAbsoluteApiUrl(path: string): string {
  assertRelativeApiPath(path);
  try {
    const { apiBaseUrl } = assertMobileApiConfigured();
    return `${apiBaseUrl}${path}`;
  } catch (err) {
    throw new MobileApiError(
      err instanceof Error ? err.message : "Mobile API configuration is invalid.",
      0,
      "CONFIG_INVALID",
    );
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("aborted"));
      return;
    }
    const t = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new Error("aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function isAuthInvalidationStatus(status: number, errorCode?: string): boolean {
  if (status === 401 || status === 403) return true;
  if (status >= 400 && status < 500 && status !== 408 && status !== 429) return true;
  const upper = errorCode?.toUpperCase() ?? "";
  return (
    upper.includes("REVOKED") ||
    upper.includes("EXPIRED") ||
    upper.includes("REUSE") ||
    upper.includes("INVALID_REFRESH")
  );
}

export async function refreshMobileSessionSingleFlight(
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  if (inflightTransitionPromise) {
    await inflightTransitionPromise.catch(() => undefined);
    const postTransitionToken = useAuthStore.getState().accessToken;
    if (postTransitionToken) {
      return postTransitionToken;
    }
  }

  if (inflightRefreshPromise) {
    return inflightRefreshPromise;
  }

  inflightRefreshPromise = (async () => {
    const refreshToken = await readRefreshTokenSecurely();
    if (!refreshToken) {
      return null;
    }

    const authStore = useAuthStore.getState();
    const hadSession = Boolean(authStore.accessToken || authStore.bootstrap);
    if (hadSession) {
      authStore.setAuthState("session_renewing");
    }

    const deviceKeyId = await getOrCreateDeviceKeyId();
    const url = buildAbsoluteApiUrl(MOBILE_ENDPOINTS.refresh);
    const correlationId = generateCorrelationId();
    const startedAt = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);

    try {
      const response = await fetcher(url, {
        method: "POST",
        signal: controller.signal,
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "x-api-version": MOBILE_API_VERSION,
          "x-request-id": correlationId,
        },
        body: JSON.stringify({ refreshToken, deviceKeyId }),
      });

      const envelope = (await response.json().catch(() => null)) as PortalApiEnvelope<MobileAuthResponse> | null;

      recordSafeApiDiagnostic({
        correlationId,
        method: "POST",
        path: MOBILE_ENDPOINTS.refresh,
        status: response.status,
        durationMs: Date.now() - startedAt,
        category: response.ok ? "ok" : isAuthInvalidationStatus(response.status, envelope?.error?.code) ? "revoked" : "server",
        at: new Date().toISOString(),
      });

      if (response.ok && envelope?.data?.tokens) {
        const tokens = envelope.data.tokens;
        await saveRefreshTokenSecurely(tokens.refreshToken);
        useAuthStore
          .getState()
          .setAccessToken(tokens.accessToken, tokens.expiresAt, tokens.absoluteExpiresAt);
        return tokens.accessToken;
      }

      if (isAuthInvalidationStatus(response.status, envelope?.error?.code)) {
        const errorCode = envelope?.error?.code?.toUpperCase() ?? "";
        const reason: "expired" | "revoked" =
          errorCode.includes("REVOKED") || errorCode.includes("REUSE") ? "revoked" : "expired";
        await clearRefreshTokenSecurely();
        useAuthStore.getState().expireSession(reason, envelope?.error?.message ?? null);
        await clearPrivateMobileQueryCache();
        notifySessionInvalidated(reason);
        return null;
      }

      // Transient 5xx/429/408: NEVER wipe RefreshToken or log out user.
      throw new MobileApiError(
        envelope?.error?.message ?? "Session check is temporarily unavailable.",
        response.status,
        envelope?.error?.code ?? "SERVER_ERROR",
        envelope?.error,
        correlationId,
      );
    } catch (err) {
      if (err instanceof MobileApiError) {
        throw err;
      }
      recordSafeApiDiagnostic({
        correlationId,
        method: "POST",
        path: MOBILE_ENDPOINTS.refresh,
        status: controller.signal.aborted ? 408 : 0,
        durationMs: Date.now() - startedAt,
        category: controller.signal.aborted ? "timeout" : "unreachable",
        at: new Date().toISOString(),
      });
      throw new MobileApiError(
        controller.signal.aborted
          ? "Session verification timed out."
          : "Unable to reach Arclivo School Cloud. Check your connection and try again.",
        controller.signal.aborted ? 408 : 0,
        controller.signal.aborted ? "REQUEST_TIMEOUT" : "NETWORK_UNREACHABLE",
        undefined,
        correlationId,
      );
    } finally {
      clearTimeout(timer);
    }
  })();

  try {
    return await inflightRefreshPromise;
  } finally {
    inflightRefreshPromise = null;
  }
}

export function createMobileApiClient(fetcher: typeof fetch = fetch) {
  async function request<T>(
    method: "GET" | "POST" | "PATCH" | "DELETE",
    path: string,
    options: RequestOptions = {},
    attempt = 0,
  ): Promise<T> {
    const url = buildAbsoluteApiUrl(path);
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? 15_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const correlationId = generateCorrelationId();
    const startedAt = Date.now();

    const abortHandler = () => controller.abort();
    if (options.signal) {
      if (options.signal.aborted) {
        clearTimeout(timer);
        throw new MobileApiError("Request cancelled.", 499, "REQUEST_ABORTED", undefined, correlationId);
      }
      options.signal.addEventListener("abort", abortHandler, { once: true });
    }

    const tokenUsed = options.skipAuth ? null : useAuthStore.getState().accessToken;
    const epochUsed = useAuthStore.getState().workspaceEpoch;
    const canRetryTransient =
      (method === "GET" || Boolean(options.idempotencyKey)) &&
      attempt < (options.maxTransientRetries ?? (method === "GET" ? 1 : 0));

    try {
      const headers: Record<string, string> = {
        accept: "application/json",
        "x-api-version": MOBILE_API_VERSION,
        "x-request-id": correlationId,
      };
      if (tokenUsed) {
        headers.authorization = `Bearer ${tokenUsed}`;
      }
      if (method !== "GET" && options.body !== undefined) {
        headers["content-type"] = "application/json";
      }
      if (options.idempotencyKey && method !== "GET") {
        headers["idempotency-key"] = options.idempotencyKey;
      }

      const response = await fetcher(url, {
        method,
        signal: controller.signal,
        headers,
        ...(method !== "GET" && options.body !== undefined
          ? { body: JSON.stringify(options.body) }
          : {}),
      });

      if (response.status === 401 && !options.skipAuth && !options.skipRefreshRetry) {
        // Wait if a workspace switch is rotating tokens concurrently.
        if (inflightTransitionPromise) {
          await inflightTransitionPromise.catch(() => undefined);
        }
        const currentStore = useAuthStore.getState();
        if (
          currentStore.accessToken &&
          (currentStore.accessToken !== tokenUsed || currentStore.workspaceEpoch !== epochUsed)
        ) {
          return request<T>(method, path, { ...options, skipRefreshRetry: true }, attempt);
        }

        const refreshed = await refreshMobileSessionSingleFlight(fetcher);
        if (refreshed) {
          return request<T>(method, path, { ...options, skipRefreshRetry: true }, attempt);
        }

        throw new MobileApiError(
          "Your mobile session has expired or been revoked. Sign in again.",
          401,
          "SESSION_EXPIRED",
          undefined,
          correlationId,
        );
      }

      if (isTransientRetryableHttpFailure(response.status) && canRetryTransient) {
        await sleep(250 * (attempt + 1), options.signal);
        return request<T>(method, path, options, attempt + 1);
      }

      const envelope = (await response.json().catch(() => null)) as PortalApiEnvelope<T> | null;
      if (!response.ok || !envelope || envelope.error || envelope.data === null) {
        const apiError = new MobileApiError(
          envelope?.error?.message ?? `Request failed (${response.status}).`,
          response.status,
          envelope?.error?.code ?? "API_REQUEST_FAILED",
          envelope?.error,
          correlationId,
        );
        recordSafeApiDiagnostic({
          correlationId,
          method,
          path,
          status: response.status,
          durationMs: Date.now() - startedAt,
          category: apiError.category,
          at: new Date().toISOString(),
        });
        throw apiError;
      }

      recordSafeApiDiagnostic({
        correlationId,
        method,
        path,
        status: response.status,
        durationMs: Date.now() - startedAt,
        category: "ok",
        at: new Date().toISOString(),
      });
      return envelope.data;
    } catch (err) {
      if (err instanceof MobileApiError) {
        throw err;
      }
      if (options.signal?.aborted) {
        const aborted = new MobileApiError(
          "Request cancelled.",
          499,
          "REQUEST_ABORTED",
          undefined,
          correlationId,
        );
        recordSafeApiDiagnostic({
          correlationId,
          method,
          path,
          status: 499,
          durationMs: Date.now() - startedAt,
          category: "aborted",
          at: new Date().toISOString(),
        });
        throw aborted;
      }
      if (canRetryTransient) {
        try {
          await sleep(250 * (attempt + 1), options.signal);
          return request<T>(method, path, options, attempt + 1);
        } catch {
          // Propagate final error below.
        }
      }
      if ((err as { name?: string })?.name === "AbortError") {
        const timedOut = new MobileApiError(
          "The request timed out. Check your connection and try again.",
          408,
          "REQUEST_TIMEOUT",
          undefined,
          correlationId,
        );
        recordSafeApiDiagnostic({
          correlationId,
          method,
          path,
          status: 408,
          durationMs: Date.now() - startedAt,
          category: "timeout",
          at: new Date().toISOString(),
        });
        throw timedOut;
      }
      const unreachable = new MobileApiError(
        "Unable to reach Arclivo School Cloud. Check your connection and retry.",
        0,
        "NETWORK_UNREACHABLE",
        undefined,
        correlationId,
      );
      recordSafeApiDiagnostic({
        correlationId,
        method,
        path,
        status: 0,
        durationMs: Date.now() - startedAt,
        category: "unreachable",
        at: new Date().toISOString(),
      });
      throw unreachable;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", abortHandler);
    }
  }

  return {
    get<T>(path: string, options?: RequestOptions) {
      return request<T>("GET", path, options);
    },
    post<T>(path: string, body?: unknown, options?: RequestOptions) {
      return request<T>("POST", path, { ...options, body });
    },
    patch<T>(path: string, body?: unknown, options?: RequestOptions) {
      return request<T>("PATCH", path, { ...options, body });
    },
    del<T>(path: string, body?: unknown, options?: RequestOptions) {
      return request<T>("DELETE", path, { ...options, body });
    },
    async discoverSchool(schoolCode: string, signal?: AbortSignal) {
      const url = buildAbsoluteApiUrl(MOBILE_ENDPOINTS.discoverSchool);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15_000);
      const abortHandler = () => controller.abort();
      const correlationId = generateCorrelationId();
      const startedAt = Date.now();
      signal?.addEventListener("abort", abortHandler, { once: true });
      if (signal?.aborted) abortHandler();

      try {
        const response = await fetcher(url, {
          method: "POST",
          signal: controller.signal,
          headers: {
            accept: "application/json",
            "content-type": "application/json",
            "x-api-version": MOBILE_API_VERSION,
            "x-request-id": correlationId,
          },
          body: JSON.stringify({ schoolCode }),
        });
        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          throw new MobileApiError(
            "The server returned an invalid school lookup response.",
            response.status,
            "INVALID_RESPONSE",
            undefined,
            correlationId,
          );
        }

        const parsed = discoveryResponseSchema.safeParse(payload);
        if (!parsed.success) {
          throw new MobileApiError(
            "The server returned an invalid school lookup response.",
            response.status,
            "INVALID_RESPONSE",
            undefined,
            correlationId,
          );
        }

        if (response.status === 404 && parsed.data.school === null) {
          recordSafeApiDiagnostic({
            correlationId,
            method: "POST",
            path: MOBILE_ENDPOINTS.discoverSchool,
            status: 404,
            durationMs: Date.now() - startedAt,
            category: "not_found",
            at: new Date().toISOString(),
          });
          return null;
        }
        if (!response.ok) {
          const error = parsed.data.error;
          const message =
            typeof error === "string"
              ? error
              : error?.message ?? "Unable to look up school code right now.";
          const code =
            typeof error === "string"
              ? response.status === 429
                ? "RATE_LIMITED"
                : "SCHOOL_LOOKUP_FAILED"
              : error?.code ?? "SCHOOL_LOOKUP_FAILED";
          throw new MobileApiError(message, response.status, code, error, correlationId);
        }
        recordSafeApiDiagnostic({
          correlationId,
          method: "POST",
          path: MOBILE_ENDPOINTS.discoverSchool,
          status: response.status,
          durationMs: Date.now() - startedAt,
          category: "ok",
          at: new Date().toISOString(),
        });
        return parsed.data.school ?? null;
      } catch (err) {
        if (err instanceof MobileApiError) {
          recordSafeApiDiagnostic({
            correlationId,
            method: "POST",
            path: MOBILE_ENDPOINTS.discoverSchool,
            status: err.status,
            durationMs: Date.now() - startedAt,
            category: err.category,
            at: new Date().toISOString(),
          });
          throw err;
        }
        if (controller.signal.aborted) {
          throw new MobileApiError(
            signal?.aborted ? "School lookup was cancelled." : "School lookup timed out.",
            signal?.aborted ? 499 : 408,
            signal?.aborted ? "REQUEST_ABORTED" : "REQUEST_TIMEOUT",
            undefined,
            correlationId,
          );
        }
        throw new MobileApiError(
          "Unable to reach Arclivo School Cloud. Check your connection and retry.",
          0,
          "NETWORK_UNREACHABLE",
          undefined,
          correlationId,
        );
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abortHandler);
      }
    },
  };
}

export const mobileApi = createMobileApiClient();
