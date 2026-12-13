# Shared Mobile API Client Architecture

## Contracts & Client Layers
- **`packages/api-client/src/index.ts`**: Shared TypeScript contracts (`PortalApiEnvelope<T>`, `MobilePublicConfig`, `MobileAuthResponse`, `MobileBootstrapPayload`, `MobileSyncOperationRequest`, `MobileQrVerificationResult`, `PaginatedResult<T>`), typed endpoint builders (`MOBILE_ENDPOINTS`), portable `createIdempotencyKey()`, `buildQueryPath()`, and `compareSemverVersions()`.
- **`apps/mobile/src/api/session-client.ts`**: Transport adapter wrapping `fetch` with:
  - Relative `/api/*` validation against configured `EXPO_PUBLIC_API_BASE_URL` (HTTPS enforced in `preview` and `production`).
  - Request timeout via `AbortController` (`15_000ms` default) + external cancellation propagation when unmounting/switching workspaces.
  - Automatic `X-Api-Version: 1.0`, `Authorization: Bearer ...`, and `Idempotency-Key` headers on applicable mutating calls.
  - Single-flight transparent `401` refresh & single retry.
  - Typed `MobileApiError` distinguishing network errors (`NETWORK_UNREACHABLE`), timeouts (`REQUEST_TIMEOUT`), maintenance (`503`), forced updates (`426`), and authorization rejections (`403`).
- **`apps/mobile/src/storage/upload-queue.ts`**: Streams `multipart/form-data` homework/document uploads via `XMLHttpRequest` with live `onProgress(percent)`, user cancellation (`xhr.abort()`), client-side MIME/20 MB limits, and automatic 401 pre-retry token refresh.
