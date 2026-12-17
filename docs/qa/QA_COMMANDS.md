# QA commands

Run from the repository root.

| Command                                    | Behavior                                                                                                                                                                                             |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pnpm qa:setup                              | Start isolated QA PostgreSQL/Redis, verify the database marker, apply repository migrations, verify storage/browser prerequisites. Stops at fixture/account prerequisites when they are unavailable. |
| pnpm qa:seed                               | Guarded fixture entry point. Currently blocked because no approved idempotent QA fixture builder exists.                                                                                             |
| pnpm qa:discover                           | Generate App Router, test, feature, role, and permission inventories from source.                                                                                                                    |
| pnpm qa:browser-check                      | Run an in-memory Playwright/Chrome self-check with no application/database access.                                                                                                                   |
| pnpm qa:unit                               | Run root Vitest and the mobile Vitest suite.                                                                                                                                                         |
| pnpm qa:api                                | Run existing server-side Vitest files.                                                                                                                                                               |
| pnpm qa:security                           | Run the existing security Vitest configuration.                                                                                                                                                      |
| pnpm qa:database                           | Verify QA marker and restricted login, then run the database Vitest configuration. Blocks if QA infrastructure is absent or ambiguous.                                                               |
| pnpm qa:smoke                              | Verify QA environment, start the QA web app, and run the public homepage Playwright smoke.                                                                                                           |
| pnpm qa:roles -- --role SUPER_ADMIN        | Validate a source role key. Browser login is blocked until the QA account and linked fixture exist.                                                                                                  |
| pnpm qa:module -- --module website-builder | Run mapped Vitest files for a module; reports blocked when no executable tests map to it.                                                                                                            |
| pnpm qa:modules                            | Run all mapped Vitest files across the curated module registry in a single report. Database-dependent tests remain gated by the isolated QA environment.                                             |
| pnpm qa:regression                         | Run registered regression mappings; currently blocked because the registry is empty.                                                                                                                 |
| pnpm qa:all                                | Run independent configured suites in sequence, continue after failures, write unified reports, and return nonzero for failed or blocked suites.                                                      |
| pnpm qa:report                             | Print the latest run summary.                                                                                                                                                                        |
| pnpm qa:report:rebuild -- --run RUN_ID     | Reaggregate saved Vitest JSON without rerunning tests. The source run remains unchanged.                                                                                                             |
| pnpm qa:report:open                        | Open the latest Playwright HTML report.                                                                                                                                                              |
| pnpm qa:reset                              | Requires explicit reset confirmation and the live database marker; resets only the isolated QA database schema.                                                                                      |

Database and browser mutation commands load .env.test.local. Do not put normal .env database URLs into the QA variables.
