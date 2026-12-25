# Transport fee tests

Transport dashboard reads transport-category invoice items and reports billed/outstanding minor-unit totals. The Transport API exposes fees read-only; payment collection is owned by authorized finance workflows.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Read transport-category invoices for selected allocations | Restrict by student IDs and visible branch | PASS — query review |
| Billed/outstanding totals | Match invoice status and minor-unit amounts | Calculation code inspected; synthetic DB reconciliation NOT TESTED |
| Transport Manager payment mutation | Not exposed by read-only transport fee workflow | PASS — existing backend permission regression |
| Parent payment and balance update | Use existing sandbox finance path only | NOT TESTED; no payment was made |

No fee was assigned, collected, refunded or posted during this phase.
