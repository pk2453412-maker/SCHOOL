# Phase 12 — Platform comparison

| Capability                      | Website                                | PWA                            | Android                                                                 | Phase status                                     |
| ------------------------------- | -------------------------------------- | ------------------------------ | ----------------------------------------------------------------------- | ------------------------------------------------ |
| Examination pages/navigation    | 32 pages discovered                    | Same responsive Next.js pages  | 28 role route files discovered                                          | Source-discovered; only unit/UI contracts run    |
| Creation and schedule           | Web forms and APIs                     | Same web forms and APIs        | Native planning and timetable screens                                   | Partially verified                               |
| Seating and invigilators        | Web pages and APIs                     | Same web pages and APIs        | Native hall and duty screens                                            | Partially verified                               |
| Question bank and papers        | Controller workspace                   | Same web workspace             | Dedicated routes/screens                                                | Not tested end to end                            |
| Attendance and marks            | Web pages and APIs                     | Same web pages and APIs        | Native attendance, marks and import screens                             | Partially verified by pure/service tests         |
| Results and report cards        | Web pages and APIs                     | Same web pages and APIs        | Native results and card screens                                         | Calculation/security tests pass; runtime blocked |
| Offline actions                 | Browser behavior not exercised         | Browser behavior not exercised | Code permits selected field drafts and blocks sensitive offline actions | Android contract test only                       |
| PDF preview, download and print | Not exercised with a logged-in browser | Not exercised                  | Not exercised on a device                                               | Blocked / not tested                             |

The codebase has parallel website and Android surfaces. A matching route or screen name is not evidence of feature parity. Website/PWA interactive parity, Android device behavior and cross-portal synchronization need authenticated synthetic school records and browser/device runtime access.
