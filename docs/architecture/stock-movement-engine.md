# Stock Movement Engine

`InventoryMovement` is the authoritative append-only quantity ledger. `InventoryBalance` is a transactionally maintained projection keyed by school, item, warehouse, and batch. Each movement stores signed integer milli-quantity, unit, source reference, actor, branch, and a unique tenant idempotency key.

Posting validates active item and warehouse scope, unit and batch tracking, expiry rules, movement type, reservations, and branch permission. The service locks the warehouse and balance, compares ledger sum with cached quantity, rejects a negative result, inserts one movement, updates the projection, and writes an audit event in the same transaction. Transfer dispatch and receipt are two balanced legs with explicit state, so stock in transit is visible and not available at the destination before receipt. Procurement accepted quantities also post through this function.

Stocktakes snapshot balances, require every listed line to be counted, and require a different user to approve. Approval checks for changed/new balance keys and ledger drift before appending adjustment movements. No live PostgreSQL concurrency run has been made in this workspace; the restricted-role integration test remains required.
