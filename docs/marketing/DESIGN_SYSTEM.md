# Public website design system

## Scope

[Marketing layout](../../apps/web/src/app/%28marketing%29/layout.tsx) and [public status shell](../../apps/web/src/features/marketing/platform-status/PublicStatusMarketingShell.tsx) apply the same font variables and palette to `.marketing-theme`. All shared styles live under that selector. Keep portal, login, mobile and school website styles independent.

Use [Brand identity](BRAND_IDENTITY.md), [Colour](COLOR_SYSTEM.md) and [Typography](TYPOGRAPHY_SYSTEM.md) together. The public Brand & Media Center at `/brand` shows the working system in English and Hindi.

## Building a section

- Wrap public sections in `.marketing-container` for a maximum width of 88rem and responsive gutters. Use `.marketing-section` for vertical spacing and `.marketing-reading-measure` for long text.
- Use spacing variables `--marketing-space-1` through `--marketing-space-7` for 4, 8, 12, 16, 24, 32 and 48px at the default text size.
- Combine `.marketing-eyebrow` and `.marketing-kicker` for a small label with a gold rule. Keep the rule away from long passages.
- Use `.marketing-inverse` for navy backgrounds, `.marketing-surface-card` for a bordered surface and `.marketing-plate` for raised previews. The three corner radii are 6, 10 and 16px.
- Use `.marketing-action` on links or buttons. Choose `data-variant="gold"` for a prominent action or `data-variant="outline"` for a supporting action. Use `data-size="small"` in compact spaces.
- Use `.marketing-field` on form controls, pair each with a visible label, and connect errors with `aria-invalid` and `aria-describedby`.
- Keep keyboard focus visible against the current background. Honour reduced motion. Validate new content at phone, tablet and desktop widths.

## Checks

Run `pnpm exec vitest run apps/web/src/features/marketing/tests`. Verify that each SVG matches its preview, the text guide downloads, a copied colour has the correct value, and changing language preserves readability.
