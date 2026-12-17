# Test environment safety

Data-backed QA commands require all of the following:

- QA_ENVIRONMENT=isolated-test and the explicit acknowledgement string from .env.test.example.
- Dedicated QA database URLs that name the arclivo_qa database, use configured hosts and port 55433, and use the designated runtime, migration, platform, and auth logins.
- An explicit PostgreSQL server address allowlist.
- A read-only connection check that confirms the database marker, instance ID, current database/login, and that the runtime login is neither superuser nor BYPASSRLS.
- Isolated Redis on its configured port and database 15, a unique QA key prefix, and disabled external side effects.
- QA storage under storage/qa, checked after canonical path resolution.
- A loopback application origin on port 3001 and a test-only auth secret for browser runs.

The QA environment acknowledgement is one check, not proof on its own. NODE_ENV=test and localhost are not accepted as database safety signals. Default database variables such as DATABASE_URL, DATABASE_MIGRATION_URL, and PLATFORM_ADMIN_DATABASE_URL cause the guard to refuse a QA run.

verifyPostgresIsolation performs no connection when static identity checks fail. When they pass, it performs only a read query through the restricted QA runtime login. The migration and reset commands run only after that database marker has been verified.

Provider credentials found in the process environment block mutation-capable QA commands. The QA web starter also clears provider credentials loaded from local env files and disables billing, domain changes, publication, communication delivery, and bank execution.

The current checkout has no .env.test.local; no production or ordinary development database was queried by this work.
