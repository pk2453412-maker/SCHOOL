# Owner testing guide

Run pnpm qa:discover, pnpm qa:modules, pnpm qa:api, pnpm qa:security, pnpm qa:regression, and pnpm qa:all for configured local suites. Regenerate the Phase 2 evidence with `pnpm qa:phase2-report -- --run <module-run-id> --all-run <full-run-id> --api-run <api-run-id> --security-run <security-run-id> --regression-run <regression-run-id>`. Role/database/app commands remain blocked until the dedicated QA infrastructure and approved fixtures exist.
