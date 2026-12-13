# QR Challenge & Hardware Device Adapter Security

- **Signed Short-Lived QR Tokens**: `createSignedQrChallenge` embeds only `{ schoolId, branchId, sessionId, targetKind, expUnix, nonce }` signed via HMAC-SHA256 — zero passwords, student PII, or auth session cookies ever appear inside QR payloads.
- **Strict QR Validation**: `verifyAndRecordQrScan` enforces signature equality (`timingSafeEqual`), matching `schoolId`, session existence, unrevoked flag (`isRevoked`), expiration (`410 QR_EXPIRED`), nonce SHA-256 match, and unique `(schoolId, qrSessionId, entityId)` scan deduplication.
- **Device Key Authentication**: Physical/simulated gateway API requests hit `/api/v1/attendance-devices/events` carrying `x-school-id`, `x-device-code`, and `x-device-api-key`. Keys are hashed via SHA-256 and verified using `timingSafeEqual`; revoked devices fail immediately with `403 DEVICE_REVOKED`.
- **Production Simulator Guard**: `SimulatedDevAttendanceDeviceAdapter` and simulated device registrations are explicitly labeled non-hardware and throw `403 SIMULATED_DEVICE_PRODUCTION_BLOCKED` whenever `NODE_ENV === "production"`.
