# Website Rendering Engine

## Architectural Overview

Arclivo School Cloud renders independent, database-configured public websites for every school from **one centralized Next.js App Router application**, **one PostgreSQL multi-tenant schema**, **one `@arclivo/website-builder` package**, and **one VPS media storage engine**. No per-school Next.js repositories, source files, or per-school deployments are created.

```text
Incoming Public Request (e.g. sunrise.example.com/about)
  -> apps/web/src/proxy.ts (Hostname normalization, platform vs school routing)
  -> resolvePublicDomain() [apps/web/src/server/public-domain.service.ts]
       - Uses app.public_domain_resolution RLS context & verified domain state
       - Handles primary redirects & school SUSPENDED / UNPUBLISHED states
       - Rewrites internally to /sites/[schoolSlug]/[[...path]]
  -> apps/web/src/app/(sites)/sites/[schoolSlug]/[[...path]]/page.tsx
       - Validates normalized slug & blocks reserved paths (/admin, /api, /portal, /dev, /preview)
       - Loads immutable PUBLISHED WebsiteRelease via loadPublishedWebsite()
       - Resolves approved public FileAsset references via resolveApprovedWebsiteMediaMap()
       - Builds canonical SEO metadata using verified primaryHostname
  -> <WebsiteRenderer /> [packages/website-builder/src/engine/WebsiteRenderer.tsx]
       - Compiles .school-public-site CSS variables (isolated from .erp-theme)
       - Renders WebsiteHeader (4 variants) -> LayoutRenderer (7 layouts) -> PageRenderer -> SectionRenderer -> WebsiteFooter (4 variants)
```

## Client vs Server Boundary

- `@arclivo/website-builder` separates pure schema, component registry, template definitions, theme compiler, and React rendering components (`src/index.ts`) from server-only helpers (`src/server.ts`, guarded by `import "server-only"`).
- Database, Prisma, Redis, and filesystem VPS media operations remain exclusively inside `apps/web/src/server/*` and `@arclivo/database`.

## Separation of Public Website Styles vs ERP Interface

- The Arclivo ERP / Platform interface (`apps/web/src/app/layout.tsx`) uses `<body className="erp-theme font-sans">` powered by `@arclivo/ui/styles.css`.
- Public school rendering roots mount `<div className="school-public-site" style={themeVariables}>` styled by `@arclivo/website-builder/styles.css` (`packages/website-builder/src/styles/website-engine.css`).
- All public theme variables (`--website-*`) and CSS classes (`.ws-*`) are strictly scoped inside `.school-public-site`. Arbitrary customer CSS declarations and remote CSS stylesheets are forbidden by Zod schema validation.

## Extension Points for Phase 12 Visual Editor

- `WebsiteRenderContext` isolates `mode: "published" | "preview"`, `schoolId`, `websiteId`, `releaseId`, and verified hostnames.
- Every section component registers typed `editorFields` covering 15 field types (`text`, `long-text`, `rich-text`, `number`, `boolean`, `select`, `color`, `image`, `media-reference`, `link`, `icon`, `repeater`, `layout-preset`, `spacing-preset`, `alignment`) plus deterministic migration hooks (`migrateSectionEnvelope`).
