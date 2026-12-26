# Arclivo public homepage and tour

[ConnectedCampusHomePage](../../apps/web/src/features/marketing/homepage/ConnectedCampusHomePage.tsx) composes the public homepage. The public marketing layout supplies the existing header and footer. Homepage styles live in `hero.module.css` and `home.module.css`. The tour adds `guided-tour/tour.module.css` and reuses the public photo, link and tab components.

## Visitor journey

| Area | What visitors can do |
| --- | --- |
| Opening photograph | Switch between four moments in a school day, book a demo, open the product tour or jump directly to five school functions. |
| Product preview | Choose the school office, principal, teacher, parent or student to see an example of that person’s day. |
| School day | Follow seven events from morning pickup through the evening update. |
| School ERP | Explore eight categories or switch to an interactive campus map. |
| Teaching, finance and transport | Open subject pages or choose a bus stop to inspect pickup and drop-off details. |
| School community | Select one of six audiences and open a related solution. |
| Mobile and website previews | Choose a sample school, explore six family workflows or preview one of six school website designs. |
| Rollout and pricing | Review school group, privacy and setup information. Open the calculator, pricing page or quote request. |
| Questions and consultation | Expand individual answers, visit help or arrange a walkthrough. |

## Data and interaction

- The examples use local sample data and the project’s school photographs. Selecting a role changes only the public preview.
- The server supplies approved plans through `getPublicPublishedPlans`. The homepage shows monthly figures only when a monthly price is available. It offers a quote for other arrangements.
- English and Hindi are available for the main navigation, homepage copy, module descriptions and FAQ. Some example records, model schools, template names and preview text remain in English.
- The hero changes on request. Keyboard users can move through tab groups using arrow keys, Home and End. Motion respects reduced-motion preferences.
- The [guided tour](../../apps/web/src/features/marketing/guided-tour/GuidedTourPageClient.tsx) uses the existing ten chapters and role filters. Chapter and step changes stay in the browser. Escape leaves fullscreen.

## Review

Run the marketing tests, then check the homepage and tour at phone, tablet and desktop widths. Try the language switch, change the active preview, open a campus location, check a bus stop and step through the tour. [Phase 3 screenshots](../../artifacts/arclivo-phase-3/) include both desktop and phone views.
