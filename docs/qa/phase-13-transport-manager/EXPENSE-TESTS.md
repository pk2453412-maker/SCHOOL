# Transport expense tests

Expense screens, transport expense/fuel/maintenance records and APIs were discovered. Amounts are represented as minor units in dashboard summaries.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Fuel and maintenance expense source filtering | Include configured transport sources only | Source query found; no DB fixture comparison |
| Create/approve/reject expense | Follow current finance authorization | NOT TESTED end to end |
| Cross-portal accountant visibility | Same approved expense and amount | NOT TESTED — no synthetic portal records |
| Duplicate, rollback and currency precision | Preserve transaction integrity and currency | NOT TESTED with isolated PostgreSQL |

No real payment, refund or expense posting was performed.
