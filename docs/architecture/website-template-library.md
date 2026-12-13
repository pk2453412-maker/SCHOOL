# Phase 13 Architecture: Enterprise School Website Template Library

## Multi-School Reusable Template Model

Every school selects and customizes one of **20 complete 7-page website templates** stored cleanly in `packages/website-builder/src/templates/` and driven entirely by database configuration inside the centralized Next.js renderer:

### Categories (20 Templates Total)

1. **Premium (4)**: `modern-premium`, `luxury-private`, `modern-global-academy`, `premium-institution`
2. **Traditional Academic (4)**: `classic-academic`, `cbse-academic`, `icse-academic`, `heritage-school`
3. **Kindergarten & Early Years (4)**: `creative-kindergarten`, `playful-preschool`, `little-learners`, `montessori-inspired`
4. **Modern (4)**: `modern-minimal`, `bold-contemporary`, `science-technology`, `future-learning`
5. **Specialized (4)**: `residential-boarding`, `sports-academy`, `rural-community`, `multi-branch-group`

Templates referencing curriculum styles (`cbse-academic`, `icse-academic`) provide academic structural presets only and never claim official accreditation or board affiliation.

## Included 7-Page Structure & Variations

Every template generates valid configuration for `home`, `about`, `academics`, `admissions`, `facilities`, `gallery`, and `contact`, utilizing all 10 registered header variants, all 10 footer variants, and diverse section combinations across all 132 components.

Each template defines `variations` (`WebsiteTemplateVariation[]`) specifying curated palette and font pairs (e.g., *Modern Premium* provides *Navy & Gold*, *Blue & White*, *Emerald & Cream*, and *Charcoal & Silver*). Selecting a variation updates theme design tokens without duplicating template blueprints.

## Safe Template Application & Checkpoint Recovery

Applying a template through `TemplateGalleryBrowser` or `/api/v1/website-builder/websites/[id]/apply-template`:

1. Verifies user RBAC permission and commercial template entitlement (`assertTemplateEntitled`).
2. Captures an automatic recoverable `WebsiteEditorCheckpoint` snapshot of the existing draft.
3. Updates only the school's active **draft** theme, settings, navigation, and optional draft pages. Live published `WebsiteRelease` records remain completely untouched until an authorized release workflow runs.
