# Company Admin redesign

The six phases cover the company portal at `/admin`. School workspaces, Sales Partner screens and the Android app have their own interfaces.

## 1. Navigation and dashboard

- Use a navy sidebar with an active-page indicator, quick page filtering and compact and mobile navigation.
- Keep global record search, Quick Create, notifications, theme and account actions in the header. Show only authorized destinations.
- Put school counts, recurring subscription value, net collections, renewal deadlines, growth, open actions and recent schools in Overview.
- Move supporting charts and operational counts to Reports and Usage. Keep the reporting period and directory filters when switching views.
- Check desktop and small screens, keyboard navigation, light and dark themes, restricted accounts, empty data, failed queries and the CSV export before sign-off.

## 2. Schools and onboarding

- The directory has status shortcuts, removable filters, a responsive school list and a review action for the current selection. CSV export uses catalog filters independently of the page and view.
- Opening a school from the directory, queue, account list, branch list or dashboard preserves a return link to the source view. The school menu groups secondary destinations under More.
- School creation records the requested module keys for later review. Selecting a module does not grant access.
- The activation checklist shares subscription dates, owner eligibility, active branch, academic session and provisioning checks with the activation endpoint. The endpoint rechecks under a row lock. Profile completion remains visible as an additional setup step.
- Verify with an authenticated admin before sign-off. Try a filtered list on a small screen, follow the onboarding checklist and return to the same page. In an isolated demo workspace, check a saved draft, branch edits, an upcoming subscription, an expired owner role and a valid trial. Confirm that only an eligible school offers activation and that the confirmation names the school.

## 3. Sales, partners and billing

- Sales and billing share quick navigation based on the admin’s available destinations. The sales overview links to unassigned leads. Partner cards open the relevant lead list, and lead assignment supports active partner search or a platform representative ID.
- Lead edits, reassignment and onboarding creation lock the lead before checking its current state. The assignment form sends the previous owner so a stale page cannot replace a newer assignment.
- Subscription, invoice, payment and refund directories support search, status filters and stable pagination. Subscription estimates include recurring add-ons. Check the issued renewal invoice for usage, discounts and taxes.
- Outstanding invoices open a payment form with the balance and currency. Enter payments and refunds in currency units. Retry protection uses one submission ID per open form. Pending and completed refunds reduce the available balance.
- Before sign-off, use isolated demo records to test two simultaneous assignments, an ineligible handoff, a cancelled renewal, a partial payment, repeat requests and independent approval. Verify small screens and restricted accounts.
- For local development with Docker Desktop, run `pnpm dev:website` from the repository root after restarting the PC. This starts PostgreSQL and Redis, waits for their health checks and runs the website on port 3000.

## 4. Finance and reporting

- Income, expenses, transactions, receivables and the profit and loss summary share UTC date and currency filters with their CSV downloads. Exports use minor units and a limit of 100,000 rows.
- The partial profit and loss statement deducts posted expenses and partner commissions from posted income. It shows subscription collections separately. Receivables show current balances for invoices issued in the selected period. The overview also shows current balances across all dates.
- Apply migration `20270516000000_company_finance_permission` before using the posting forms. The new non-delegable `platform.finance.manage` permission is granted to the system platform SUPER_ADMIN role.
- Before sign-off, use a signed-in admin on desktop and a small screen. In an isolated demo, post income and an expense, review an unpaid balance, and compare each currency's totals with the matching export. Check read-only access with a restricted account.

## 5. Websites, applications and support

- Publishing has separate paginated approval, schedule, history and SEO views. Pending approvals are oldest first. SEO uses the most recent audit per website. A failed query offers a retry.
- The application dashboard links to build operations and school installation addresses. Release tracking filters by platform and status, with paging and retry. Public addresses require an active or trial school, a verified active domain, routing and usable HTTPS. Check publication separately before distributing a link.
- Support queues preserve filters and page when returning from a ticket. Open tickets show the next SLA deadline. Escalation checks for concurrent changes before writing history.
- Before sign-off, verify the signed-in views on desktop and a small screen. Use an isolated demo for approval, failed scheduling, build retry, installation on a device and concurrent escalation. Confirm read-only accounts cannot submit changes.

## 6. System, security and final verification

- System navigation follows platform grants. The security center shows active admin enrollment and the current account's second-factor status. Login history and session controls are scoped to the signed-in user. Audit search shares the activity filters and CSV permission checks.
- Backup viewers can inspect history. Preparing an isolated restore plan requires backup access and configuration management. Eligibility checks include the verification timestamps, checksum and retention window. Production restores and automatic scheduling remain disabled.
- Alert history can be filtered by state. Editing an incident requires incident management in addition to log access. A saved rule does not confirm delivery.
- Before release, verify keyboard navigation, mobile layout, contrast, MFA expiry and two-device sign-out with signed-in test accounts. Compare a viewer with an administrator, confirm audit exports, and use an isolated environment to test restore evidence and alert delivery.
