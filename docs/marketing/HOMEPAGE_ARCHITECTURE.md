# Homepage Architecture (14 Editorial Sections)

[`ConnectedCampusHomePage.tsx`](../../apps/web/src/features/marketing/homepage/ConnectedCampusHomePage.tsx) composes 13 alternating narrative sections terminated by `MarketingFooter`:

1. **Interactive Campus Hero (`Section01CampusHero`):** 40/60 asymmetrical layout pairing editorial typography (`Manrope` + `Instrument Serif`) and live wing detail panel with `CampusMasterIllustration` and architectural chapter strip (`#campus`).
2. **Editorial Brand Introduction (`Section02EditorialIntro`):** Full-bleed thesis *"Manage. Educate. Connect."* on `#FFFFFF` with asymmetric right commentary (`#platform-overview`).
3. **Interactive School-Day Story (`Section03SchoolDayStory`):** Dark-mode chronological chapter switcher (`07:30 AM` to `06:00 PM`) showing illustrative campus operational continuity (`#school-day`).
4. **Connected Product Ecosystem (`Section04ProductEcosystem`):** Technical network diagram bridging operations, instruction, websites, and community portals over one PostgreSQL core (`#ecosystem`).
5. **Interactive Product Experience (`Section05ProductExperience`):** Six-module workbench switcher (`Overview`, `Academics`, `Attendance`, `Fees`, `Learning`, `Reports`) with illustrative framed UI panels (`#product-experience`).
6. **Website Design Studio (`Section06WebsiteStudio`):** Proportional template previews backed by verified template keys inside `@arclivo/website-builder` (`#website-studio`).
7. **School-Branded Mobile Apps (`Section07MobileExperience`):** Interactive fictional school brand switcher (`Sunrise`, `Oxford Intl`, `Green Valley`) rendering side-by-side Android Direct APK and iPhone Safari PWA concepts with clear Architecture Preview disclosures (`#mobile-apps`).
8. **Role-Based Experiences (`Section08RoleShowcase`):** Five interactive school roles highlighting server-enforced access boundaries (`#roles`).
9. **Automation Story (`Section09AutomationStory`):** Conceptual trigger-to-delivery diagram for absence notices and fee receipts (`#automation`).
10. **Platform Infrastructure & Security (`Section10InfrastructureSecurity`):** Factual architectural security blueprint pairing PostgreSQL RLS, RBAC, storage separation, and child safeguarding (`#infrastructure`).
11. **Onboarding Journey (`Section11OnboardingJourney`):** Four horizontal rollout milestones (`01` to `04`, `#onboarding`).
12. **Editorial FAQ (`Section12FaqAccordion`):** Sticky introduction paired with accessible ARIA disclosures (`#faq`).
13. **Final Conversion Experience (`Section13ConversionCta`):** High-contrast Cobalt `#3156D8` band connecting school teams to `/login` and onboarding safeguards without fabricated lead forms (`#book-demo`).
14. **Enterprise Footer (`MarketingFooter`):** Oversized typographic wordmark and structured sitemap across verified routes.
