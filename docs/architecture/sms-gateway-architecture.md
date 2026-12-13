# SMS & India DLT Gateway Architecture

- **Fail-Closed Default**: `SmsDltProvider` (`packages/communication/src/channels/sms/index.ts`) remains disabled (`CHANNEL_DISABLED`) until explicitly enabled with valid DLT Entity ID (`10–25` digits), registered Sender Header (`3–11` chars), and approved DLT Content Template IDs (`DLT_TEMPLATE_REQUIRED`).
- **Credential & Endpoint Protection**: Gateway API keys are stored only in `comm_credentials` as AES-256-GCM envelopes (`maskSecretValue` shown in admin settings), and outbound endpoints must pass HTTPS SSRF validation.
- **Zero Mock Live Sends**: No fake external SMS charges or real carrier dispatches occur unless an institution explicitly supplies approved gateway credentials and live delivery is enabled.
