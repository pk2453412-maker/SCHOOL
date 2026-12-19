# Cross-Role Integration Report — Phase 5

| Journey | Participating roles | Result | Reason |
| --- | --- | --- | --- |
| Parent selects child and reads academic data | Parent | PARTIALLY_TESTED | Child selector, cache cleanup and result mapping have local tests; no database-backed Parent session. |
| Teacher attendance | Teacher | PARTIALLY_TESTED | Draft-persist-before-submit gate is regression tested; no API/database write. |
| Homework publication and student submission | Teacher → Student → Parent | BLOCKED | Requires an isolated school, linked fictional accounts and worker/storage verification. |
| Marks entry and published result | Teacher → reviewer → Parent | BLOCKED | Requires isolated exam records and policy-approved marks/reviewer accounts. |
| Fee ledger/payment/receipt | Parent → payment provider | BLOCKED | No payment sandbox or isolated financial fixture was confirmed. |
| PTM request and response | Parent ↔ Teacher | BLOCKED | No linked accounts/test communication provider. |

Completed connected multi-role end-to-end workflows: **0**. No fixture insertion or fabricated API response is counted as integration evidence.
