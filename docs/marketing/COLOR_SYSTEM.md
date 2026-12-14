# Marketing Color System

## Tokens & Measured Contrast Pairing

Defined under `.marketing-theme` in [`marketing.css`](../../apps/web/src/features/marketing/styles/marketing.css):

| Token | Value | Purpose | Primary Contrast Pair |
|---|---|---|---|
| `--marketing-background` | `#F5F3EE` | Warm ivory editorial canvas | `#161B22` ink (`> 14:1`), `#565D69` muted (`> 5.5:1`) |
| `--marketing-surface` | `#FFFFFF` | Framed preview cards & studio surfaces | `#161B22` ink, `#565D69` muted |
| `--marketing-ink` | `#161B22` | Primary headings & dark section base | `#FFFFFF` on dark (`> 16:1`), `#AEB6C1` muted |
| `--marketing-muted` | `#565D69` | Secondary narrative body text (calibrated for crisp WCAG AA readability on `#F5F3EE` and `#FFFFFF`) | — |
| `--marketing-primary` | `#3156D8` | Cobalt primary actions & architectural accents | `#FFFFFF` button text (`~6.4:1`) |
| `--marketing-primary-hover` | `#2746B9` | Interactive cobalt hover/active state | `#FFFFFF` button text |
| `--marketing-mint` | `#BCE6CB` | Landscaped courtyard & status pills | `#0F3B24` foreground ink |
| `--marketing-amber` | `#FFCB70` | Warm architectural markers & finance highlights | `#3D2800` / `#161B22` foreground ink |
| `--marketing-border` | `#DCDCD5` | Fine technical section hairlines | Structural edge |
| `--marketing-dark-surface` | `#161B22` | Section 03 story, provisioning card & footer | `#FFFFFF` & `#AEB6C1` |
