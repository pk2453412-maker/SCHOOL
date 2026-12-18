# Manual verification checklist

The Control Center page is `/admin/qa/manual-verification`. Ten checks are stored against the exact current revision (or `unknown` when the build has no revision). Each item starts pending. A human must explicitly confirm verification and provide at least 20 characters of sanitized evidence before it can become verified. Updates are audited. Evidence for one build does not verify another.

| Item                          | Required environment                        | Evidence expected                                           |
| ----------------------------- | ------------------------------------------- | ----------------------------------------------------------- |
| Real Android installation     | Disposable QA Android device                | Device, build, install result, redacted screenshot/artifact |
| iPhone Safari PWA install     | Real iPhone/Safari                          | iOS, browser, fictional school, install result              |
| Physical ID card printing     | QA printer and synthetic records            | Printer/stock/scale and alignment review                    |
| Physical certificate printing | QA printer and synthetic records            | Paper, scaling, margins and page breaks                     |
| Payment provider              | Authorized sandbox only                     | Sandbox reference and reversal/refund result                |
| Notification delivery         | Mock/approved sandbox                       | Sanitized result and sandbox ID; no real recipient          |
| Domain and SSL review         | Authorized staging domain                   | Hostname, certificate, ownership and review notes           |
| Backup and recovery           | Disposable QA database and synthetic backup | Hash, restore target, migrations and integrity results      |
| Fictional school onboarding   | Isolated QA tenant                          | Synthetic school/branch IDs and completed workflow          |
| Staging infrastructure        | Authorized staging account                  | Isolation, secrets, logging, backup and sandbox review      |

The checklist records the authorized user who last updated an item as the assigned reviewer; it does not yet provide reassignment to another user. Include reviewer identity in notes/evidence according to the team process. Do not enter production data, live payment details, real recipients, or customer domains into test evidence. This checklist is implemented but no item was marked verified in this checkout.
