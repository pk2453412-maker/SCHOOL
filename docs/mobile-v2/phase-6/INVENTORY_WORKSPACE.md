# Inventory workspace

Implemented in `apps/mobile/src/features/operations/inventory-desk.tsx`.

## Connected endpoints

- `GET /api/v1/school/inventory/balances`
- `POST /api/v1/school/inventory/stock-movements` (receipt)
- `GET /api/v1/school/inventory/items`
- `GET /api/v1/school/inventory/requests`
- `POST /api/v1/school/inventory/requests`
- `PATCH /api/v1/school/inventory/requests/{requestId}` (approve/reject)
- `GET /api/v1/school/inventory/movements`

## Behavior

- Stock tab uses authoritative balance quantities and item names; the existing UI contract test still passes.
- Item directory shows SKU/category/unit/reorder data.
- Receipt posts a real inbound stock movement for an item.
- Issue request posts requested quantity and purpose.
- Approve/reject updates request status through backend validation.
- Movement history lists recent stock records.

## Added in follow-up

- Transfers tab using `GET/POST /api/v1/school/inventory/transfers`, `PATCH .../{id}/decision` (approve/reject), `POST .../{id}/dispatch`, and `POST .../{id}/receive`, with permission-specific actions.

## Remaining

Stock adjustment, stocktake, asset assignment/return UI, item create/edit, and QR asset lookup.
