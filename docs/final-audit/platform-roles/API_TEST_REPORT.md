# API and service test report

All results below are from the local development environment and fictional demo data.

| Area | Operation | Result |
|---|---|---|
| Platform websites | Website Designer permission to view | Allowed at platform permission level |
| Platform websites | Website Designer permission to assign a designer | Denied |
| Platform websites | Active designer assignments | 0 |
| Platform websites | Directory listing | 0 records, matching the empty assignment scope |
| Sales CRM | Sales Executive lead list service | Success, 0 leads |
| Sales CRM | Sales Executive pipeline analytics service | Success, 0 status buckets |
| Sales CRM | Concurrent list and analytics read | Success, 0 leads and 0 buckets |

The local dev server had previously returned a temporary-unavailable page for several admin routes. The sales database privilege issue is fixed and direct service retests pass. A fresh dev-server attempt also failed to serve app routes, with requests timing out after proxy compilation and only a not-found route in its manifest. Browser retesting for sales, branches, domains, and mobile remains pending.

These checks do not cover every API route. The repository has 700 route handler files across platform and non-platform areas.
