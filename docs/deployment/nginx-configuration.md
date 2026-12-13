# Nginx Production Reverse Proxy Guide

Configured via:
- `infrastructure/nginx/nginx.conf`
- `infrastructure/nginx/security-headers.conf`
- `infrastructure/nginx/private-storage.conf`
- `infrastructure/nginx/platform.conf`
- `infrastructure/nginx/tenant-sites.conf`

## Controls Enforced

1. **Unknown Host Rejection**: `default_server` on port 80 returns `404` for unrecognized `Host` headers outside `/.well-known/acme-challenge/` and `/api/health`.
2. **HTTPS Redirect & Security Headers**: Port 80 redirects canonical platform/tenant hosts to `https://` with HSTS (`max-age=31536000; includeSubDomains`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, and `Permissions-Policy`.
3. **Private Storage Protection**: Requests matching `^/(?:storage/)?(?:private|backups|quarantine|temp)(?:/|$)` return `403`. Authorized `X-Accel-Redirect` downloads map exclusively under the `internal;` location `/_internal/storage/private/` with `Cache-Control: private, no-store`.
4. **Rate Limiting**: Dedicated Nginx `limit_req_zone` rules throttle `/api/auth/`, `/api/v1/mobile/auth/`, and general `/api/` endpoints returning `429`.

Validate before any reload on VPS: `nginx -t && nginx -s reload`.
