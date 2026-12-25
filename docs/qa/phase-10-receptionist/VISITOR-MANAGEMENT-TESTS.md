# Visitor management tests

| Workflow | Expected/current contract | Test evidence | Result |
|---|---|---|---|
| Walk-in check-in | Name, optional organization/phone/host, purpose, visitor count; idempotency key | Phase 09 visitor test and operations schema coverage | PASS (component/domain) |
| Duplicate active check-in | Existing active duplicate is blocked in Android flow | Phase 09 test 4 | PASS (component) |
| Currently inside / history | Android active/history views; server records persist status | Source inspection and component test | PARTIALLY VERIFIED |
| Checkout | Only CHECKED_IN visitors can check out; write is idempotent in service | Phase 09 test 4 and domain rule | PASS (component/domain) |
| Status/count updates and branch records | Database-backed comparison | Docker QA database unavailable | BLOCKED |
| Photo/ID/vehicle/accompanying visitor and entry duration | No fields in current front-office schema/form | Source/schema inspection | NOT IMPLEMENTED |

Visitor records use synthetic fixture data in tests. No live visitor records were created.

