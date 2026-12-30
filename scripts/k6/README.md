# Arclivo isolated QA load tests

`run-qa-performance.ps1` refuses every target except `http://127.0.0.1:3001` backed by the verified `arclivo_qa` database and QA Redis DB 15. It loads fictional account values from the existing QA fixture files without writing them to reports or logs. The performance loop uses authenticated read-only dashboards, `/api/auth/me`, and the public home route. It revokes the QA sessions created for the run afterward. It does not submit attendance, payments, publishing, or other business writes.

Run from PowerShell in the repository root. k6 is installed by winget under `C:\Program Files\k6`.

```powershell
.\scripts\k6\run-qa-performance.ps1 -Profile smoke
.\scripts\k6\run-qa-performance.ps1 -Profile load -Vus 5 -Duration 1m
.\scripts\k6\run-qa-performance.ps1 -Profile load -Vus 10 -Duration 1m
.\scripts\k6\run-qa-performance.ps1 -Profile load -Vus 20 -Duration 1m
.\scripts\k6\run-qa-performance.ps1 -Profile stress -Vus 30 -Duration 1m
.\scripts\k6\run-qa-performance.ps1 -Profile spike -Vus 40
.\scripts\k6\run-qa-performance.ps1 -Profile endurance -Vus 5 -Duration 10m
```

The runner enforces the passed-run gate between stages. Smoke starts at 5 VUs. `load` can run 5, 10, and 20 VUs in order; `stress` requires the 20-VU run to pass, `spike` requires stress to pass and ramps from 5 to 40 VUs, and `endurance` requires the 5-VU load run to pass.

Each run writes a k6 JSON summary, run metadata, two-second host/web and Docker CPU/RAM/network samples, and read-only PostgreSQL utilization samples under the Codex outputs `k6-runs` folder. Thresholds are less than 1% failed HTTP requests, more than 99% checks, HTTP p95 under 2.5 seconds/p99 under 5 seconds, ERP read p95 under 2 seconds, and login p95 under 4 seconds.

The checked-in fixture files define 26 canonical school role identities (Class Teacher and Front Office Staff reuse the existing Teacher and Employee QA fixtures) and six platform demo account profiles. In the current isolated database, all 26 school identities and one Super Admin identity are provisioned. The Super Admin identity also has a Platform Admin assignment. Five separate platform account profiles (Platform Admin, Sales Executive, Support Executive, Billing Manager, and Website Designer) are not provisioned; the runner records these as untested instead of inventing credentials. The seeded cases exercise authentication and read-only landing dashboards/pages. They do not constitute load coverage for every route or write workflow. The report must state local hardware, build mode, tested VUs, thresholds, observed bottlenecks, and any role/endpoint that could not authenticate or return 200.
