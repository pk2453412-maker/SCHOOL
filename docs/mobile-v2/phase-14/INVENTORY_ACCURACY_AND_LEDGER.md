# Phase 14 Inventory Calculation, Ledger & Valuation Verification

All inventory quantities and financial values are computed with exact integer BigInt milli/minor arithmetic in `packages/operations/src/inventory/index.ts` and `packages/operations/src/inventory/inventory-phase14.ts`.

## Mandatory Numerical Scenarios Verified (`packages/operations/tests/inventory-phase14.test.ts`)
- **TEST A (Stock Balance):** `100` opening + `50` receipt - `30` issue + `10` return = **`130`** units.
- **TEST B (Partial & Damaged Returns):** `20` issued - `8` good return = **`12`** outstanding; `6` good + `2` damaged isolates damaged units cleanly without adding them to available stock; over-return blocked.
- **TEST C (Stock Reservation):** `100` eligible on-hand - `25` reserved = **`75`** available; damaged, quarantined, and expired quantities excluded cleanly.
- **TEST D (Transfer Conservation):** `100` source + `20` dest, transfer `30` -> `70` source + `30` in-transit + `20` dest (`120` school total) -> `70` source + `0` in-transit + `50` dest (`120` school total).
- **TEST E (Unit Conversion):** `1 Box = 10 Pieces`, `5` boxes received (`50`) - `12` pieces issued = **`38`** pieces; serialized assets forbid fractional quantities.
- **TEST F (Weighted Average Cost):** `10 @ 100` + `10 @ 120` = **`110`** per unit with minor currency rounding.
- **TEST G (Concurrent Stock Issue):** Request A (`8`) + Request B (`7`) against `10` available grants `8` to A and rejects B with `REJECTED_INSUFFICIENT_STOCK` (`2` remaining, zero negative stock).
- **3-Way Reconciliation & FEFO Batching:** Invoice billed quantity capped at GRN accepted quantity; FEFO excludes expired & quarantined lots automatically.
