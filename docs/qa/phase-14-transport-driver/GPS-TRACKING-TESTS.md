# GPS tracking tests

| Check                                 | Result                    | Evidence                                                                                         |
| ------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------ |
| School GPS feature flag               | SOURCE REVIEWED           | Server rejects ingestion while `TRANSPORT_DRIVER_GPS_ENABLED` is not `true`.                     |
| Foreground OS permission and services | SOURCE REVIEWED           | Native flow requests permission and handles denial/service-off state.                            |
| User consent and trip binding         | PASS (rule test)          | Sharing consent is tied to trip ID and workspace epoch.                                          |
| Fresh location acknowledgement        | PASS (rule test)          | Driver shell reports live only after successful send with unexpired response.                    |
| Stale/weak sample                     | SOURCE REVIEWED           | Accuracy over 150 m or sample older than 90 s is marked weak; server validates timestamp window. |
| Delayed departed trip                 | PASS (backend regression) | Server now accepts `IN_PROGRESS` and departed `DELAYED`.                                         |
| End/cancel termination                | SOURCE REVIEWED           | Stop clears consent and requests Android task stop; completion calls stop immediately.           |
| Parent/manager synchronization        | PARTIALLY VERIFIED        | Queries reviewed; no running portal integration test.                                            |
| Simulated or physical GPS             | NOT RUN                   | No simulated GPS was represented as real; no device/emulator available.                          |

Coordinates and real trip telemetry were not captured in QA evidence.
