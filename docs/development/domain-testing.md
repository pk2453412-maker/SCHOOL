# Domain testing

Run:

```powershell
cd packages/domains
npm.cmd exec -- vitest run --config vitest.config.ts
npm.cmd exec -- tsc --noEmit
```

Tests cover strict normalization, reserved labels, challenge hashing, public
address SSRF rejection, routing categories, domain capacity, and Nginx input
allowlisting.

Database, DNS, Nginx, ACME, TLS, Redis, and end-to-end route tests require
dedicated PostgreSQL/Redis/VPS infrastructure and credentials. Mock results
must remain labeled as mocks and must not be represented as live issuance or
TLS verification.
