# Phase 13 Architecture: Enterprise Website Component Library

## Overview

Arclivo School Cloud uses a single centralized Next.js App Router rendering engine (`@arclivo/website-builder`) paired with PostgreSQL JSONB page storage and VPS-local persistent media assets. No per-school application code, per-school source files, or separate customer builds are generated when onboarding schools or changing website designs.

## Shared Primitives Foundation (`packages/website-builder/src/components/primitives/`)

All expanded sections reuse common accessible primitives rather than duplicating layout, typography, or media safety logic:

- `WebsiteContainer` / `WebsiteSection` / `SectionHeading` / `ContentCard` / `ResponsiveGrid`
- `MotionReveal` — honors `prefers-reduced-motion` across all animation presets (`none`, `fade`, `fade-up`, `fade-down`, `slide-left`, `slide-right`, `scale`, `stagger`, `image-reveal`, `number-count`)
- `IconRenderer` — allowlisted Lucide React icon resolver
- `ProfileCard` — approved public leadership, staff spotlight, and alumni cards
- `StatisticCard` — accessible metric and reduced-motion counter card
- `Timeline` — vertical and horizontal step progression (`steps`)
- `ImageOverlay` — contrast-scrimmed media container
- `AccessibleCarousel` — keyboard-operable carousel with Pause/Resume and Next/Previous buttons
- `PublicDocumentLink` — safe link helper constrained to published public documents (`FileAsset`)
- `SafeMapEmbed` — strictly allowlisted HTTPS Google Maps / OpenStreetMap embed iframe with accessible directions fallback
- `ResponsiveImage`, `MediaGallery`, `GalleryLightbox`, `Accordion`, `RichTextRenderer`

## Central Registry Separation

1. `packages/website-builder/src/registry/header-registry.ts` registers 10 header layouts (`header.classic` .. `header.mega-menu`).
2. `packages/website-builder/src/registry/footer-registry.ts` registers 10 footer layouts (`footer.classic` .. `footer.split-layout`).
3. `packages/website-builder/src/registry/component-registry.ts` + `expanded-components.ts` registers 112 section components with 1-to-1 explicit component mappings (`sectionComponentMap`). No dynamic `import()` from database strings is allowed.
4. Client-safe editor metadata, wireframe thumbnails (`src/thumbnails/thumbnail-catalog.ts`), and schemas are exported cleanly without exposing server-only Prisma, Redis, or filesystem internals.

## Database Metadata & Entitlements (`packages/database`)

PostgreSQL extends Phase 12 builder storage with three RLS-protected models (storing metadata/tiers only—never React code):

- `website_component_metadata` (`WebsiteComponentMetadata`): Admin-configurable `DRAFT | ACTIVE | DEPRECATED | ARCHIVED` lifecycle status, commercial tier (`standard` / `premium`), ordering, and searchable tags.
- `website_component_entitlements` (`WebsiteComponentEntitlement`): Per-school override flags for `COMPONENT` or `TEMPLATE` keys.
- `website_component_favorites` (`WebsiteComponentFavorite`): Per-user and per-school favorite components synced with `/api/v1/website-builder/favorites`.
