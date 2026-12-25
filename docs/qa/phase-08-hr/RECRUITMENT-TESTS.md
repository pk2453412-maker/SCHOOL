# Recruitment and onboarding tests

## Automated evidence

`packages/hrms/tests/hrms-core.test.ts` exercises recruitment and employment lifecycle state transitions and synthetic offer-letter PDF generation. Mobile HR workflow tests render the recruitment/onboarding destination surfaces where included.

## Not verified

Requisition persistence, candidate search/stage transitions, interview scheduling/feedback, offer acceptance, candidate-to-employee conversion and onboarding task writes were not run against PostgreSQL. No live vacancy was published and no candidate communication was sent.
