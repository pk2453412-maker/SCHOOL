# Component & Template Automated Testing Matrix

Every Phase 13 component and template must remain backed by automated tests in `packages/website-builder/tests/` and `packages/database/src/`.

## Coverage Scope

1. **Manifest & Completeness (`tests/phase13-library-and-templates.test.tsx`)**:
   - Verifies `generatePhase13InventoryManifest()` has 0 `incompleteComponents`.
   - Enforces category targets (`headers === 10`, `footers === 10`, `hero >= 20`, `about >= 10`, `academics >= 10`, `facilities >= 10`, `gallery >= 10`, `testimonials >= 5`, `admissions >= 10`, `contact >= 10`, `statistics >= 5`, `announcements >= 5`, `additional >= 15`, total `>= 130`, `templates >= 20`).
2. **All 132 Component Renders**:
   - Renders all 10 `WebsiteHeader` variants and all 10 `WebsiteFooter` variants via `renderToStaticMarkup`.
   - Validates every section's `defaultConfig` against its `.strict()` Zod schema and renders every section component across both `mobile` and `desktop` breakpoints cleanly without missing optional media crashes.
   - Verifies SVG wireframe thumbnails (`data:image/svg+xml`) for all headers, footers, sections, and templates.
3. **Templates, Variations & Multi-School Fixtures**:
   - Validates all 140 pages across all 20 templates (`validatePageSections`).
   - Verifies theme variations (`applyVariationToTheme`) and full `WebsiteRenderer` page rendering across 7 distinct demo schools (`demoSchoolConfigs`).
4. **Security & Compatibility**:
   - Rejects XSS `<script>` payloads, `javascript:` links, unsafe `data:text/html` URLs, non-allowlisted map embeds, and unknown component keys.
   - Verifies `migrateSectionEnvelope` backwards compatibility.
5. **PostgreSQL RLS Isolation (`packages/database/src/website-isolation.test.ts`)**:
   - Verifies tenant isolation for `website_component_entitlements` and user/school `website_component_favorites`.
