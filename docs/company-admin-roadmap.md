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

Improve lead handoffs, partner assignments, subscriptions, invoices, payments and refunds. Check status transitions, duplicate submissions and renewal amounts.

## 4. Finance and reporting

Connect expenses, income, receivables and profit and loss to recorded transactions. Reconcile totals by currency, date range and exports.

## 5. Websites, applications and support

Simplify website publishing, application release tracking, installation links, support queues and escalation. Check progress, failure and retry states.

## 6. System, security and final verification

Review administrative permissions, MFA, sessions, audit logs, backups and operational alerts. Verify accessibility, responsive layouts and end-to-end workflows across roles.
