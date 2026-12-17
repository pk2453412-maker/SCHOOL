# Vitest setup

The repository's existing Vitest configurations were retained. Root vitest.config.ts now also includes tests/qa/**/*.test.ts; the new safety/discovery tests run in the existing Node/Vite setup.

Baseline before QA changes:

- pnpm test: 101 workspace test files passed and 19 skipped; 455 tests passed and 31 skipped.
- The mobile suite then passed 6 files and 20 tests.
- Total baseline: 475 passed, 50 skipped.

The baseline command exited 0. Vite printed a config-loader warning. Database tests use explicit test-only URLs and remain skipped when those are absent.

The database test configuration is not run with ordinary development environment variables. pnpm qa:database checks the isolated database marker and runtime role before passing the dedicated QA URLs to Vitest.
