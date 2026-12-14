# Phase 4 Bug Fix History

| Issue | Priority | Change | Verification |
|---|---|---|---|
| Template studio overflowed beyond narrow page width. | High | Added minimum-width boundaries to the grid, controls and preview; constrained the preview frame. | Browser checks: 390px viewport produced 375px layout/document width; 320px produced 305px (15px scrollbar). |
| Guided demo had a nested `<main>` and repeated page-level heading. | Medium | Embedded product panels now render as labelled sections with second-level hero headings. | 30 marketing tests pass; all seven live product stops have one main and one page-level h1. |
| Template studio nested a second `<main>` from the website renderer. | Medium | Added a renderer option to use a labelled preview section in the studio. | Component regression and browser landmark checks pass. The fictional home preview has its own heading inside the labelled region. |
| Unknown marketing slugs showed generic framework styling. | Medium | Added marketing-only branded not-found and error boundaries. | Unknown and draft slugs return 404; browser showed recovery links and one main landmark. |
| Template studio home selector showed an opaque identifier. | Medium | Uses the readable “Home” label and a fictional school name. | Template unit test and live preview inspection. |
| Preview links could leave the studio. | Medium | Captures internal clicks, selects supported preview pages and prevents leaving the studio. | Regression test and live About-page click; studio URL remained unchanged. |
| Sitemap omitted static/catalog marketing paths. | Medium | Added an explicit public path builder for static and published template/help/resource paths. | Pure builder tests; local sitemap and 85-route sweep. |
| Marketing metadata lacked a safe base URL and original share art. | Medium | Added scoped `APP_URL` fallback, OG/Twitter artwork and web-browser schema. | Browser parsed JSON-LD; local OG PNG returned HTTP 200 and is 1200×630. |
| Next 16 development command did not match configured Webpack build. | Low | Changed web dev command to `next dev --webpack`. | Started local app in Webpack mode; production Webpack build passed. |

The first visual inspection suggested desktop hero clipping. A later 1440×900 browser screenshot showed the hero artwork and navigation fit; that observation was withdrawn and is not listed as a fixed defect.
