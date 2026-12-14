# Image Visual Review

The desktop and mobile comparisons are available in the [full-page screenshot gallery](C:/Users/pk245/.codex/visualizations/2026/12/14/01a275f1-a496-7e23-b049-665a22e1b613/arclivo-image-review/index.html). Each screenshot opens at its captured resolution.

## Responsive page review

| Width | Successful renders | Horizontal overflow | Broken images at measurement |
| ---: | ---: | ---: | ---: |
| 320 px | 26 | 0 | 0 |
| 390 px | 26 | 0 | 0 |
| 768 px | 26 | 0 | 0 |
| 1024 px | 26 | 0 | 0 |
| 1440 px | 26 | 0 | 0 |
| 1920 px | 26 | 0 | 0 |

Chrome rendered 156 of 156 page-and-viewport runs, covering 26 routes in the final audit. The baseline opened 85 sitemap routes. The screenshot gallery pairs the original captures with the final views, and records the tested viewport on each image.

- before 1440 px captures · 56 saved full pages.
- after 1440 px captures · 26 saved full pages.
- before 390 px captures · 56 saved full pages.
- after 390 px captures · 26 saved full pages.

All 104 gallery links were checked against the captured files. The viewport sweep validates layout after resizing. Photo files and responsive transport were verified separately, since lazy photos can remain deferred until scrolled into view.

The editorial photographs have their own layout space, with no text superimposed. Cropping was reviewed against the subjects in the homepage story, school profiles and the architectural preview frames. Mobile adjustments include the Website Builder layout, school-group identifiers and the homepage mobile showcase at 320 px.

## Functional checks

- School day photography and SVG chapter fallback · passed.
- School profile photo switching · passed.
- Fictional campus network and photo switching · passed.
- Live template preview navigation and breakpoint · passed.
- Interactive website builder preview · passed.
- ERP module demo · passed.
- LMS progression · passed.
- Attendance timeline · passed.
- HR employee lifecycle · passed.
- Examination workflow · passed.
- Automation canvas · passed.
- Analytics datasets · passed.
- Finance inputs and workflow · passed.
- Mobile app branding and role switchers · passed.
- Pricing configurator term · passed.
- Public school fixture host and scoped media · unverified in this run.
- Mobile menu and article navigation · passed.
- Demo booking form and local confirmation · passed.
- Contact form and local confirmation · passed.
- All 34 marketing tests passed in the serial validation run.
- ESLint on the 31 changed TypeScript and TSX files completed with zero errors and zero warnings.
- Full web lint reports existing errors in portal and administration code.
- All 156 route-and-width checks returned HTTP 200, retained the expected canonical URL and fitted the viewport.
- All 30 local WebP endpoints returned the expected format and byte count. Next.js served the 384 px homepage courtyard candidate as a 20,952 B WebP.
- HR employee lifecycle switching passed on retry after the client finished hydrating.
- The local school-domain fixture returned HTTP 500 with a proxy socket error. Live tenant routing remains unverified.

The form checks use local synthetic confirmations. The school-routing check uses the dedicated development fixture.

## Browser performance

| Capture | Page | Lighthouse profile | Performance | LCP | CLS |
| --- | --- | --- | ---: | ---: | ---: |
| before | home | mobile | 60 | 1.41 s | 0.000 |
| after | home | mobile | 70 | 1.65 s | 0.000 |


In the local Chrome opening view, the 390 px homepage recorded 4.79 s LCP and 0 CLS. The 1440 px view recorded 5.29 s LCP and 0 CLS. The courtyard used a 384 px candidate in its 350 px mobile slot.

These are local lab measurements. The browser audit separately records loading behavior before scrolling on every captured page. The homepage requested 0 new photographs during the opening view at the tested widths.

## Evidence files

- [Before render results](C:/Users/pk245/.codex/visualizations/2026/12/14/01a275f1-a496-7e23-b049-665a22e1b613/arclivo-image-review/before.json)
- [Responsive Chrome results](C:/Users/pk245/.codex/visualizations/2026/12/14/01a275f1-a496-7e23-b049-665a22e1b613/arclivo-image-review/responsive-final.json)
- [Selected image proofs](C:/Users/pk245/.codex/visualizations/2026/12/14/01a275f1-a496-7e23-b049-665a22e1b613/arclivo-image-review/contact-sheet-1.jpg)
- [Asset sizes and generation prompts](IMAGE_ASSET_MANIFEST.md)
