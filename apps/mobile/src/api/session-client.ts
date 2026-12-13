import {
  MOBILE_API_VERSION,
  MOBILE_ENDPOINTS,
  type MobileAuthResponse,
  type PortalApiEnvelope,
} from "@arclivo/api-client";
import { getMobilePublicEnvironment } from "@/config/public-env";
import {
  clearRefreshTokenSecurely,
  getOrCreateDeviceKeyId,
  readRefreshTokenSecurely,
  saveRefreshTokenSecurely,
} from "@/security/secure-storage";
import { useAuthStore } from "@/stores/auth.store";
import { clearPrivateMobileQueryCache } from "./query-client";

export class MobileApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "MobileApiError";
  }
}

export interface RequestOptions {
  signal?: AbortSignal;
  body?: unknown;
  idempotencyKey?: string;
  timeoutMs?: number;
  skipAuth?: boolean;
  skipRefreshRetry?: boolean;
}

// Single-flight lock so concurrent 401 responses share one refresh-token rotation request.
let inflightRefreshPromise: Promise<string | null> | null = null;

export function assertRelativeApiPath(path: string): void {
  if (!path.startsWith("/api/") || path.startsWith("//")) {
    throw new Error("Mobile API requests must target a relative /api/ route on the configured host.");
  }
}

function buildAbsoluteApiUrl(path: string): string {
  assertRelativeApiPath(path);
  const { apiBaseUrl } = getMobilePublicEnvironment();
  return `${apiBaseUrl}${path}`;
}

export async function refreshMobileSessionSingleFlight(
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  if (inflightRefreshPromise) {
    return inflightRefreshPromise;
  }

  inflightRefreshPromise = (async () => {
    const refreshToken = await readRefreshTokenSecurely();
    if (!refreshToken) {
      return null;
    }
    const deviceKeyId = await getOrCreateDeviceKeyId();
    const url = buildAbsoluteApiUrl(MOBILE_ENDPOINTS.refresh);

    const response = await fetcher(url, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "x-api-version": MOBILE_API_VERSION,
      },
      body: JSON.stringify({ refreshToken, deviceKeyId }),
    });

    const envelope = (await response.json().catch(() => null)) as PortalApiEnvelope<MobileAuthResponse> | null;
    if (!response.ok || !envelope?.data?.tokens) {
      await clearRefreshTokenSecurely();
      useAuthStore.getState().resetAll();
      await clearPrivateMobileQueryCache();
      return null;
    }

    const { tokens } = envelope.data;
    useAuthStore
      .getState()
      .setAccessToken(tokens.accessToken, tokens.expiresAt, tokens.absoluteExpiresAt);
    await saveRefreshTokenSecurely(tokens.refreshToken);
    return tokens.accessToken;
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
  ): Promise<T> {
    const url = buildAbsoluteApiUrl(path);
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? 15_000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const abortHandler = () => controller.abort();
    if (options.signal) {
      if (options.signal.aborted) {
        clearTimeout(timer);
        throw new MobileApiError("Request cancelled.", 499, "REQUEST_ABORTED");
      }
      options.signal.addEventListener("abort", abortHandler, { once: true });
    }

    try {
      const accessToken = options.skipAuth ? null : useAuthStore.getState().accessToken;
      const headers: Record<string, string> = {
        accept: "application/json",
        "x-api-version": MOBILE_API_VERSION,
      };
      if (accessToken) {
        headers.authorization = `Bearer ${accessToken}`;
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
        const refreshed = await refreshMobileSessionSingleFlight(fetcher);
        if (refreshed) {
          return request<T>(method, path, { ...options, skipRefreshRetry: true });
        }
        throw new MobileApiError(
          "Your mobile session has expired or been revoked. Sign in again.",
          401,
          "SESSION_EXPIRED",
        );
      }

      const envelope = (await response.json().catch(() => null)) as PortalApiEnvelope<T> | null;
      if (!response.ok || !envelope || envelope.error || envelope.data === null) {
        throw new MobileApiError(
          envelope?.error?.message ?? `Request failed (${response.status}).`,
          response.status,
          envelope?.error?.code ?? "API_REQUEST_FAILED",
          envelope?.error,
        );
      }
      return envelope.data;
    } catch (err) {
      if (err instanceof MobileApiError) {
        throw err;
      }
      if ((err as { name?: string })?.name === "AbortError") {
        throw new MobileApiError("The request timed out or was cancelled.", 408, "REQUEST_TIMEOUT");
      }
      throw new MobileApiError(
        "Unable to reach Arclivo School Cloud. Check your connection and retry.",
        0,
        "NETWORK_UNREACHABLE",
      );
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
      const response = await fetcher(url, {
        method: "POST",
        signal,
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "x-api-version": MOBILE_API_VERSION,
        },
        body: JSON.stringify({ schoolCode }),
      });
      const data = (await response.json().catch(() => null)) as {
        school?: {
          name: string;
          schoolCode: string;
          logoUrl: string | null;
          supportedLoginMethods: string[];
        } | null;
        error?: { code?: string; message?: string };
      } | null;

      if (!response.ok) {
        throw new MobileApiError(
          data?.error?.message ?? "Unable to look up school code right now.",
          response.status,
          data?.error?.code ?? "SCHOOL_LOOKUP_FAILED",
        );
      }
      return data?.school ?? null;
    },
  };
}

export const mobileApi = createMobileApiClient();
