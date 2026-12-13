# Razorpay configuration status

## Current status

Razorpay processing is not implemented. There is no Orders API client, Checkout
UI, payment verification endpoint, webhook inbox, or refund integration. The
Razorpay helpers currently verify signatures only. Do not configure production
credentials or initiate charges.

The `.env.example` values keep the gateway and recurring payments disabled and
leave all credentials blank. These variables are documentation placeholders;
no payment route consumes them yet.

## Safe future test setup

When payment endpoints are implemented:

1. Create a Razorpay account and use its test mode only.
2. Store the key secret and webhook secret in the VPS server-side secret
   manager. Never commit them or expose them to browser bundles.
3. Configure the test key ID, key secret, and webhook secret in the server
   environment. Use a separate webhook endpoint secret and test provider
   account from any eventual production setup.
4. Configure the webhook endpoint to preserve the original raw request body.
   Verify signatures before parsing and deduplicate by Razorpay's event ID.
5. Test order/payment amount, currency, captured state, retry, duplicate,
   out-of-order, and reconciliation behavior without live transactions.
6. Enable recurring payments only after provider capability, customer consent,
   authorization, lifecycle handling, and test evidence are approved.

An API key ID is not proof of payment. Never treat a browser Checkout callback
or an authorized-but-uncaptured payment as collected funds.

## Before production

Obtain business approval for merchant profile, tax registration, supplier
details, invoice wording, refund and dispute policies, and production payment
authorization. Have GST treatment reviewed by the business's accountant or tax
professional. Verify restricted PostgreSQL runtime credentials, RLS, webhook
signature handling, payment idempotency, reconciliation, and security tests
before enabling any live flow.
