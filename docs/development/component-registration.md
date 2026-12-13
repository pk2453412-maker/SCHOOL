# Component Registration Guide

All website components in `@arclivo/website-builder` are introduced through reviewed, TypeScript-strict application code—never injected as raw React or JS strings via admin dashboards or database records.

## Adding a Section Component

1. **Schema (`packages/website-builder/src/schemas/`)**:
   Define a `.strict()` Zod object reusing `safeTextSchema`, `shortLabelSchema`, `safeHrefSchema`, `safeMediaUrlSchema`, and `safeMapEmbedUrlSchema`. Add the stable component key to `registeredComponentKeys` in `schemas/page.schema.ts`.
2. **Component Implementation (`packages/website-builder/src/components/`)**:
   Build a server-compatible React component (use `"use client"` strictly when browser interactivity is needed) reusing shared primitives (`WebsiteSection`, `SectionHeading`, `ContentCard`, `MotionReveal`, `ResponsiveImage`, `AccessibleCarousel`, `SafeMapEmbed`, etc.).
3. **Registry Metadata (`packages/website-builder/src/registry/expanded-components.ts`)**:
   Register the key, version, category, displayName, description, `configSchema`, `defaultConfig`, `editorFields` (automatically discovered by the Phase 12 schema-driven inspector), `tags`, `supportedWebsiteTypes`, `lifecycleStatus`, and `isPremium` flag, and wire it into `sectionComponentMap`.
4. **Thumbnail Wireframe (`packages/website-builder/src/thumbnails/thumbnail-catalog.ts`)**:
   Ensure `inferWireframePattern` selects a clean pattern matching the component layout.
5. **Verification**:
   Run `generatePhase13InventoryManifest()` and the Vitest suite (`packages/website-builder/tests/phase13-library-and-templates.test.tsx`) verifying schema parsing, SSR HTML markup across mobile/desktop breakpoints, and zero incomplete entries.
