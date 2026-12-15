# Authentication and identity foundation

This package provides server-only password, session, school discovery,
membership, verification, recovery, invitation, and TOTP foundations for
Phase 4.

- Passwords use maintained `@node-rs/argon2` Argon2id parameters.
- Session and refresh tokens are cryptographically random; only SHA-256 hashes
  are stored in PostgreSQL.
- Web secrets are placed in HttpOnly, host-only, secure-production cookies.
- Privileged platform login requires an enabled TOTP and a short-lived
  challenge; TOTP secrets are stored as encrypted JWE tokens. Local development
  can enable a Resend email-code fallback for platform sign-in with
  `AUTH_EMAIL_OTP_ENABLED=true`. This fallback is disabled outside development.
- School membership and branch membership must be verified from PostgreSQL.
- The app role never receives browser-supplied roles or permissions.
- Redis is used for login throttling with a bounded in-memory fallback.

General school email/SMS delivery, OAuth providers, and mobile application
screen/API product flows remain outside this phase.
