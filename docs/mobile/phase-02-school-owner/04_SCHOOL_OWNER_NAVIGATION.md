# 04 — School Owner Navigation Architecture (Phase 02)

## Entry & Route Guard
- Guard group: `OWNER` in [guards.ts](file:///c:/Users/i-Windows/Documents/BOT/apps/mobile/src/navigation/guards.ts) and [route-policy.ts](file:///c:/Users/i-Windows/Documents/BOT/apps/mobile/src/navigation/route-policy.ts).
- Registered in [app/_layout.tsx](file:///c:/Users/i-Windows/Documents/BOT/apps/mobile/app/_layout.tsx) as `<Stack.Screen name="(owner)" />`.
- Legacy placeholder [school-owner.tsx](file:///c:/Users/i-Windows/Documents/BOT/apps/mobile/app/(roles)/school-owner.tsx) redirects to `/(owner)`.
- `SCHOOL_OWNER` routes to `/(owner)` via `role-registry.ts` and `role-routes.ts`. When a user has both `SCHOOL_ADMIN` and `SCHOOL_OWNER`, `SCHOOL_ADMIN` retains precedence (`/(admin)`).

## Bottom Tab Bar (5 Tabs, EN + HI)
| Tab Name | File | English | Hindi | Purpose |
| --- | --- | --- | --- | --- |
| `index` | `app/(owner)/index.tsx` | Home | होम | Executive Overview, KPIs, Action Required, Quick Actions, Branches preview, Recent Activity |
| `branches` | `app/(owner)/branches.tsx` | Branches | शाखाएँ | Search, Active/Inactive filter, 2-branch side-by-side comparison |
| `finance` | `app/(owner)/finance.tsx` | Finance | वित्त | Segmented Overview / Overdue / Statements with shared privacy toggle |
| `reports` | `app/(owner)/reports.tsx` | Reports | रिपोर्ट | Segmented HR & Staff / Attendance / Saved Reports |
| `more` | `app/(owner)/more.tsx` | More | अधिक | School Operations hub, conditional My Workspace, Notifications, Settings, Security, Support, Sign out |

## Hidden Stack Routes (`href: null`)
| Route | File | Access Mode |
| --- | --- | --- |
| `/(owner)/activity` | `app/(owner)/activity.tsx` | Read-only immutable audit history |
| `/(owner)/subscription` | `app/(owner)/subscription.tsx` | Read-only subscription, renewal, invoices & enabled modules |
| `/(owner)/alerts` | `app/(owner)/alerts.tsx` | Smart analytics insights + expiring staff contracts |

## Navigation Protection
- Student, Parent, Teacher, Bare Employee, Librarian, Accountant, and Principal accounts are blocked from `/(owner)` by `WorkspaceRouteGuard group="OWNER"` and `isRouteAuthorizedForSession()`.
- AppState foreground resume calls `invalidateOwner(queryClient)` to refresh executive metrics safely.
