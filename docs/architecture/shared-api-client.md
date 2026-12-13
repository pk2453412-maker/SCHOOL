# Shared portal API client

`packages/api-client` contains a browser-safe fetch wrapper for future web/native reuse. It imports no Next.js server modules. `portalApi.get<T>(path, { signal })`, `post<T>(path, body, { signal })`, and `download(path, { signal })` operate only on same-origin `/api/v1/` paths, use same-origin credentials, and disable HTTP cache for private reads. JSON endpoints unwrap `{ data, error }` and throw `PortalApiError` for HTTP or envelope failures.

The client accepts an `AbortSignal`. It does not retry requests, especially non-idempotent POSTs. It does not persist tokens, tenant identifiers, or private response data. Current portal panels type their response at each call site; a generated OpenAPI contract and React Native authentication adapter do not exist yet.

Tests: `packages/api-client/src/index.test.ts` covers envelope handling, authorization errors, same-origin restriction, and no-store behavior. Run with the workspace command documented in `docs/development/portal-testing.md`.
