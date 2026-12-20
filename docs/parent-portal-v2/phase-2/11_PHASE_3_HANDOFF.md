# Phase 2 → Phase 3 Handoff

Remaining scope for Parent Portal Phase 3:
1. Visual polish and cohesive `.parent-theme` migration for existing School Services pages:
   - `/portal/parent/fees` & `/portal/parent/payments`
   - `/portal/parent/documents` (ID card, issued certificates, report card center unification)
   - `/portal/parent/leave`
   - Transport, Library, and Hostel conditional parent surfaces (using existing `/api/v1/school/self-service/parent/library`, `transport-hostel`, `hostel/leave` APIs)
2. Unified request center polish & mobile app synchronization audit.
3. Live PostgreSQL E2E verification once QA Compose DB (`55433`) is started and seeded with fictional Family A–D accounts.
4. Full production `next build` and final accessibility audit (WCAG 2.2 AA).
