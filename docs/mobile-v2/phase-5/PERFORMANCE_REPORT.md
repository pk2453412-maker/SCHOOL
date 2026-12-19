# Performance Report — Phase 5

| Measurement | Result |
| --- | --- |
| Android Expo export | PASS; 3,254 modules bundled in 63,991 ms on final export; initial cold export was 241,347 ms |
| Hermes Android entry | 6.8 MB at `C:\Users\pk245\AppData\Local\Temp\arclivo-mobile-phase5-android-export\_expo\static\js\android\entry-b376a182954687494bfccc870876acb8.hbc` |
| Final unit suite | 69 tests passed in 123.97 seconds (latest single-worker full run); another warm run completed in 34.90 seconds |
| Child switching | Previous child reads are canceled and cache removed; unit tests cover behavior |
| Runtime startup, memory, frame rate, request latency | Not measured on a physical device |

The export is a JavaScript bundle, not a signed APK or store build. The long cold Metro duration was not treated as an end-user startup measurement.
