# Public Form & CMS Content Security

## Threat Controls
- **No Raw HTML / CSS / Script Persistence**: Rich-text circulars, notices, and event descriptions are stored as validated schema JSON (`RichTextDocument`) and stripped by `stripUnsafeHtmlMarkup` before rendering via React JSX (`RichTextSafeRenderer`).
- **XSS / CSP Alignment**: `apps/web/next.config.ts` keeps CSP `frame-src` strictly allowlisted to `'self'`, YouTube (`youtube.com`, `youtube-nocookie.com`), Vimeo (`player.vimeo.com`), OpenStreetMap, and Google Maps.
- **Anti-Spam & Replay Protection**: Public form submissions validate `website_hp` honeypot emptiness, per-IP fixed-window rate limits, `.strict()` Zod payloads, and SHA-256 idempotency digests (`idempotency_hash`).
- **CSV Formula Injection Prevention (CWE-1236)**: Exports use `escapeCsvCell` to prefix leading `=`, `+`, `-`, `@`, `\t`, or `\r` cells safely; bulk staff CSV imports (`parseCsvRowsForImport`) reject unsafe headers or `<script`/`javascript:` cells.
