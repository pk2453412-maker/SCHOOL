# Multi-tenant routing

The Next.js `proxy.ts` boundary overwrites forwarding context with the
effective Host header and classifies:

- configured platform marketing, admin, portal, and API hostnames;
- development `.arclivo.test` tenant hosts;
- verified active PostgreSQL domain mappings;
- unknown or inactive hosts.

Public tenant resolution is database-authoritative. Redis is optional and
cache-only. Negative and positive entries are short-lived and lifecycle
operations invalidate the relevant hostname key. Authentication is not
performed by routing: private pages continue to require verified membership
and permissions.

Public site rewrites use `/sites/[schoolSlug]/[[...path]]`. This is a minimal
Phase 9 landing/unpublished state, not the complete website renderer.
