# Public website typography

[Font setup](../../apps/web/src/features/marketing/styles/fonts.ts) uses Next.js to serve the fonts with the website. The [marketing stylesheet](../../apps/web/src/features/marketing/styles/marketing.css) controls size, spacing and language-specific settings.

| Role | Class | Typeface | English range at a 16px root |
| --- | --- | --- | --- |
| Main headline | `marketing-hero-h1` | Newsreader | 46–80px on larger screens, 40–64px on phones |
| Page title | `marketing-hero-h1-compact` | Newsreader | 38–66px |
| Section title | `marketing-section-h2` | Newsreader | 33–54px |
| Short emphasis | `marketing-serif-emphasis` | Newsreader Italic | Inherits size |
| Subheading | `marketing-h3` | Inter | 20–30px |
| Introduction | `marketing-lead` | Inter | 16–19px |
| Buttons and labels | `marketing-action` | Inter | 14–15px |

Save italics for a single phrase. Use sentence case for headlines. Keep captions direct, and leave room for numbers and school names to wrap.

Hindi uses Noto Sans Devanagari with upright emphasis, natural spacing and extra line height. Check both scripts at the smallest supported width. The Latin font stays first for English words within Hindi copy.
