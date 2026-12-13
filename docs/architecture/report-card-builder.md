# Report Card Builder & Template Architecture

## Unified Rendering Pipeline
- Provides 10 configurable layout presets (`MODERN_ACADEMIC`, `CLASSIC_SCHOOL`, `MINIMAL_PROFESSIONAL`, `PRIMARY_SCHOOL`, `KINDERGARTEN_PROGRESS`, `SECONDARY_SCHOOL`, `SENIOR_SECONDARY`, `COMPETENCY_BASED`, `TERM_WISE_PROGRESS`, `ANNUAL_CONSOLIDATED`) decoupled completely from result calculation math.
- Renders immutable A4/Landscape PDFs stored privately in `@arclivo/storage` under `report-cards/`.
- Enforces `ReportCardRevision` tracking and supersedes prior cards upon authorized post-publication revisions.
- Never renders draft/unpublished results to students or guardians.
