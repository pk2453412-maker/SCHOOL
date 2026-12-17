# Certificate Design System

Arclivo Certificate Design & Issuance Studio (`http://localhost:3000/portal/students/certificates`) couples strict institutional document governance with vector-crisp editorial typography across 16 certificate types and 12 distinct visual layouts.

## Separation of Statutory vs Decorative Documents

Certificate layouts and validation rules differentiate between **formal/statutory certificates** and **achievement/creative certificates**:

- **Formal / Statutory (`CLASSIC_INSTITUTIONAL`, `FORMAL_LETTERHEAD`, `MODERN_MINIMAL`)**:
  - Used for `BONAFIDE`, `TRANSFER`, `SCHOOL_LEAVING`, `ENROLLMENT_CONFIRMATION`, `CHARACTER`, `STUDY`, and `CONDUCT`.
  - Prioritize A4 Portrait legibility, left-aligned structured metadata ledgers, clean hairline or double rules, education board/affiliation metadata, and un-cluttered official signatory blocks.
- **Prestige / Achievement / Creative (`ROYAL_ACADEMIC`, `NAVY_GOLD`, `EMERALD_HERITAGE`, `CONTEMPORARY_ACHIEVEMENT`, `SPORTS_EXCELLENCE`, `CREATIVE_PARTICIPATION`, `ELEGANT_SERIF`, `ACADEMIC_MERIT`, `TRADITIONAL_ORNAMENTAL`)**:
  - Used for `ACADEMIC_EXCELLENCE`, `ACHIEVEMENT`, `PARTICIPATION`, `SPORTS_ACHIEVEMENT`, `ATTENDANCE`, `COURSE_COMPLETION`, `MERIT`, `APPRECIATION`, and `CUSTOM`.
  - Feature multi-layer gilded borders, mitered geometric corners, diagonal ribbons, curved celebration waves, and centered classical typography.

## Paper Formats & Print Margins

| Format Code | Paper Size (mm) | PDF Size (pt) | 200-DPI PNG Size (px) | Default Print Margin |
| :--- | :--- | :--- | :--- | :--- |
| `A4_LANDSCAPE` | `297 × 210` | `841.89 × 595.28` | `2339 × 1654` (samples rendered cleanly with exact aspect ratio) | `14–18 mm` |
| `A4_PORTRAIT` | `210 × 297` | `595.28 × 841.89` | `1654 × 2339` | `16 mm` |
| `A5_LANDSCAPE` | `210 × 148` | `595.28 × 419.53` | Scaled proportionally | `12–16 mm` |
| `A5_PORTRAIT` | `148 × 210` | `419.53 × 595.28` | Scaled proportionally | `12–16 mm` |
| `CUSTOM` | User-specified (mm) | `mm * 72 / 25.4` | Scaled proportionally | Configurable (`8–35 mm`) |

*Note*: Margin guides keep all borders, corner filigree, QR codes, institutional seals, and signatory rules inside normal non-borderless laser/inkjet printer printable areas.

## Safe Typed Variable & Content System

- Supported dynamic placeholders (`CERTIFICATE_VARIABLES`) cover `student.*` (`fullName`, `admissionNumber`, `rollNumber`, `className`, `sectionName`, `classSection`, `branchName`, `admissionDate`), `school.*` (`name`, `legalName`, `code`, `address`, `phone`, `email`, `educationBoard`, `affiliationNumber`), `academicSession.name`, `certificate.*` (`number`, `issueDate`, `purpose`, `achievement`, `eventName`, `eventDate`, `remarks`), and `signatory.*` (`name`, `designation`).
- Arbitrary HTML tags, script injections, `javascript:` URLs, and NUL bytes are stripped via `sanitizeCertificatePlainText()`.
- Unresolved placeholders and unknown variable keys are detected in real time by `interpolateCertificateText()` and block official issuance (`ISSUE` / `ISSUE_IMMEDIATELY`) while still allowing draft authoring.

## Curated Typography System

Heading & body font families support independent pairing across:
- `Playfair Display` (classical editorial display serif)
- `Libre Baskerville` (high-legibility statutory serif)
- `DM Sans` (crisp modern geometric sans)
- `Manrope` (warm human-centered sans)
- `Inter` (high-clarity tabular sans)
- Automatic mixed-script Devanagari shaping & fallback via `Noto Sans Devanagari` for bilingual English/Hindi student records.
