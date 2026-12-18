# QA environment isolation

Execution requires positive proof of all four boundaries before Vitest starts:

1. A loopback PostgreSQL endpoint, database name containing `qa` or `test`, and a restricted runtime role. A read-only probe confirms connected identity, no superuser or RLS bypass, and no privileged role membership.
2. A loopback Redis endpoint on database 1–15 distinct from the application Redis URL. A read-only `PING` and `CLIENT INFO` confirm its selected database.
3. A loopback HTTP(S) QA app origin without URL credentials.
4. A real `storage/qa` directory that resolves inside the repository.

The check writes `artifacts/qa/environment-isolation.json` containing a database URL hash, not the URL itself. It binds the attestation to the app origin, database hash, Redis index, role identity, and storage path, and the application accepts it for ten minutes. The worker re-runs the checker immediately before launching each fixed profile. Any missing or mismatched check blocks the run.

The worker sets `DATABASE_URL` and `REDIS_URL` of the spawned test process to the explicit QA endpoints and sets `STORAGE_ROOT=storage/qa`. No dashboard route accepts a target URL. Production mode and production worker configuration are refused. This repository does not include external payment, email, SMS, WhatsApp, push, or domain sandbox adapters; profiles must not invoke those external services.

The isolation checker and worker have not been exercised against a real isolated stack in this environment. Keep production credentials out of the worker process configuration and never reuse a production database, queue, or storage path for a QA target.
