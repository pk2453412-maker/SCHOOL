# The Connected Campus Architectural Concept

Rather than presenting school ERP software as detached feature lists or stock photography, Arclivo maps its platform to seven recognizable physical wings of an educational campus inside [`campus-data.ts`](../../apps/web/src/features/marketing/content/campus-data.ts):

| Code | Wing Name | Platform Pillar | Capability Scope |
|---|---|---|---|
| `01` | Administration Wing | Manage | Admissions, student dossiers, branch sessions, HR onboarding |
| `02` | Academic Hall | Educate | Classes, timetables, substitution rosters, attendance, examinations |
| `03` | Finance Office | Manage | Minor-unit fee billing, double-entry journals, verified receipts, payroll |
| `04` | Learning Pavilion | Educate | Digital classrooms, homework submissions, quizzes, library circulation |
| `05` | Digital Publishing Studio | Connect | 20 school website templates, draft approval, SEO, custom domains |
| `06` | Connected App Tower | Connect | Branded Android APK & Safari iPhone PWA experience (`Architecture Preview`) |
| `07` | Central Dispatch & Core | Understand | Automation flows, analytics reporting, PostgreSQL RLS, RBAC boundary |

Selecting any wing updates the live ARIA detail panel with product responsibilities, a concrete daily school operation scenario, verified capability status, and direct exploration navigation.
