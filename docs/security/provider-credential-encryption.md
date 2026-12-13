# Provider Credential Encryption & Secret Management

- **AES-256-GCM Envelopes**: `encryptCommunicationSecret` (`packages/communication/src/crypto/index.ts`) encrypts Meta WhatsApp Access Tokens, Meta App Secrets, Verify Tokens, SMTP Passwords, and SMS DLT API keys with random 12-byte IVs and authentication tags (`v1:<iv>:<tag>:<ciphertext>`).
- **Masked Read Surface**: UI and REST endpoints inspect `CommunicationCredential.maskedHint` (`EAA****2345`), rotation timestamps, and key versions — plaintext credentials are never serialized back to browsers or worker queues.
- **Production Key Enforcement**: `resolveCommunicationEncryptionSecret` requires >= 16 characters from `COMMUNICATION_ENCRYPTION_KEY` (or `AUTH_SECRET`) in production.
