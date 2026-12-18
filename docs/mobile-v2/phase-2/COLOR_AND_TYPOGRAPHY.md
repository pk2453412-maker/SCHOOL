# Color & Typography Specification (Phase 2)

## 1. Color Tokens (`src/design-system/tokens/palette.ts`)

### Light Theme (`LIGHT_BASELINE_PALETTE`)
- **Background**: `#F7F8FA`
- **Surface / Elevated Surface**: `#FFFFFF`
- **Muted Surface**: `#EEF0F4`
- **Primary Text**: `#101828`
- **Secondary Text**: `#667085`
- **Muted Text**: `#98A2B3`
- **Border / Divider**: `#E4E7EC` (`#D0D5DD` strong)
- **Primary Accent**: `#4338CA` (`#FFFFFF` foreground, `#EEF2FF` soft, `#C7D2FE` border)
- **Semantic Status**: Success `#16865D`, Warning `#B7791F` (Warning text `#8A530B` on `#FEF6E7` for >= 4.5:1 AA contrast), Error `#DC3545`, Info `#0369A1`

### Dark Theme (`DARK_BASELINE_PALETTE`)
- **Background**: `#101114`
- **Surface**: `#191B20`
- **Elevated Surface**: `#202226`
- **Muted Surface**: `#262930`
- **Primary Text**: `#F4F5F7`
- **Secondary Text**: `#A1A7B3`
- **Muted Text**: `#6F7685`
- **Border / Divider**: `#30343B` / `#2B2E35`
- **Primary Accent**: `#A5B4FC` (`#101114` foreground, `#232542` soft, `#4F46E5` border)
- **Semantic Status**: Success `#34D399`, Warning `#FBBF24` (text `#FCD34D` on `#2B2212`), Error `#F87171`, Info `#38BDF8`

### Accessible White-Label School Branding (`resolveAccessibleBrandAccent`)
- Accepts optional validated 6-digit hex school accent colors from `bootstrap.school`.
- Automatically mixes luminance step-by-step against `#FFFFFF` (Light) or `#191B20` (Dark) until foreground/surface contrast reaches `>= 4.5:1`, falling back cleanly to the accessible baseline indigo accent if unrecoverable, and automatically computes `#FFFFFF` or `#101114` button label text via `pickAccessibleForeground()`.

## 2. Typography Scale (`src/design-system/tokens/typography.ts` & `AppText.tsx`)
| Variant | Size / Line Height | Weight | Use Case |
| --- | --- | --- | --- |
| `screenTitle` | `24 / 30` | `700` | Auth headings (`Find your school`, `Sign in`), primary modal titles |
| `sectionTitle` | `18 / 24` | `600` | Header titles & profile display names |
| `rowTitle` | `15 / 21` | `500`–`600` | List rows, directory names, notification titles, empty state headings |
| `body` / `bodyMedium` | `15 / 21` | `400` / `500` | Form labels, body text, segmented tabs |
| `buttonLabel` | `15 / 20` | `600` | Primary, secondary, text, and floating action buttons |
| `meta` | `13 / 18` | `400` | Subtitles, supporting labels, inline error hints |
| `micro` | `12 / 16` | `500` | Section eyebrows, row metadata, badges, timestamps |
| `metric` | `28 / 34` | `700` | Dashboard & finance KPI numbers (`fontVariant: ["tabular-nums"]`) |

Devanagari Hindi text renders using system sans/Devanagari metrics with sufficient line height (`1.3x–1.4x`) to avoid vowel matra/ascender clipping.
