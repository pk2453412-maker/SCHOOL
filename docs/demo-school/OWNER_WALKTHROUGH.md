# Owner Walkthrough — Local Demo

The demo runs only on this computer.

## Start the local services

1. If PostgreSQL is stopped, start the Windows service `postgresql-x64-18` from Services (or an elevated PowerShell window).
2. From the repository root, confirm the local database with `pnpm db:status`.
3. Start the web app with `pnpm --filter @arclivo/web dev`.
4. Open [http://localhost:3000/login](http://localhost:3000/login).

The sign-in page uses the Sunrise school code and School Owner account fields stored in the ignored `.env.local-demo-accounts` file. Do not commit or copy its passwords into a shared document. The actual local owner login was verified through `/api/auth/login`; browser login was not captured in this run.

## Open the demo areas

- [Super Admin schools](http://localhost:3000/admin/schools) — requires a verified platform Super Admin session.
- [School ERP](http://localhost:3000/portal) — sign in as the Sunrise School Owner.
- [School website preview](http://localhost:3000/portal/website/preview) — sign in as the School Owner, then create a short-lived preview link. Preview tokens expire after 30 minutes.
- [Student portal](http://localhost:3000/portal/student)
- [Parent portal](http://localhost:3000/portal/parent)
- [Teacher portal](http://localhost:3000/portal/teacher)
- [Employee portal](http://localhost:3000/portal/employee)
- [School mobile app settings](http://localhost:3000/portal/settings/mobile-app)
- [School support tickets](http://localhost:3000/portal/support)

Student, Parent, Teacher, Employee, and Support Executive sign-ins are not yet prepared or verified. Their routes are links to the existing application, not proof that a role session is configured.

## What to explore

- Sunrise Public School is in the school directory with two branches and a 2026–2027 session.
- Main Campus has 500 enrolled students, 500 linked guardians, 20 employees, 500 fee assignments, and 500 December 2026 invoices.
- Aarav Sharma has a local demo payment record and receipt. It represents no real cash movement.
- One low-priority school support ticket, `TKT-000001`, is visible in the school support inbox with status `NEW`.
- Website pages are saved as an unpublished draft. Use the preview action from the school website area; the public hostname remains unverified.

## Access scope

The School Owner is authorized for Main Campus. East Campus academic pages are not available to this account and return `403`; no permissions were changed to bypass that restriction. Subscription limits are also preserved: 20 employees were created within the local demo plan capacity.
