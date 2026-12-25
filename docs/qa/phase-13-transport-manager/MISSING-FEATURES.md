# Phase 13 — Missing and unverified features

“Not confirmed” means source or runtime evidence was insufficient; it is not a claim that the feature is absent.

| Item | Status | Evidence / next verification |
| --- | --- | --- |
| Independent PWA feature implementation | NOT APPLICABLE | PWA shares the web route tree. Test install, offline and browser behavior separately. |
| Android live GPS from physical device | BLOCKED | No device/emulator or authorized synthetic school session was available. |
| External GPS hardware protocol/provider | NOT CONFIRMED | Signed telemetry endpoint exists and requires a configured device reference; no certified hardware provider was available. |
| Road-network route geometry and ETA | NOT TESTED | Requires a configured map/routing provider and synthetic coordinates. Straight-line estimates must not be described as road navigation. |
| Authenticated vehicle, route, allocation and trip CRUD | NOT TESTED end to end | Requires isolated PostgreSQL fixtures and authorized portal account. |
| Vehicle document preview/download/renewal | NOT TESTED end to end | APIs/screens exist; no synthetic test-only document runtime was available. |
| Driver and conductor HR synchronization | NOT TESTED end to end | Requires HR and Transport test accounts plus synthetic employee records. |
| Parent/student/driver cross-portal synchronization | NOT TESTED end to end | Requires authorized synthetic accounts across portals. |
| Financial reconciliation against database records | NOT TESTED | No isolated fixture set; no real payment or finance mutation was performed. |
| PWA offline and Android background/resume behavior | NOT TESTED | Requires browser install and Android emulator/device. |
| Visual before/after screenshots | BLOCKED | No authenticated browser or Android session. Empty screenshot folders document this limit. |
| Complete button/form/action count | NOT MEASURED | Controls vary by permissions and record state; source inventory is not a control-level runtime audit. |

No dummy operational behavior or unsupported third-party integration was added. Remaining gaps are runtime verification dependencies; this report does not claim full platform parity.
