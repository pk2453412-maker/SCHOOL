# Website Layout Engine

## Page Layouts (`packages/website-builder/src/layouts/layout-engine.ts`)

`WebsitePage.layout` supports seven reusable server-rendered layouts via `<LayoutRenderer />`:
1. `standard`: Full-width vertical band cadence across standard section widths.
2. `narrow`: Focused reading width for notices, circulars, disclosures, and editorial articles.
3. `landing`: Generous hero-to-section presentation for admissions/overview pages.
4. `sidebar`: Main section column paired with contextual school navigation, admission CTA, and verified campus contact panel.
5. `hero-first`: Hero-led home landing hierarchy with streamlined flow.
6. `grid`: Structured multi-block cadence suited to academics and campus facilities.
7. `editorial`: Reading rhythm suited to school identity and Principal's messages.

## Section Style Controls

Every section entry in `WebsitePage.content.sections` accepts typed layout controls (`sectionStyleSchema`):
- `spacing` (`compact` | `standard` | `comfortable` | `large`)
- `background` (`transparent` | `light` | `surface` | `primary` | `accent`)
- `alignment` (`left` | `center` | `right`)
- `containerWidth` (`narrow` | `standard` | `wide` | `full`)
- `columns` (`1` | `2` | `3` | `4`)
- `imagePlacement` (`left` | `right` | `top` | `background`)
- `animation` (`none` | `fade` | `fade-up` | `slide-in` | `scale` | `stagger`)
- `hideOnMobile` / `hideOnDesktop` booleans

Invalid custom CSS strings are impossible because all styling maps strictly to finite enum presets compiled by CSS attribute selectors inside `website-engine.css`.
