# Website Cache Isolation

## Tenant-Isolated Redis Cache Keys (`packages/cache/src/index.ts`)

Public website caching uses strictly namespaced, input-validated keys generated via `websiteCacheKey()`:

```text
arclivo:{environment}:website:{schoolId}:{websiteId}:{releaseId}:v{configVersion}:{locale}:{hostname}:{pageSegments}
```

Key validation invariants:
- `schoolId`, `websiteId`, and `releaseId` are verified UUIDs (lowercased).
- `pagePath` segments reject `.` and `..` path traversal and restrict characters to `^[a-z0-9._-]+$`.
- `locale` and `hostname` are sanitized (`domainToASCII`) and reject slashes or colons.

## Safety Policies

1. **Draft & Preview Exclusion**: `loadAuthorizedWebsitePreview()` never reads from or writes to Redis. Authenticated ERP endpoints (`/api/v1/school/website/*`, `/api/v1/platform/websites/*`) are always `force-dynamic` and uncached.
2. **Release-Scoped Immutability & Invalidation**: Publishing a release atomically updates `Website.publishedReleaseId` and calls `invalidatePublishedWebsiteCache(schoolId, releaseId)` using Redis `SCAN` + `DEL` across `arclivo:{env}:website:{schoolId}:*`. Domain changes invoke `invalidatePublicDomainCache(hostname)`.
3. **Graceful Degradation**: If Redis is disabled, unconfigured (`REDIS_URL` unset), or unreachable (short 500ms connect timeout, `retryStrategy: () => null`), `loadPublishedWebsite()` and `resolvePublicDomain()` fall back safely to authoritative PostgreSQL queries.
4. **No Mutable Process Globals**: All website configuration is fetched per request/cache entry; no shared mutable school globals exist in application memory.
