# Architecture: Visual School Website Builder (Phase 12)

The Arclivo Visual School Website Builder extends the Phase 11 rendering engine in `@arclivo/website-builder` with a centralized, multi-tenant, database-driven no-code editing studio shared between Platform Designers (`/admin/websites/[websiteId]/builder`) and authorized School Portal Managers (`/portal/website/builder` and `/website/builder`).

## Architectural Pillars

1. **Zero Source-Code Generation**: No per-school React files, Next.js deployments, or CSS files are created when a school designs a site. Every change mutates schema-validated PostgreSQL configuration and JSONB section trees.
2. **Exact Renderer Parity**: `EditorCanvas` and `FullscreenPreview` invoke `WebsiteRenderer`, `PageRenderer`, and `SectionRenderer` directly inside `@arclivo/website-builder`. Editor overlays (drag handles, hover outlines, sticky `SectionActionToolbar`, drop slots) attach around rendered sections without modifying public rendering components.
3. **Strict Style & Execution Isolation**: Editor UI styling lives exclusively under `.wb-editor-shell` (`website-editor.css`), isolated from `.school-public-site` (`website-engine.css`) and ERP AppShell styles. Public pages never import editor bundles or editor CSS.
4. **Unified Route & Authorization Boundary**: Platform Admin and School Portal routes load the exact same `VisualBuilderWorkspace` / `WebsiteBuilderShell` UI. Server actions in `apps/web/src/server/website-builder.service.ts` enforce tenant boundaries (`withTenantTransaction` vs `withPlatformTransaction` + `WebsiteDesignerAssignment` checks), RBAC permissions, and Phase 8 plan entitlements.

## Three-Panel Studio Topology

- **Left Sidebar (`wb-sidebar-left`)**: Component Library (`ComponentLibrary`), Hierarchy Tree (`LayersPanel`), Draft Page Manager (`PageManager`), Templates (`TemplatePicker`), Global Theme/Header/Footer (`ThemeEditor`), Navigation Links (`NavigationEditor`), VPS Media Library (`MediaPickerPanel`), and Saved Reusable Sections (`SavedSectionManager`).
- **Center Stage (`EditorCanvas`)**: Live interactive preview frame across Desktop (`1440px`), Laptop (`1280px`), Tablet (`768px`), Mobile (`390px`), and Small Mobile (`360px`) with zoom scaling (`Fit`, `50%`, `75%`, `100%`, `125%`) and click/submit prevention while editing.
- **Right Properties Inspector (`PropertiesInspector`)**: Five schema-driven tabs (`Content`, `Style`, `Layout`, `Responsive`, `Advanced`) dynamically generated from component registry metadata.
