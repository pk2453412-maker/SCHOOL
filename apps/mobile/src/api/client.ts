import { z } from "zod";
import { MOBILE_API_VERSION } from "@arclivo/api-client";
import { isLoopbackOrPrivateHost } from "@/config/environment";
import {
  assertRelativeApiPath,
  generateCorrelationId,
  MobileApiError,
  recordSafeApiDiagnostic,
} from "./http-core";

export { MobileApiError };

export interface MobileApiClient {
  post<T>(
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
    options?: { signal?: AbortSignal; allowNotFound?: boolean },
  ): Promise<T>;
}

export function createMobileApiClient(
  baseUrl: string,
  fetcher: typeof fetch = fetch,
  timeoutMs = 15_000,
): MobileApiClient {
  const base = new URL(baseUrl);
  const isLocalHttp =
    base.protocol === "http:" && isLoopbackOrPrivateHost(base.hostname);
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
      assertRelativeApiPath(path);
      const target = new URL(path, base);
      if (target.origin !== base.origin || !target.pathname.startsWith("/api/")) {
        throw new TypeError("Mobile API requests must remain on the configured origin.");
      }

      const correlationId = generateCorrelationId();
      const startedAt = Date.now();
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
            "x-api-version": MOBILE_API_VERSION,
            "x-request-id": correlationId,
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
            undefined,
            correlationId,
          );
        }

        if (!response.ok && !(options.allowNotFound && response.status === 404)) {
          throw new MobileApiError(
            "The request could not be completed.",
            response.status,
            "API_REQUEST_FAILED",
            undefined,
            correlationId,
          );
        }
        const parsed = schema.safeParse(payload);
        if (!parsed.success) {
          throw new MobileApiError(
            "The server returned an unexpected response.",
            response.status,
            "INVALID_RESPONSE",
            undefined,
            correlationId,
          );
        }
        recordSafeApiDiagnostic({
          correlationId,
          method: "POST",
          path,
          status: response.status,
          durationMs: Date.now() - startedAt,
          category: "ok",
          at: new Date().toISOString(),
        });
        return parsed.data;
      } catch (err) {
        if (err instanceof MobileApiError) {
          recordSafeApiDiagnostic({
            correlationId,
            method: "POST",
            path,
            status: err.status,
            durationMs: Date.now() - startedAt,
            category: err.category,
            at: new Date().toISOString(),
          });
          throw err;
        }
        if (controller.signal.aborted) {
          const abortedError = options.signal?.aborted
            ? new MobileApiError("Request cancelled.", 499, "REQUEST_ABORTED", undefined, correlationId)
            : new MobileApiError("The request timed out.", 408, "REQUEST_TIMEOUT", undefined, correlationId);
          recordSafeApiDiagnostic({
            correlationId,
            method: "POST",
            path,
            status: abortedError.status,
            durationMs: Date.now() - startedAt,
            category: abortedError.category,
            at: new Date().toISOString(),
          });
          throw abortedError;
        }
        const networkError = new MobileApiError(
          "Unable to connect to the school server.",
          0,
          "NETWORK_UNREACHABLE",
          undefined,
          correlationId,
        );
        recordSafeApiDiagnostic({
          correlationId,
          method: "POST",
          path,
          status: 0,
          durationMs: Date.now() - startedAt,
          category: "unreachable",
          at: new Date().toISOString(),
        });
        throw networkError;
      } finally {
        clearTimeout(timeout);
        options.signal?.removeEventListener("abort", abortFromCaller);
      }
    },
  };
}
