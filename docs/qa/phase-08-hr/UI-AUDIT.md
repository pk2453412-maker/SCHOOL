# Phase 08 — UI audit

## Source review

- Website has 20 dedicated HR page routes and a separate payroll route group. The PWA uses the same Next.js route tree and API clients.
- Android has a five-tab HR workspace with additional employee, attendance, leave, shift, approvals, document and reporting destinations. Leadership-shared routes cover recruitment, onboarding and payroll.
- The mobile attendance register now shows paged staff rows and server-wide totals; punch timestamps are formatted for the school timezone.
- Android branch transfer exposes only bootstrap-authorized branches and requires the destination before it sends the transfer request.
- Date controls in the HR home, attendance, employee creation, shifts and lifecycle screens now use the configured school calendar date.

## Visual/runtime status

Responsive browser sizes, keyboard navigation, contrast, loading/error states on authenticated data, Android device layout, screen reader behavior and generated-document appearance were not manually inspected. Component tests cover selected loading/data states but do not replace visual review. No before/after screenshots were captured because no authenticated test UI session was available.
