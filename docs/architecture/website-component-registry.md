# Website Component Registry

The central allowlisted registry lives in `packages/website-builder/src/registry/`. Database configuration may select only explicitly registered keys and versions; dynamic imports or database-stored React/JS strings are prohibited.

## Registered Components (`websiteComponentRegistry` — 25 Section Types)

### Hero Engine (`packages/website-builder/src/components/heroes/`)
1. `hero.full-width` — Full-width campus photograph/canvas with accessible contrast overlay and dual CTAs (`HeroFullWidth`).
2. `hero.split-image` — Split copy + highlights column alongside landscape school imagery (`HeroSplitImage`).
3. `hero.slider` (Premium) — Keyboard-accessible slide carousel with `ArrowLeft`/`ArrowRight`, pause/play control, and `prefers-reduced-motion` support (`HeroSlider`, `HeroSliderClient`).
4. `hero.creative` — Playful rounded badge layout designed for kindergarten and pre-primary schools (`HeroCreative`).
5. `hero.minimal` — Clean typographic academic hero restrained to editorial lines and optional founded year pill (`HeroMinimal`).

### Identity, Academics, Facilities, Community & Contact
6. `about` (`AboutSection`)
7. `principal-message` (`PrincipalMessageSection`)
8. `statistics` (`SchoolStatisticsSection`)
9. `mission-vision` (`MissionVisionSection`)
10. `academic-programs` (`AcademicProgramsSection`)
11. `facilities-grid` (`FacilitiesGridSection`)
12. `campus-highlights` (`CampusHighlightsSection`)
13. `why-choose-us` (`WhyChooseUsSection`)
14. `teacher-highlights` (`TeacherHighlightsSection`)
15. `achievements` (`AchievementsSection`)
16. `testimonials` (`TestimonialsSection`)
17. `gallery-grid` (`GalleryGridSection` + keyboard lightbox viewer)
18. `gallery-masonry` (Premium — `GalleryMasonrySection` + lightbox viewer)
19. `events-list` (`EventsListSection`)
20. `announcements` (`AnnouncementsListSection`)
21. `admission-cta` (`AdmissionCtaSection`)
22. `faq` (`FaqSection` + accessible accordion toggle `FaqAccordionClient`)
23. `contact` (`ContactSection` displaying verified public campus contact fields only)
24. `social-links` (`SocialLinksSection`)
25. `rich-text` (`RichTextSection` + safe React AST parser `parseSafeRichText`)

## Header & Footer Registries
- **`headerRegistry`** (`packages/website-builder/src/registry/header-registry.ts`): `classic`, `modern`, `academic`, `minimal`.
- **`footerRegistry`** (`packages/website-builder/src/registry/footer-registry.ts`): `classic`, `modern`, `academic`, `contact`.

## Schema Versioning & Deterministic Migrations
- Each `WebsiteComponentDefinition` includes `key`, `version`, `category`, `configSchema` (strict Zod object), `defaultConfig`, `supportedVariants`, `supportedResponsive`, `previewMetadata`, `editorFields`, `mediaRequirements`, and `accessibilityRequirements`.
- Legacy Phase 1–10 keys (`hero`, `text`, `feature_grid`, `image_banner`, `call_to_action`, `notice`, `gallery`, `contact_card`) and legacy aliases (`title`, `ctaLabel` for heroes, `hero.split-image` `primaryButton`) are deterministically upgraded via `migrateSectionEnvelope()` (`packages/website-builder/src/migrations/component-migrations.ts`).
