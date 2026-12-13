# Dynamic CMS Collection Data Bindings

## Allowlisted Section Data Sources
Visual Builder sections can attach an optional typed `dataSource` (`cmsDataSourceSchema` in `packages/website-builder/src/schemas/page.schema.ts`):
- Allowed `collection` keys: `"notices"`, `"events"`, `"gallery-albums"`, `"facilities"`, `"academic-programs"`, `"staff-profiles"`, `"achievements"`, `"testimonials"`, `"downloads"`
- Bounded `limit`: `1..24`
- Optional `category` and `locale` filters

Arbitrary table names, raw SQL fragments, or private ERP collections (`students`, `admission_applications`, `payroll`, `employees`) fail Zod validation with diagnostic code `INVALID_CMS_DATASOURCE` inside `validatePageSections`.

## Runtime Resolution Flow
1. Server loader (`loadPublicCmsContextForSchool` in `apps/web/src/server/cms/public-cms.service.ts`) queries only `APPROVED` and non-archived public CMS records inside an RLS-scoped PostgreSQL transaction with bounded limits (`<= 60` rows per collection).
2. `WebsiteRenderer` receives `cmsCollections` cleanly.
3. `resolveSectionConfigWithCms` (`packages/website-builder/src/engine/cms-binding.ts`) maps approved records into the target component's expected `props` keys (e.g., `notices`, `events`, `items`, `facilities`, `programs`, `profiles`, `testimonials`, `documents`) at render time without altering persisted visual builder JSON.
