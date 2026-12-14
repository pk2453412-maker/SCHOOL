# Public Product Availability Registry & Verification Mapping

This registry describes what the public marketing site says and what this Phase 4 pass could verify locally. “Implemented” means the relevant route or interface exists in source; it does not imply production hosting, connected databases, signed device builds, or live operational readiness.

| Experience | Public status | Local evidence | Remaining verification |
|---|---|---|---|
| Core ERP, role portals, finance, attendance, HR, LMS, examinations, analytics and automation | Platform Module | Dedicated pages exist; marketing route and interaction tests pass. | Full ERP runtime, RLS, production data, and operations readiness remain covered by the project-wide `NOT_READY` decision. |
| School website builder | Platform Module | Dedicated product page; 20 available templates; template gallery and isolated preview render. | Live school-domain publishing, approvals, and production CMS/database flows were not exercised in this pass. |
| School-branded mobile suite | Architecture Preview | Marketing copy labels it Preview and does not claim app-store release. | Native signed APKs, Android devices, and installed iPhone workflows remain unverified. |
| Pricing | Consultation / quote only | Configurator and published-plan service exist; no public plan was available in this local environment. The page displays no fabricated price. | Authorized pricing catalog and commercial approval. |
| Demo and contact intake | Functional interface; persistence unverified | Client validation, privacy consent, rate limiting, schemas, transaction service, and idempotency implementation exist; marketing unit coverage passes. | `DATABASE_URL` was absent, so no real lead record, assignment, follow-up, or notification was verified. |
| Public resources | Published content only | Six curated catalog articles are marked `PUBLISHED`; six catalog drafts are excluded. | Database-backed CMS content could not be enumerated without a database. |
| Public help | Published catalog | Thirty curated guide slugs are in the public catalog and dynamic routes return content. | Database-backed CMS additions could not be enumerated without a database. |
| Legal and trust content | Draft status disclosed in relevant pages | Privacy, terms, data-protection, and refund pages render. | Authorized legal and commercial sign-off remains required before launch. |

See [route inventory](ROUTE_INVENTORY.md), [sales CRM verification](SALES_CRM_VERIFICATION.md), and [commercial content review](COMMERCIAL_CONTENT_REVIEW.md) for the evidence boundary.
