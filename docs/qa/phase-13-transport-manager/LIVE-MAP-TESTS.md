# Live map tests

Website/PWA dashboard sections and Android `live-map` use shared vehicle freshness states. No real student or driver location was collected.

| Case | Expected | Actual / status |
| --- | --- | --- |
| Per-vehicle latest telemetry selection | The most recent recorded ping for each authorized visible vehicle is used | PASS — Phase 13 helper regression |
| In-progress trip with GPS offline | Marker must not look live | PASS — mobile regression, gray marker |
| Fresh signed ping | Classify with timestamp/expiry | Domain/service tests PASS |
| Map tiles, gestures, route geometry, ETA and reconnect | Render configured provider data correctly | NOT TESTED — no authenticated runtime/provider |
| Physical-device background tracking | Use only authorized permission and display real update time | BLOCKED — no Android device/emulator |

No screenshot or simulated coordinate was presented as a real vehicle location.
