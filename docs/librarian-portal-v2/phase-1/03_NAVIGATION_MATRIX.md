# 03 — Librarian Navigation Matrix

All navigation entries are declared in `ALL_LIBRARIAN_NAV_GROUPS` (`apps/web/src/features/librarian-portal/librarian-portal-config.ts`) and map exclusively to working, existing routes. Zero dead Phase 2 placeholder links are included.

| Group | Key | Label (EN) | Label (HI) | Route | Active Rule | Status |
|---|---|---|---|---|---|---|
| Workspace | `dashboard` | Library Desk | पुस्तकालय डेस्क | `/portal/library` | Exact match | Live |
| Workspace | `notifications` | Notifications | सूचनाएँ | `/portal/account/notifications` | Prefix | Live |
| Catalog & Inventory | `catalog` | Book Catalog | पुस्तक सूची | `/portal/library/catalog` | Prefix | Live |
| Catalog & Inventory | `copies` | Book Copies | पुस्तक प्रतियाँ | `/portal/library/copies` | Prefix | Live |
| Circulation | `issue` | Issue & Return | निर्गम और वापसी | `/portal/library/issue` | Prefix | Live |
| Circulation | `reservations` | Reservations | आरक्षण | `/portal/library/reservations` | Prefix | Live |
| Members & Policy | `members` | Library Members | पुस्तकालय सदस्य | `/portal/library/members` | Prefix | Live |
| Members & Policy | `policies` | Policies & Fines | नीतियाँ और जुर्माना | `/portal/library/policies` | Prefix | Live |
| My Account | `employee` | Employee Self-Service | कर्मचारी स्वयं-सेवा | `/portal/employee` | Prefix | Live |
| My Account | `requests` | My Requests | मेरे अनुरोध | `/portal/account/requests` | Prefix | Live |
| My Account | `profile` | My Profile | मेरी प्रोफ़ाइल | `/portal/account/profile` | Prefix | Live |
| My Account | `settings` | Settings | सेटिंग्स | `/portal/account/preferences/notifications` | Prefix + `/portal/account/security` | Live |

## Mobile Bottom Navigation (`< lg`)
5-item bottom bar in `LibrarianPortalShell.tsx`:
1. **Desk** (`/portal/library`, exact)
2. **Catalog** (`/portal/library/catalog`)
3. **Issue** (`/portal/library/issue`)
4. **Alerts** (`/portal/account/notifications`)
5. **More** (opens mobile `Sheet` drawer containing all groups)

## Excluded Administrative Entries
Explicitly excluded from Librarian Desk navigation (verified by `LibrarianPortalV2.test.ts`):
- Setup progress, School profile, Branding, Billing, Users, Roles, Website Builder, HR Admin, Admissions.

## Role Isolation (`isLibrarianOnlyActor`)
- Returns `true` for `["LIBRARIAN"]` and `["LIBRARIAN", "TEACHER"]`.
- Returns `false` for any multi-role staff holding `SCHOOL_OWNER`, `SCHOOL_ADMIN`, `BRANCH_ADMIN`, `PRINCIPAL`, `VICE_PRINCIPAL`, `ADMISSION_MANAGER`, `WEBSITE_MANAGER`, `ACADEMIC_COORDINATOR`, `EXAMINATION_CONTROLLER`, `ACCOUNTANT`, `HR_MANAGER`, `TRANSPORT_MANAGER`, `HOSTEL_WARDEN`, `STUDENT`, or `PARENT` — preserving the full `SchoolPortalLayout` role switcher for multi-role accounts.
