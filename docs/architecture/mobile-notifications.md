# Mobile Push Notification Architecture

## Device Registration & Delivery Lifecycle
- **Models (`packages/database/prisma/schema.prisma`)**: Reuses and extends `MobileDeviceRegistration` (`membershipId`, `deviceKeyId`, `provider`, `deviceName`, `appVersion`, `osVersion`) paired with `MobilePushDeliveryAttempt` (`QUEUED` | `SENT` | `FAILED` | `TOKEN_INVALID` | `SUPPRESSED` | `SKIPPED`).
- **Registration Endpoints**:
  - `POST /api/v1/mobile/devices/register`: Registers app/OS telemetry against the verified `AuthDevice` / session.
  - `POST /api/v1/mobile/push/register`: Binds an authenticated user + device key (`OPPO/FCM/APNS/EXPO_PUSH`) only inside a verified school transaction (`MobileDeviceRegistration`). Never accepts unauthenticated browser/client-supplied arbitrary `userId`.
  - `POST /api/v1/mobile/push/unregister` & `POST /api/v1/mobile/devices/revoke`: Marks push tokens inactive on sign-out or session revocation.
- **Lock-Screen Privacy**: Push notifications must carry minimal non-sensitive previews without marks, payroll figures, private student details, or full ledger amounts. Tapping a notification opens `/(shared)/notifications` or a validated route and re-fetches authorized data from PostgreSQL.
- **External Push Status**: `packages/communication/src/channels/mobile-push/index.ts` remains fail-closed until live FCM/APNs/Expo Push server credentials are supplied in the deployment environment.
