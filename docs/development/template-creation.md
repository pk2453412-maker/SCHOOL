# Creating & Validating Reusable Website Templates

All website templates live in `packages/website-builder/src/templates/` and drive the shared `WebsiteRenderer` through structured JSONB configuration.

## Adding a Template

1. Add the unique key to `WebsiteTemplateKey` (`src/types/index.ts`) and `websiteTemplateKeySchema` (`src/schemas/common.schema.ts`).
2. Define the `WebsiteTemplateDefinition` in `src/templates/expanded-templates.ts` using `makeThemePreset`, `makeHeaderConfig`, `makeFooterConfig`, `makeTemplateSection`, and `buildExpandedTemplateSubpages`.
3. Provide:
   - Distinct palette `variations` (`WebsiteTemplateVariation[]`).
   - Verified `headerVariant` and `footerVariant`.
   - Complete 7-page blueprints (`home`, `about`, `academics`, `admissions`, `facilities`, `gallery`, `contact`).
   - Thumbnail URI via `buildTemplateThumbnailDataUri(key, primary, accent)`.
   - Clear neutral school preview copy (never fabricated accreditation claims or phantom inquiry forms).
4. Validate automatically with `tests/phase13-library-and-templates.test.tsx` (`validatePageSections` across every page of every template + `WebsiteRenderer` SSR output check).
