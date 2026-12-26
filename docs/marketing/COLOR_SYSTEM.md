# Public website colours

[Brand colours](../../apps/web/src/features/marketing/brand/identity.ts) supply the public CSS variables, the colour samples on `/brand` and the downloadable guide. Update the SVG artwork when the mark colours change.

| CSS variable | Hex | Use |
| --- | --- | --- |
| `--marketing-navy` | #0B2340 | Headlines, dark panels, primary controls |
| `--marketing-gold` | #FFCA62 | Key actions with navy text, the gate and short rules |
| `--marketing-ivory` | #FBF8F1 | Editorial backgrounds |
| `--marketing-paper` | #FFFFFF | Reading surfaces and text on navy |
| `--marketing-slate` | #4A5C70 | Body text and captions on paper or ivory |
| `--marketing-cobalt` | #3156D8 | Links and keyboard focus on light surfaces |

Use navy text on gold. For a secondary action choose an outlined button that inherits its surroundings. Keep warning and success messages distinguishable through labels as well as colour.

[Contrast tests](../../apps/web/src/features/marketing/tests/brand-identity.test.tsx) cover the text combinations above. Confirm legibility separately when placing text over photography.
