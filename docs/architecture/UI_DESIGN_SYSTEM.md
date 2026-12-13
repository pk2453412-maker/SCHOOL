# Shared UI design system

## Package and styling boundary

Reusable React components are exported from `@arclivo/ui` in `packages/ui`.
The package owns generic controls, overlays, feedback states, forms, filters,
tables, charts, dashboard compositions, navigation, and page templates. Web
application routes compose those building blocks; they should not create
parallel versions of shared controls.

The shared token sheet is `packages/ui/src/styles/tokens.css`, exported as
`@arclivo/ui/styles.css`. The web application imports it from its global
stylesheet. Components should use the semantic Tailwind utilities (for example
`bg-card`, `text-muted-foreground`, and `border-border`) or the corresponding
CSS custom properties.

The central ERP token scope is `.erp-theme`. `next-themes` manages the
application preference (`light`, `dark`, or `system`) on the document class.
The ERP token scope is intentionally separate from future school-public-site
themes. School-provided website configuration must not set arbitrary styles on
the ERP document or affect the shared ERP component system.

## Shared patterns

- `AppShell` accepts typed navigation sections and the current path. Permission
  and feature metadata are descriptive inputs only; filtering navigation does
  not authorize a request. Authorization and tenant isolation must be enforced
  on the server in later phases.
- `DataTable` supports typed TanStack columns, sorting, client search,
  pagination, visibility, selection, server-pagination interfaces, and safe
  CSV export for explicitly supplied rows.
- Form fields compose React Hook Form with Zod validation. These are client-side
  usability checks only; every future mutation must also validate on the
  server.
- Chart and dashboard components consume caller-supplied values. Showcase
  values are fictional and must never be treated as production school data.
- Page templates provide shared structure for list, detail, form, settings,
  dashboard, and report pages.

## Development showcase

The showcase is available at `/dev/ui` only outside production. Its pages cover
components, forms, tables and filters, charts, feedback, layouts, dashboard,
typography, and themes. The route layout returns not-found in production, and
the marketing page only links to it in development.

Showcase behavior is isolated: form submissions display local validation
feedback, file selection previews a local object URL without uploading, table
CSV export contains only the supplied fictional rows, and sample action buttons
do not mutate school records or call business APIs.

## Accessibility and verification status

Shared controls use semantic elements and Radix primitives where appropriate,
with visible focus styling, keyboard support, accessible labels, and reduced
motion styling. This does not constitute a completed WCAG audit. Automated
accessibility scans and browser checks at the requested viewport widths remain
to be run after dependencies are available.

Focused Vitest coverage is present for button disabled/loading behavior, form
validation, data-table interactions, confirmation behavior, command shortcuts,
and theme switching. The current workspace has no installed dependencies or
lockfile, so these tests, TypeScript checks, lint, and production builds have
not yet been verified.
