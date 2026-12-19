# Parent Payment Workflow — Phase 5

Current implemented flow: authorized child ledger → select invoice → create checkout order with idempotency key → open the configured provider URL → ask the backend to verify the returned order → refresh the ledger and show payment status. Amount and final status are server-authoritative; this client does not mark an invoice paid from browser return alone.

| Scenario | Expected handling | Phase 5 evidence |
| --- | --- | --- |
| No fee permission / no linked child | Hide or block ledger access | Source guards via child access flag; not live-tested |
| Provider not configured | Show “online payment is not enabled” | Source path reviewed |
| Checkout creation | Server creates order from invoice and selected child | Not executed; no QA payment provider configured |
| Provider return | Backend verifies order/provider state | Not executed |
| Receipt and balance | Read refreshed ledger / authorized receipt | Not verified against isolated records |
| Duplicate, failed, partial payment | Backend idempotency and ledger policy decide outcome | Not tested |

Status: **BLOCKED for workflow acceptance**. No payment checkout, capture, refund, or payment verification request was made. Production/school records and external providers were not contacted.
