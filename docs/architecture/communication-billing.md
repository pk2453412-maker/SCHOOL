# Communication Cost, Budgets & Rate Limiting Architecture

- **Integer Minor-Unit Precision**: `CommunicationBudget`, `CommunicationUsage`, and `CommunicationCostRecord` (`comm_budgets`, `comm_usage_counters`, `comm_cost_records`) compute spend exclusively in `BigInt` minor units (`paise`) — zero JavaScript floating-point arithmetic.
- **Transactional Budget Reservation**: `tryReserveCommunicationBudget` verifies monthly caps and daily sending quotas inside database transactions before external dispatch (`BUDGET_EXHAUSTED` rejection on cap exhaustion, while approved `EMERGENCY` priority broadcasts retain bypass logging).
- **Acceptance vs Confirmed Cost**: `CommunicationCostRecord` distinguishes `SIMULATED`, `ESTIMATED`, and provider-confirmed actual charges.
