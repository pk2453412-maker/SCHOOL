# Digital Lesson Builder & Publication Architecture

Lessons (`lms_digital_lessons`) store immutable content snapshots inside `lms_lesson_revisions` referenced by `published_revision_id`.

## Content Safety
- Supported blocks: `HEADING`, `PARAGRAPH`, `RICH_TEXT`, `IMAGE`, `PDF`, `VIDEO`, `AUDIO`, `TABLE`, `FORMULA`, `CODE`, `OBJECTIVE`, `NOTE`, `PRACTICE_QUESTION`, `WORKSHEET`, `EXTERNAL_LINK`.
- `sanitizeLessonBlocks` strips `<script>...</script>`, `<style>`, `<iframe>`, inline `on*` event attributes, and `javascript:`/`data:text/html` URIs without executing arbitrary HTML/JS.
- Revisions preserve historical published content when a new draft edit is saved.
