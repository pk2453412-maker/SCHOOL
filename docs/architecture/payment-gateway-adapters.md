# Payment Gateway Adapter Architecture (Phase 21)

## 1. Provider-Agnostic Interface (`@arclivo/finance/gateways`)

The `PaymentGatewayAdapter` contract abstracts provider differences across `RAZORPAY`, `CASHFREE`, and future approved Indian or international providers without coupling domain accounting or invoice allocation to provider SDK quirks:
- `createCheckoutOrder(CreateCheckoutOrderRequest)` -> Creates provider-hosted checkout order using server-calculated outstanding invoice balance (`amountMinor`, `currency`).
- `verifyWebhookSignature(rawBody, signature, secret)` -> Raw-body constant-time HMAC verification (`timingSafeEqual`).
- `parseWebhookEvent(rawBody)` -> Normalizes provider-specific event shapes (`payload.payment.entity` for Razorpay vs. `data.order` / `data.payment` for Cashfree v3) into canonical `VerifiedWebhookPayload`.

## 2. Merchant Isolation & Pooled-Account Prevention

- Each school configures its own `PaymentGatewayAccount` (`payment_gateway_accounts`) scoped by `schoolId` (`merchantAccountId`, `provider`, `mode: "SANDBOX" | "LIVE"`, `enabled`).
- Student fee payments never pool into an ArclivoLabs platform SaaS subscription account.

## 3. Hosted Checkout Only & Live Execution Gate

- All checkout sessions redirect or open provider-hosted checkout. No raw card PAN, CVV, expiry, UPI PIN, or netbanking credential fields exist in Prisma schemas, Zod validators, or API logs.
- `FINANCE_GATEWAY_ENABLED` in `packages/config/src/server-env.ts` defaults to `"false"`. Calling `createCheckoutOrder` with `mode: "LIVE"` raises `GatewayNotConfiguredError` (`403 LIVE_GATEWAY_DISABLED`) unless live credentials are explicitly approved and configured.
- Client-side browser success callbacks are strictly treated as UI status refreshes—invoices settle only upon server-side verified provider webhook or reconciled provider API state.
