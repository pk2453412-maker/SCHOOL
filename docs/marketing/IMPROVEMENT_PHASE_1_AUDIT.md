# Arclivo School Cloud — Improvement Phase 1 Audit

**Audit Date:** 15 December 2026  
**Scope:** Public Marketing Website (`apps/web/src/app/(marketing)` & `apps/web/src/features/marketing`)  
**Baseline Evidence:** [`phase1-before/`](./image-review/phase1-before/) captures across `320px`, `390px`, `768px`, `1024px`, `1440px`, and navigation menus (`Errors: 0`, `Broken Images: 0`, `Overflows: 0` structurally, with targeted visual/UX deficits documented below).

---

## 1. Visual & Experiential Findings (Before State)

### 1.1 Typography & Editorial Hierarchy
- **Repetitive Hero Formula:** Nearly every marketing page (`/` through `/about` and `/security`) repeats the exact same `h1` formula (`Phrase [Instrument Serif italic accent] phrase`), diluting the distinctiveness of `Instrument Serif` editorial moments.
- **Line Breaking & Wrapping Defects:**
  - At `1440px` and `1024px`, the homepage `h1` (`Schools are more than classrooms. So are we.`) breaks awkwardly into 4 lines leaving orphan fragments (`"So"` / `"are we."`).
  - At `1024px`, the navbar CTA `"Book a Demo"` wraps onto two lines (`Book a` / `Demo`), and the brand subtitle `"SCHOOL CLOUD"` wraps onto two lines (`SCHOOL` / `CLOUD`).
- **Compressing Quote vs Heading Scale (`Section02EditorialIntro`):** In Section 02, `"Manage. Educate. Connect."` places an italic serif span inside a tight display heading next to a pull-quote using the same `.marketing-editorial-quote` class, reducing clear primary-vs-secondary typographic contrast.

### 1.2 Motion & Interaction Choreography
- **Unused Motion Package:** `motion` (`^12.23.25`) is installed in `apps/web/package.json` but completely unused across `features/marketing/`.
- **Abrupt State Changes:** Switching tabs (`Section03SchoolDayStory`, `Section05ProductExperience`, `Section07MobileExperience`, `Section08RoleShowcase`, `Section09AutomationStory`, `SchoolErpCommandPage`, `LmsDigitalClassroomPage`, etc.), toggling FAQs (`Section12FaqAccordion`, `FaqDirectoryPage`), opening the mega menu (`MarketingHeader`), and scrolling sections into view happen instantaneously without spatial continuity or `prefers-reduced-motion`-respecting choreography.

### 1.3 Composition, Visual Rhythm & Empty/Boxy Regions
- **Sharp Rectangular Wireframe Sameness:** Excessive `0px`-radius rectangular `1px` borders across every module make several pages feel like technical wireframes rather than a warm, refined digital design studio experience.
- **Radius Inconsistency Across Public Pages:** `/contact`, `/book-demo`, and `/templates/[slug]` use `rounded-2xl`, `rounded-xl`, and `rounded-full` buttons/cards while the rest of the marketing site uses sharp rectangular corners.
- **Homepage Section 06 (Website Studio):** Renders 6 uniform plain white browser boxes containing only text lines and colored bars, lacking architectural campus imagery and layout diversity.
- **Homepage Section 07 & `/products/mobile-apps`:** Phone mockups are plain rectangular bordered boxes (`max-w-[260px] border-2`) rather than refined realistic mobile frames. On `/products/mobile-apps`, the portrait photograph (`school-mobile-experience.webp`) floats beside a single text box leaving noticeable vertical whitespace around it.
- **Homepage Section 03 (School Day):** Chapters 01–03 display authentic photography, whereas Chapters 04 (`evening-work`) and 05 (`leadership`) drop back to basic flat SVG shapes, creating a visual quality drop when stepping through the day.
- **Homepage Section 04 & Section 10 Diagrams (`EcosystemNetworkDiagram` & `InfrastructureBlueprint`):** Text inside SVG `viewBox` scales down on `320px`–`390px` viewports to ~6px height, becoming nearly unreadable on mobile. Similarly on `/product`, the floorplan SVG shrinks text on narrow screens.
- **`/templates` Gallery (16 Empty Plates):** Only 4 of the 20 school website templates (`modern-premium`, `heritage-school`, `creative-kindergarten`, `modern-global-academy`) display architectural imagery; the remaining 16 templates appear as empty white browser rectangles with only a colored top bar and two text lines.
- **`/products/website-builder` Literal Backticks:** Renders raw markdown backticks in preview copy (`` `modern-premium` ``).
- **`/products/finance` & `/products/attendance` Layout Voids:** On `/products/finance`, the single-sentence workflow stage panel creates a large empty white void beside the square/landscape photo. On `/products/attendance`, `teacher-classroom-attendance.webp` sits right-aligned inside a blank white strip with an empty left column.
- **`/pricing` Visual Hierarchy (Non-Commercial Logic):** In the recommendation summary box, the tier heading (`Comprehensive School Campus Tier`) and fallback status (`Quote on Request`) share nearly identical scale and vertical stacking without clear typographic separation.

### 1.4 Navigation & Mobile Experience
- **Mega Menu Badge Wrapping:** In `PlatformMegaMenu`, the `"Architecture Preview"` pill sits inline beside `"School Mobile Apps"`, forcing `"School Mobile / Apps"` to wrap awkwardly onto two lines.
- **Mobile Hero Ordering (`320px`–`768px`):** On the homepage, the selected wing detail card sits above the `CampusMasterIllustration` map, pushing the signature Connected Campus diagram below the initial viewport fold on phones; additionally, map labels hide on `<640px` (`hidden sm:inline-flex`), leaving only geometric icons.
- **Navbar Wrapping at `1024px`:** Tight horizontal gap causes `"Book a Demo"` and `"SCHOOL CLOUD"` to wrap at tablet-landscape width (`1024px`).

---

## 2. Phase 1 Improvement Priorities

1. **Generate & Integrate Targeted Realistic Imagery:** Fill genuine visual gaps in Homepage Section 03 Chapters 04 & 05, Section 08 / About editorial context, and the `/templates` gallery so every template plate and story chapter carries authentic Indian educational realism.
2. **Typography & Design Token Refinement:** Balance fluid `clamp()` sizing, fix `1024px` wrapping and `1440px` orphan breaks, standardize subtle `2px`/`6px` architectural corners across all public pages (including `/contact`, `/book-demo`, and `/templates/[slug]`), and calibrate `Instrument Serif` usage with intentional editorial restraint.
3. **Cinematic, Restrained Motion System:** Activate the installed `motion` library with `MotionConfig reducedMotion="user"` for hero entrances, viewport section reveals, shared `layoutId` active indicators, smooth `AnimatePresence` tab/panel transitions, accordion reveals, and animated campus conduits.
4. **Responsive Diagram & Mobile Composition Upgrades:** Replace mobile-shrinking text-heavy SVGs in Ecosystem, Infrastructure, and Platform Directory with responsive hybrid HTML+SVG architectural layouts legible at `320px`–`1920px`, and refine mobile hero ordering and spacing.
5. **Page-by-Page Differentiation & Polish:** Eliminate empty voids on Finance, Attendance, and Mobile Apps pages; elevate phone/browser showcase frames; enrich Homepage Section 06 and `/templates`; and polish header, mega-menu, mobile drawer, and footer hierarchy without touching CRM logic, sales pipelines, ERP internals, or tenant school themes.
