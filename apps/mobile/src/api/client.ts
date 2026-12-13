import { z } from "zod";

export class MobileApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "MobileApiError";
  }
}

export interface MobileApiClient {
  post<T>(
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
    options?: { signal?: AbortSignal; allowNotFound?: boolean },
  ): Promise<T>;
}

function assertApiPath(path: string): void {
  if (!path.startsWith("/api/") || path.startsWith("//")) {
    throw new TypeError("Mobile API requests must use a relative /api/ path.");
  }
}

export function createMobileApiClient(
  baseUrl: string,
  fetcher: typeof fetch = fetch,
  timeoutMs = 15_000,
): MobileApiClient {
  const base = new URL(baseUrl);
  const isLocalHttp =
    base.protocol === "http:" && ["localhost", "127.0.0.1"].includes(base.hostname);
  if (
    !Number.isFinite(timeoutMs) ||
    timeoutMs <= 0 ||
    (base.protocol !== "https:" && !isLocalHttp) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    base.pathname !== "/"
  ) {
    throw new TypeError("Mobile API base URL must be a plain HTTP(S) origin.");
  }

  return {
    async post<T>(
      path: string,
      body: unknown,
      schema: z.ZodType<T>,
      options: { signal?: AbortSignal; allowNotFound?: boolean } = {},
    ) {
      assertApiPath(path);
      const target = new URL(path, base);
      if (target.origin !== base.origin || !target.pathname.startsWith("/api/")) {
        throw new TypeError("Mobile API requests must remain on the configured origin.");
      }

      const controller = new AbortController();
      const abortFromCaller = () => controller.abort(options.signal?.reason);
      options.signal?.addEventListener("abort", abortFromCaller, { once: true });
      if (options.signal?.aborted) abortFromCaller();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetcher(target.toString(), {
          method: "POST",
          signal: controller.signal,
          credentials: "omit",
          headers: {
            accept: "application/json",
            "content-type": "application/json",
          },
          body: JSON.stringify(body),
        });
        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          throw new MobileApiError(
            "The server returned an invalid response.",
            response.status,
            "INVALID_RESPONSE",
          );
        }

        if (!response.ok && !(options.allowNotFound && response.status === 404)) {
          throw new MobileApiError(
            "The request could not be completed.",
            response.status,
            "API_REQUEST_FAILED",
          );
        }
        const parsed = schema.safeParse(payload);
        if (!parsed.success) {
          throw new MobileApiError(
            "The server response did not match the expected format.",
            response.status,
            "INVALID_RESPONSE",
          );
        }
        return parsed.data;
      } catch (error) {
        if (error instanceof MobileApiError) throw error;
        if (controller.signal.aborted) {
          throw new MobileApiError(
            options.signal?.aborted ? "Request cancelled." : "The request timed out.",
            0,
            options.signal?.aborted ? "REQUEST_CANCELLED" : "NETWORK_TIMEOUT",
          );
        }
        throw new MobileApiError("The server could not be reached.", 0, "NETWORK_ERROR");
      } finally {
        clearTimeout(timeout);
        options.signal?.removeEventListener("abort", abortFromCaller);
      }
    },
  };
}
