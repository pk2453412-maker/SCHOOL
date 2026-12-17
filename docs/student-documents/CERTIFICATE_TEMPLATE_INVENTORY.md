# Certificate Template Inventory & Type Catalog

## 1. Visual Certificate Template Collection (12 Original Designs)

Presets are implemented in `packages/students/src/documents/certificate-templates.ts` (`CERTIFICATE_TEMPLATE_PRESETS`).

| # | Key | Template Name | Category | Default Format | Heading Font | Body Font | Border Style | Composition Architecture |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `royal-academic` | Royal Academic | `PRESTIGE` | `A4_LANDSCAPE` | `playfair-display` | `libre-baskerville` | `ornate` | Warm ivory parchment ground, navy & gold corner filigree squares, top-center logo & centered crest watermark |
| 2 | `classic-institutional` | Classic Institutional | `FORMAL` | `A4_PORTRAIT` | `libre-baskerville` | `inter` | `double` | Left-aligned official masthead, double outer rule, structured institutional metadata ledger & bottom verification strip |
| 3 | `modern-minimal` | Modern Minimal | `FORMAL` | `A4_LANDSCAPE` | `dm-sans` | `inter` | `minimal` | Architectural indigo left spine stripe, minimalist Swiss spacing, no distracting watermark/ornaments |
| 4 | `navy-gold` | Navy and Gold | `PRESTIGE` | `A4_LANDSCAPE` | `playfair-display` | `libre-baskerville` | `ornate` | Deep navy gallery top header band, inset rounded white crest badge, stepped gold inner frame |
| 5 | `emerald-heritage` | Emerald Heritage | `PRESTIGE` | `A4_LANDSCAPE` | `playfair-display` | `manrope` | `classic` | Full-height emerald architectural side pillars trimmed in warm gold with cream parchment interior |
| 6 | `formal-letterhead` | Formal Letterhead | `FORMAL` | `A4_PORTRAIT` | `libre-baskerville` | `inter` | `classic` | Official Transfer & School Leaving masthead highlighting education board & affiliation metadata |
| 7 | `contemporary-achievement` | Contemporary Achievement | `ACHIEVEMENT` | `A4_LANDSCAPE` | `dm-sans` | `manrope` | `minimal` | Asymmetric indigo & saffron diagonal corner shards framing a clean highlighted citation box |
| 8 | `sports-excellence` | Sports Excellence | `ACHIEVEMENT` | `A4_LANDSCAPE` | `manrope` | `dm-sans` | `classic` | Bold varsity burgundy top & bottom edge bars with tapered gold speed ribbon chevron |
| 9 | `creative-participation` | Creative Participation | `CREATIVE` | `A4_LANDSCAPE` | `manrope` | `dm-sans` | `minimal` | Smooth sinusoidal top sky wave and warm orange-peach bottom wave curve |
| 10 | `elegant-serif` | Elegant Serif | `PRESTIGE` | `A4_LANDSCAPE` | `playfair-display` | `libre-baskerville` | `double` | Fine amber corner accents, editorial serif hierarchy, centered bottom signatory beneath the institutional seal |
| 11 | `academic-merit` | Academic Merit | `ACHIEVEMENT` | `A4_LANDSCAPE` | `playfair-display` | `inter` | `ornate` | Royal indigo outer top/bottom architectural bands crowned by a centered gold honor banner triangle |
| 12 | `traditional-ornamental` | Traditional Ornamental | `CREATIVE` | `A4_LANDSCAPE` | `libre-baskerville` | `libre-baskerville` | `ornate` | Terracotta & amber concentric geometric corner medallions and warm ceremonial vellum canvas |

## 2. Supported Certificate Types (16 Institutional Categories)

Catalog entries live in `packages/students/src/documents/variables.ts` (`CERTIFICATE_TYPE_CATALOG`).

| # | `CertificateType` | Display Name | Group | Requires Approval | Active Enrollment Guard | Recommended Template |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `BONAFIDE` | Bonafide Certificate | `STATUTORY` | Yes | **Yes (Strict)** | `classic-institutional` |
| 2 | `TRANSFER` | Transfer Certificate | `STATUTORY` | Yes | No (Preserves history without auto-withdrawing on preview) | `formal-letterhead` |
| 3 | `SCHOOL_LEAVING` | School Leaving Certificate | `STATUTORY` | Yes | No | `formal-letterhead` |
| 4 | `ENROLLMENT_CONFIRMATION` | Enrollment Confirmation | `ACADEMIC_ENROLLMENT` | Yes | **Yes** | `classic-institutional` |
| 5 | `CHARACTER` | Character Certificate | `STATUTORY` | Yes | No | `classic-institutional` |
| 6 | `STUDY` | Study Certificate | `ACADEMIC_ENROLLMENT` | Yes | No | `modern-minimal` |
| 7 | `ACHIEVEMENT` | Achievement Certificate | `ACHIEVEMENT_AWARD` | Yes | No | `contemporary-achievement` |
| 8 | `PARTICIPATION` | Participation Certificate | `ACHIEVEMENT_AWARD` | No | No | `creative-participation` |
| 9 | `ACADEMIC_EXCELLENCE` | Academic Excellence Certificate | `ACHIEVEMENT_AWARD` | Yes | No | `royal-academic` |
| 10 | `SPORTS_ACHIEVEMENT` | Sports Achievement Certificate | `ACHIEVEMENT_AWARD` | Yes | No | `sports-excellence` |
| 11 | `ATTENDANCE` | Attendance Certificate | `ACADEMIC_ENROLLMENT` | Yes | No | `emerald-heritage` |
| 12 | `COURSE_COMPLETION` | Course Completion Certificate | `ACADEMIC_ENROLLMENT` | Yes | No | `navy-gold` |
| 13 | `MERIT` | Merit Certificate | `ACHIEVEMENT_AWARD` | Yes | No | `academic-merit` |
| 14 | `APPRECIATION` | Appreciation Certificate | `ACHIEVEMENT_AWARD` | No | No | `elegant-serif` |
| 15 | `CONDUCT` | Conduct Certificate | `STATUTORY` | Yes | No | `classic-institutional` |
| 16 | `CUSTOM` | Custom Certificate | `CUSTOM` | Yes | No | `traditional-ornamental` |
