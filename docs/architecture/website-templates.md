# Website Templates

## Reusable Versioned Templates (`packages/website-builder/src/templates/template-definitions.ts`)

Four complete, database-persisted templates share the exact same `@arclivo/website-builder` component registry and renderer:

| Key | Category | Header | Footer | Color Direction | Target School Profile |
| --- | --- | --- | --- | --- | --- |
| `modern-premium` | `premium` | `modern` | `classic` | Navy & White w/ Gold accent | Private & international K-12 campuses |
| `creative-kindergarten` | `kindergarten` | `modern` | `contact` | Playful Sky, Rose & Warm Yellow | Pre-primary, nursery & early years |
| `classic-academic` | `academic` | `academic` | `academic` | Maroon, Cream & Heritage White | Traditional academies & legacy trusts |
| `modern-minimal` | `modern` | `minimal` | `modern` | Crisp Emerald Green & Slate | Contemporary inquiry academies |

Each template defines default theme tokens, header/footer config, 7 foundation pages (`Home`, `About`, `Academics`, `Admissions`, `Facilities`, `Gallery`, `Contact`), layout assignments, navigation items, and sample school copy. Database catalog state is stored in `WebsiteTemplate` and versioned snapshots in `WebsiteTemplateVersion`.

## Non-Destructive Template Application

Applying a template via `applySchoolWebsiteTemplate()` or `applyPlatformWebsiteTemplate()`:
- Updates the school's **draft** configuration (`templateKey`, `templateVersion`, settings, and optionally theme/header/footer) without mutating the active published release.
- Creates only missing foundation pages by default; existing customized school pages are preserved unless `overwriteExistingPages: true` is explicitly passed, in which case previous page content is saved in `WebsiteRevision` first.
- Validates subscription template/feature entitlements before application.
