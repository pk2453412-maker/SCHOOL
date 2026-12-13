# Website Theme Engine

## Design Tokens & Zod Schema (`packages/website-builder/src/schemas/theme.schema.ts`)

Every school website stores structured JSONB theme tokens (`WebsiteTheme.colors`, `fonts`, `layout`, `appearance`) validated by `websiteThemeSchema`:
- **Colors**: `primary`, `secondary`, `accent`, `background`, `surface`, `heading`, `text`, `muted`, `border`, `buttonBg`, `buttonText`, `headerBg`, `headerText`, `footerBg`, `footerText` (all validated 6-digit hex codes `#RRGGBB`).
- **Typography**: Allowlisted font keys (`system-sans`, `system-serif`, `inter`, `geist`, `source-sans`, `merriweather`, `plus-jakarta`), `scale` (`compact` | `standard` | `large`), `headingWeight`, `bodyWeight`, `letterSpacing`, `lineHeight`.
- **Layout & Visual Presets**: `maxWidth`, `sectionSpacing`, `containerPadding`, `cardSpacing`, `gridColumns`, `borderRadius`, `buttonStyle`, `cardStyle`, `shadow`, `borderStyle`, `imageOverlay`, `backgroundPreset`, `animation`.

## Scoped CSS Compiler & WCAG AA Contrast Audit

- `normalizeWebsiteTheme()` (`packages/website-builder/src/themes/theme-compiler.ts`) fills omitted optional fields safely using contrast-aware foreground selection (`pickAccessibleForeground()`).
- `compileThemeCssVariables()` maps normalized tokens to CSS custom properties (`--website-primary`, `--website-font-heading`, `--website-radius`, etc.) injected directly as `style` on `.school-public-site`.
- `auditThemeContrast()` (`packages/website-builder/src/utils/contrast.ts`) calculates WCAG 2.2 relative luminance ratios across body text/background, heading/background, body text/surface, button text/button background, header pairs, and footer pairs. Both Platform Admin and School Portal theme workbenches surface live contrast badges.
