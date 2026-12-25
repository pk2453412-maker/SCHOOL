# Parent transport tests

Website transport view and Android transport/hostel screen are present. The dashboard server can return assigned route status and an explicit unavailable state for live GPS.

- Source review confirms student-scoped allocation and active-trip location queries.
- Parent mobile route and dashboard source were discovered; no authenticated route assignment test ran.
- Simulated trip events, GPS staleness, ETA, offline updates, pickup/drop notifications and cross-portal driver workflow were not exercised.
- No real student/driver location was accessed or used.

Transport assignment, map rendering and simulated tracking are blocked by PostgreSQL/transport test infrastructure and browser/device runtime availability.
