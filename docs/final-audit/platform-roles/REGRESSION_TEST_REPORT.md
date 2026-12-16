# Regression test report

| Command | Result |
|---|---|
| Focused policy evaluator test | 1 file and 16 tests passed |
| Dedicated security suite | 5 files and 30 tests passed |
| Dedicated database suite | 7 files and 34 tests passed, with 19 files and 30 tests skipped for missing dedicated test database URLs |
| Full workspace test | 94 files and 431 tests passed, with 19 files and 30 tests skipped |
| Mobile test suite | 6 files and 20 tests passed |
| Permissions TypeScript check | Passed with an 8 GB Node heap |
| Web TypeScript check | Passed |

The first package-filtered permissions test command found no tests because the shared Vitest include paths are rooted at the repository. The root focused test command was used and passed. The first permissions typecheck attempt ran out of the default Node heap. Re-running with an 8 GB heap passed.

Vite emitted a configuration-loader compatibility warning during the suites. The warning did not fail the tests.
