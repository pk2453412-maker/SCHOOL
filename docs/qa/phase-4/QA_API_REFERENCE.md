# QA API reference

All routes below require a verified platform session and `platform.qa.view`; writes additionally require `platform.qa.manage`. Responses use `{ data, error }` except binary artifact and report responses. Lists are paginated with bounded page sizes.

| Method and route | Purpose |
| --- | --- |
| `GET /api/platform/qa/dashboard` | Real run, result, coverage, issue, environment, and release summary |
| `GET /api/platform/qa/profiles` | Fixed approved profiles |
| `GET, POST /api/platform/qa/runs` | Paginated history; queue a validated run |
| `GET /api/platform/qa/runs/:runId` | Bounded sanitized run detail, events, results, artifact IDs |
| `GET /api/platform/qa/runs/:runId/status` | Small live status projection |
| `GET /api/platform/qa/runs/:runId/events?after=N` | Up to 100 persisted events after sequence N |
| `GET /api/platform/qa/runs/compare?before=:id&after=:id` | Compare bounded stable test results and revision metadata |
| `POST /api/platform/qa/runs/:runId/cancel` | Cancel queued run or request active cancellation |
| `POST /api/platform/qa/runs/:runId/retry` | Create a linked retry, capped at two retries |
| `GET /api/platform/qa/results` | Paginated sanitized results with run/status/type filters |
| `GET /api/platform/qa/coverage` | Role, module, route, and code coverage observations |
| `GET, POST /api/platform/qa/bugs` | Search/list and create deduplicated findings |
| `PATCH /api/platform/qa/bugs/:bugId` | Workflow transitions and evidence-gated resolution |
| `POST /api/platform/qa/bugs/:bugId/verify` | Persist linked test verification and resolve, reopen, or retain an inconclusive state |
| `POST /api/platform/qa/bugs/:bugId/prompt` | Generate sanitized text for human review |
| `GET /api/platform/qa/artifacts/:artifactId` | Integrity-checked PDF/PNG preview via controlled ID |
| `GET, POST /api/platform/qa/releases` | Read readiness/history and save a report |
| `GET /api/platform/qa/reports?type=summary` | Download bounded JSON report |

No route accepts a command, arbitrary test path, target URL, artifact filesystem path, credential, or arbitrary executable argument. Full search/filter and historical comparison APIs remain future work.
