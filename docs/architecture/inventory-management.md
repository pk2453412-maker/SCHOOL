# Inventory Management

Inventory consists of categories, items, warehouses, storage locations, optional batches, cached balances, immutable movements, reservations, transfer requests, issue requests, stocktakes, and reorder rules. Quantities are stored as integer thousandths; APIs validate decimal input to at most three places. Financial amounts use integer minor units where present.

The staff portal and `/api/v1/school/inventory` routes support item/warehouse/batch setup, ledger and balance views, transfers, request/approval/partial issue, stocktake counts and separate approval, and reorder thresholds. A movement checks the item/warehouse/branch, unit, batch and expiry, verifies the ledger against the cached balance, locks the warehouse/balance, and prevents negative available stock after reservations. Procurement goods receipts call the same transaction posting function.

The portal also provides an authorized, bounded 30-day expiring-batch report, and `/api/v1/school/inventory/reports/expiring` accepts a bounded 1–180 day horizon. The ledger does not currently provide stock valuation, cost layers, supplier returns, general exports, or a full low-stock notification job. Dashboard reorder alerts are based on configured rules. `EXPIRED` write-off requires an expired tracked batch. See [stock movement engine](stock-movement-engine.md).
