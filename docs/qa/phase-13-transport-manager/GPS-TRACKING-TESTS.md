# GPS tracking tests

The repository supports authorized driver-phone sharing and an external signed telemetry endpoint. The latter requires a server secret plus a unique `gpsDeviceRef` configured on the target vehicle.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Signed ping from the vehicle’s configured device | Accept and record event | PASS — service test with synthetic signature |
| Valid signature from a different device | Reject with `GPS_DEVICE_MISMATCH` | PASS — service regression |
| Reuse tracker reference for a second vehicle | Reject with `GPS_DEVICE_IN_USE` | PASS — service regression |
| Expired/stale event | Do not claim current live position | PASS — domain freshness tests and mobile marker regression |
| Latest ping for each vehicle | Select per visible vehicle, not one truncated fleet window | PASS — Phase 13 helper regression |
| Physical GPS and provider hardware | Confirm actual location, timestamp and provider protocol | BLOCKED — no physical device/provider credentials |

Synthetic signed-ping tests are not proof of physical GPS accuracy, background behavior, network recovery, or parent tracking.
