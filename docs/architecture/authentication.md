# Authentication and identity architecture

Phase 4 introduces a centralized identity service for every platform and school
identity. It is separate from RBAC: successful authentication does not grant
permissions or school access.

## Identity records

The Prisma schema contains:

- `User` with normalized email/phone login identifiers and account lifecycle
- `AuthCredential` with Argon2id password hashes and lock/reset state
- `SchoolMembership` for school-scoped identity classifications
- `BranchMembership` for tenant-safe branch assignments
- `PlatformMembership` for explicitly provisioned privileged/non-school roles
- `AuthSession` for revocable web/mobile sessions and refresh rotation
- `AuthDevice` for device metadata
- `AuthChallenge` for short-lived TOTP/recovery challenges
- `AuthVerification` for email/phone/password verification tokens
- `TwoFactorMethod` for encrypted TOTP secrets and hashed backup codes

All UUIDs and composite foreign keys are tenant-safe. School A membership
cannot reference School B branches.

## Login flow

The server resolves school context from a school code or active verified domain
registry entry, checks login throttles, resolves the user and membership, verifies
the Argon2id credential, and validates account, credential, membership, and
school status before creating a session.

Authentication failures return a generic response. Recovery responses are
indistinguishable for known and unknown accounts. The login UI is never given
role or permission values.

Platform users require an enabled TOTP method; school users also require TOTP
when it is enabled for their account. Challenged sessions are not authenticated
until the TOTP or recovery code is accepted.

## Sessions

Raw session and refresh tokens are cryptographically random and only SHA-256
hashes are stored. Web cookies are HttpOnly, host-only, and secure in production.
Idle and absolute lifetimes are configurable. Refresh rotates the refresh and
session tokens. Logout, password change, password reset, and branch-context
changes revoke affected sessions.

The `arclivo_auth` login is a separate non-superuser, non-`BYPASSRLS` role for
server-only identity resolution and challenge operations. The normal app role
uses tenant context for ERP operations and has no access to password hashes.
Successful authentication and TOTP challenges create append-only audit events
without storing passwords, tokens, or unrelated identity attributes.

## Remaining Phase 4 integrations

Email and SMS delivery, real TOTP enrollment UI, account invitation delivery,
parent-child linking, and mobile application screens are operational integrations
not implemented here. OAuth providers and complete role/permission assignment
remain outside authentication.
