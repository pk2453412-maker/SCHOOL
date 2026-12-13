# Privacy-Conscious Website Analytics & Telemetry

## Collection Boundaries (`analytics-policy.ts`, `analytics.service.ts`)
- Enabled only when `WEBSITE_ANALYTICS_ENABLED=true`.
- Aggregates daily page counts inside `website_analytics_daily` keyed by `(school_id, website_id, metric_date, page_path, device_category)`.
- Strips all query parameters (`?utm_*`, `?token=*`), discards persistent visitor IDs/cookies/fingerprinting, summarizes referrers only by hostname, classifies broad device type (`desktop`, `tablet`, `mobile`), and rejects authenticated ERP routes (`/admin`, `/portal`, `/api`, `/login`).
- Intake counts (`admission_enquiries`, `admission_applications`, `contact_enquiries`) read aggregate tenant row counts without exposing applicant PII to analytics dashboards.
- `website_performance_snapshots` separates `synthetic` vs `rum` measurements honestly without fabricating scores.
