# Phase 16 — Barcode, QR, and Document Tests

## 1. Automated Verification Executed

1. **Barcode Format & Opaque QR Token Verification (`packages/operations/tests/inventory-phase14.test.ts` & `phase14-e2e-workflows.test.tsx`)**
   - Verified `validateInventoryBarcode("STN-CHALK-01")` passes cleanly and `buildOpaqueInventoryQrPayload({ entityKind: "ITEM", code: "STN-CHALK-01" })` yields opaque `INV:STN-CHALK-01` (excluding vendor pricing and personal data). (**PASS**)
2. **Mobile Scanner & Verification Endpoint Integration (`InventoryScanner.tsx` & `InventoryScanFlowScreen.tsx`)**
   - Verified scanner dispatches `POST /api/v1/school/mobile/verify-qr` (via `MOBILE_ENDPOINTS.verifyQr`), differentiates `ITEM_FOUND`, `ASSET_FOUND`, `LOCATION_FOUND`, `INVALID_BARCODE`, `ALREADY_SCANNED`, and `NETWORK_UNAVAILABLE`, and requires explicit user confirmation before posting stock inward (`PURCHASE_RECEIPT`) or outward (`ADJUSTMENT_OUT`).
3. **Physical Camera & Printer Status:** Hardware camera barcode capture and thermal label printing are `NOT TESTED` / `BLOCKED` (`adb` and physical Android scanner/printer unavailable in QA host).
