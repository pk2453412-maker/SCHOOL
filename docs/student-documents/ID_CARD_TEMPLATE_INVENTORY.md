# ID Card Template Inventory

All 10 built-in CR80 templates are defined in `packages/students/src/documents/id-card-templates.ts` (`ID_CARD_TEMPLATE_PRESETS`) with distinct geometric headers, typography pairings, photo framing, and front/back compositions.

| # | Key | Display Name | Category | Default Orientation | Physical Size (mm) | Default Font | Photo Frame & Position | QR Placement | Visual Composition Summary |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `classic-academic` | Classic Academic | `CLASSIC` | `PORTRAIT` | `53.98 × 85.60` | `inter` (600) | `rounded`, `center` | `back-bottom-right` | Arched navy crest gradient header, gold double rule, centered formal portrait & metadata block, dark navy footer strip |
| 2 | `modern-cobalt` | Modern Cobalt | `MODERN` | `LANDSCAPE` | `85.60 × 53.98` | `dm-sans` (600) | `rounded`, `left` | `back-bottom-right` | Diagonal cobalt vector shard sweep with left-anchored student frame inside gradient panel and crisp right tabular metadata |
| 3 | `navy-gold` | Premium Navy & Gold | `PRESTIGE` | `PORTRAIT` | `53.98 × 85.60` | `libre-baskerville` (700) | `circle`, `center` | `back-bottom-right` | Warm ivory parchment body, metallic gold separator bands, centered school crest pill, double-ring circular portrait |
| 4 | `minimal-white` | Minimal White | `MODERN` | `LANDSCAPE` | `85.60 × 53.98` | `inter` (600) | `rect`, `left` | `front-bottom-right` | Swiss editorial layout with crisp left accent bar, subtle hairline rules, sharp rectangular photo box, front QR |
| 5 | `heritage-burgundy` | Heritage Burgundy | `PRESTIGE` | `PORTRAIT` | `53.98 × 85.60` | `playfair-display` (700) | `rounded`, `center` | `back-bottom-right` | Collegiate burgundy masthead with pediment wedge geometry, warm parchment surface, serif name hierarchy |
| 6 | `emerald-academy` | Emerald Academy | `CLASSIC` | `LANDSCAPE` | `85.60 × 53.98` | `manrope` (600) | `rounded`, `right` | `back-bottom-right` | Stepped emerald architectural top header, right-aligned portrait cutout, left metadata block & deep forest footer bar |
| 7 | `primary-creative` | Primary School Creative | `CREATIVE` | `PORTRAIT` | `53.98 × 85.60` | `manrope` (700) | `circle`, `center` | `back-bottom-right` | Sculpted Bezier wave header & golden bottom wave footer, friendly pastel orb accents, circular portrait ring |
| 8 | `international-school` | International School | `MODERN` | `LANDSCAPE` | `85.60 × 53.98` | `dm-sans` (600) | `square`, `left` | `front-bottom-right` | Passport-credential dual-tone header, subtle concentric meridian arcs, square framed portrait, scannable front QR |
| 9 | `executive-horizontal` | Executive Horizontal | `PRESTIGE` | `LANDSCAPE` | `85.60 × 53.98` | `inter` (600) | `rounded`, `right` | `back-bottom-right` | Full-height indigo vertical spine with 90°-rotated vertical credential label, orange gold trim strip, right photo slot |
| 10 | `modern-geometric` | Modern Geometric | `CREATIVE` | `PORTRAIT` | `53.98 × 85.60` | `dm-sans` (700) | `rounded`, `left` | `back-bottom-right` | Faceted translucent prism polygon header, left-aligned portrait paired with highlighted credential summary box |

## Custom School Templates

Schools can clone, style-customize, and persist unlimited tenant-scoped custom ID card templates into `"identity_card_templates"`, tracking sequential `"version"` numbers (`v1`, `v2`, ...) and marking a default school template without mutating previously issued cards (`student_identity_cards.card_snapshot` stores the immutable point-in-time design snapshot).
