# Parent examinations and results tests

## Coverage discovered

Website examination/results pages, Android examinations/performance screens, published-result APIs, admit-card/report-card services and student document routes are present. Results remain governed by existing school publication and guardian academic-access rules.

## Verification status

- Navigation and role-gate source tests cover examination/result destinations and permission filtering.
- Parent mobile workflow suite passed; it includes dashboard exam rendering from a server response.
- Parent dashboard examination fetch errors are now reported as an unavailable section instead of an empty upcoming-exam result.
- Grade/percentage math, exam publication, report card PDF contents, print layout, download and session comparison were not checked against database fixtures or rendered documents.

Teacher marks entry → authorized publication → Parent result and report card remains blocked by the unavailable isolated PostgreSQL/storage environment.
