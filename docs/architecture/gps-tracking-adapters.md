# GPS Tracking Adapters

No live GPS provider or device protocol is connected in Phase 24. The transport trip records currently come from authorized staff workflows; they do not represent authenticated telematics events.

Any future adapter must be optional and school-configured, authenticate device identity, verify signed or mutually authenticated events, reject duplicate/replayed and stale timestamps, rate-limit ingestion, and expose the source timestamp and freshness. Device credentials and precise location data must remain server-side, with a configurable retention period and minimum-necessary guardian/staff views. Provider activation, hardware purchases, paid map services, or claims of device compatibility require separate approval and integration testing.
