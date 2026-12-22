# 05 — HR, Payroll, Examinations, LMS & Department Integrations (Phase 04)

- **HR & Payroll:** Reuses `/(leadership)/hr`, `/(leadership)/hr-onboarding`, `/(leadership)/hr-recruitment`, `/(leadership)/payroll` (BigInt-safe `formatMinorMoney`, maker-checker disbursement stays web-only), and `/(hr)/*` desks.
- **Examinations:** Reuses `/(leadership)/examinations` and `/[id]`; deep exam setup, seating, and report-card designer remain web-first.
- **LMS & Homework:** Reuses `/(leadership)/academics/homework-plans`; full course/quiz builder remains web-first.
- **Campus Operations:** Reuses `/(leadership)/operations` (`LibraryDesk`, `TransportDesk`, `HostelDesk`, `InventoryDesk`, `ReceptionDesk`) + shared `/(shared)/scanner`.
- **Communication & Support:** Reuses `/(leadership)/notices` (Announcements + Circulars), `/(leadership)/calendar`, `/(leadership)/support`, and `/(shared)/notifications`.
