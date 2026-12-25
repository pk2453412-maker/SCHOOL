# Parent payment tests

## Automated evidence

- Android Parent workflow test uses a sandbox-shaped checkout response and verifies navigation to the payment-return screen with the order ID and sandbox marker.
- Fee permission denial is checked before making a ledger request.
- Web fee component displays only verified receipts and provides ledger refresh after provider confirmation; the focused Parent web suite passed 18/18 tests.
- No real transaction, refund or production payment was initiated.

## Blocked verification

Razorpay/Cashfree sandbox credentials and gateway callbacks were not exercised. Successful, failed, cancelled, pending, duplicate-submit, delayed-confirmation, background/resume and refund settlement states were not checked against PostgreSQL. Receipt PDF fields and payment report reconciliation remain unverified.

The automated checkout test proves navigation from a mocked sandbox response only; it is not evidence of a successful charge or provider integration.
