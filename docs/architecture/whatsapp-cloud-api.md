# Official Meta WhatsApp Business Cloud API Architecture

- **Provider Adapter**: `MetaWhatsAppProvider` in `packages/communication/src/channels/whatsapp/index.ts` implements official Meta Graph API v21.0 messaging (`graph.facebook.com`) protected by an explicit SSRF outbound host allowlist and AES-256-GCM encrypted credentials (`comm_credentials`).
- **24-Hour Customer Service Window**: `evaluateWhatsAppWindow` tracks verified incoming webhook timestamps (`window_expires_at`). Free-form replies are allowed strictly inside the 24h window (`WA_24H_WINDOW_CLOSED` failure outside the window); approved templates (`MessageTemplateStatus = APPROVED`) are mandatory outside the window.
- **Account Isolation**: Every `CommunicationProviderAccount` binds `(school_id, provider, phone_number_id)` uniquely so two schools cannot claim the same phone number ID.
- **Current Runtime State**: Live external sends stay disabled (`COMMUNICATION_LIVE_DELIVERY_ENABLED="false"`) until an institution connects verified Meta System User credentials and enables live delivery. Sandbox simulation validates payloads, 24h windows, and templates locally.
