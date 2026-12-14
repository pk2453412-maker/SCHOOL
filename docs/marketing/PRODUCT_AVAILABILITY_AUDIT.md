# Product Availability Audit

This audit separates the public marketing surface from product deployment status. A rendered page or interactive preview proves that the marketing interface exists; it does not prove a connected school tenant, signed mobile app, or operational service.

| Product or claim | Marketing representation | Evidence from this pass | Readiness boundary |
|---|---|---|---|
| ERP, academics, attendance, finance, HR, LMS, examinations, reports and automation | Platform Module | Dedicated routes and illustrative browser-only demo states. Seven guided product stops passed the single-main/single-page-heading check. | No end-to-end verification of live ERP permissions, tenant isolation, database records, or operations was performed here. Project release remains `NOT_READY`. |
| Website builder | Platform Module | Twenty available template URLs appear in the local sitemap. Gallery and fictional studio preview render; internal page navigation stays in the preview. | Production domain publishing, approvals, rollback, and CMS persistence were not exercised. |
| School-branded mobile identity | Architecture Preview | Home page labels it “Architecture Preview”; marketing does not claim a published app. | Signed APK, Android install, iPhone Safari install, and authenticated PWA use are unverified. |
| Pricing | Consultation / quote | Public route and catalog-backed UI render. No approved public plan was available locally; no price was fabricated. | Commercial owner must approve plan contents, amounts, taxes, and effective dates. |
| Demo and contact intake | Intake interface | Form tests pass; valid local submissions receive 503 because no database is configured. | CRM persistence, assignment, notifications, and sales operations remain blocked. |
| Public resources and help | Catalog-backed content | Thirty help guides and six resources marked `PUBLISHED`; six draft resources are excluded. | Database-published CMS additions are unknown without `DATABASE_URL`. |
| Legal and trust pages | Public policy pages | Routes render and are covered by the local route sweep. | Legal/privacy and company approval remain outstanding; publication is not approval. |

See [public availability mapping](PRODUCT_AVAILABILITY.md), [sales CRM verification](SALES_CRM_VERIFICATION.md), and [commercial review](COMMERCIAL_CONTENT_REVIEW.md).
