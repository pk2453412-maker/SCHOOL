# Remaining Demo Work

The original “zero schools” report was stale. Sunrise Public School now exists locally and the school owner’s authenticated APIs have been exercised. These are the current limits:

| Area | Current state | What remains |
|---|---|---|
| Browser evidence | Owner login was verified through the real login API, not through an interactive browser session. | Complete a manual browser walkthrough and capture genuine screenshots if visual evidence is required. |
| Platform roles | Local account fields exist for Super Admin; the MFA challenge was not completed in this run. | Verify Super Admin, Billing Manager, Sales Executive, Support Executive, and Website Designer sessions through their authorized login/MFA flows. |
| East Campus | Branch exists; owner access is rejected with `403`. | Configure academics through an appropriately authorized East Campus user; do not widen the current owner’s scope. |
| Staff capacity | 20 of the plan’s 20 employee slots are occupied (15 teachers, 5 management/admin). | Raise capacity only via an approved local plan change if the 30-teacher/15-staff target is still required. |
| Student/parent/teacher access | 500 students and guardian links exist, but no student, parent, or teacher login was verified. | Create scoped accounts through the supported invitation workflow and test their portal journeys. |
| Academic workflows | Grade/class/sections/subjects exist on Main Campus. | Timetable, attendance, homework, marks, examination, published result, and report-card data are not set up. |
| Website | 20-page modern-premium draft exists; publication status is `UNPUBLISHED`, hostname verification is pending. | Use an authorized local preview. Public local-host routing is unavailable until the domain is verified and the release approved/published. No DNS changes were made. |
| Mobile | The generic web manifest serves locally. | School-specific icon/splash/backend configuration and signed Android APK are not complete; no device test was run. |
| Support | School ticket `TKT-000001` was created and is visible to the school. | A Support Executive assignment, public reply, and resolution were not completed because no verified support-agent session exists. |
| Finance | Zero-charge local trial, 500 invoices, one local demo payment/receipt. | No gateway sandbox or real collection was used. The other 499 invoices are intentionally still outstanding. |
| Screenshots | None captured by this run. | Do not treat the prior user-provided screenshots as current evidence. |

No production database, external sales system, DNS, public publishing target, payment gateway, or email send was used. `pnpm db:status` reports 61 migrations and an up-to-date local schema.
