# Database and configuration

## Latest setup attempt

`pnpm qa:setup` validated the configured isolated environment then attempted only the dedicated `arclivo-qa` PostgreSQL and Redis Compose service start. The Docker CLI could not connect to the Docker Desktop Engine. The run was marked 0 passed, 0 failed, and 1 blocked. It stopped before migration and seeding. The configured local QA PostgreSQL port also did not accept a TCP connection. No production database was contacted or mutated.

The web workspace dependencies were relinked offline with a frozen lockfile. No package manifest or lockfile changed. The mobile full suite passed after its missing `qrcode` workspace link was restored.

The guarded `pnpm qa:mobile:integration --library-desk-only` stopped at the same identity check with PostgreSQL `ECONNREFUSED`, before authentication or fixture setup. `pnpm --filter @arclivo/database validate` passed using a disposable placeholder URL. Prisma did not connect to a database. It reported `SetNull` referential-action warnings for required referenced fields.

QA used `arclivo_qa` on loopback port 55433 and Redis on the dedicated QA service. The setup script verified the database identity, restricted runtime and routing marker before migrations. It applied the new library history reader without resetting fixture data.

Deploy the additive migration through the existing controlled process only after release authorization. Reverify privileges with the restricted application account. The function grants access to the two scoped library action histories and does not grant general audit table reads.
