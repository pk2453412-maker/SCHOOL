# Developing Website Components

## Adding a Registered Component to `@arclivo/website-builder`

1. **Define Configuration Schema**: Add a strict Zod object schema in `packages/website-builder/src/schemas/components.schema.ts` using `safeTextSchema`, `shortLabelSchema`, `richTextStringSchema`, `safeHrefSchema`, and optional UUID asset references (`optionalAssetId`). Avoid `.passthrough()`.
2. **Implement Component React View**: Place the UI component in `packages/website-builder/src/components/<category>/`.
   - Accept `WebsiteSectionRenderProps<TConfig>`.
   - Prefer React Server Components cleanly; use `"use client"` strictly for interactive islands (accordions, sliders, carousels, lightboxes).
   - Resolve images strictly via `resolveWebsiteMediaAsset(media, config.imageAssetId, { variant, fallbackAlt })`.
   - Style exclusively inside `.ws-*` CSS rules scoped under `.school-public-site` in `packages/website-builder/src/styles/website-engine.css` using theme custom properties (`--website-*`).
   - Support keyboard navigation, `aria-*` semantics, visible focus rings, and `@media (prefers-reduced-motion: reduce)`.
3. **Register Component Metadata**: Add a `defineComponent(...)` entry in `packages/website-builder/src/registry/component-registry.ts`:
   - Stable lowercase key (e.g. `academics.lab-showcase`), integer `version: 1`, `category`, `configSchema`, `defaultConfig`, `mediaRequirements`, `accessibilityRequirements`, and Phase 12 `editorFields`.
   - Add the component key to `registeredComponentKeys` in `packages/website-builder/src/schemas/page.schema.ts` and `sectionComponentMap` in `component-registry.ts`.
4. **Schema Upgrades**: When bumping a component version (`v1 -> v2`), add deterministic migration logic to `migrateSectionEnvelope()` in `packages/website-builder/src/migrations/component-migrations.ts` so older published releases keep rendering cleanly.
5. **Test Coverage**: Verify schema validation, default config parsing, `SectionRenderer` rendering, and accessibility interactions under `packages/website-builder/tests/`.
