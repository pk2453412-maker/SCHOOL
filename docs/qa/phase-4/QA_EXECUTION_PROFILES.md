# Approved QA execution profiles

The server accepts only profile IDs declared in `apps/web/src/server/qa/control-center/profile-registry.ts`. Request bodies are strict and reject command, path, URL, or argument overrides.

| ID | Fixed Vitest config | Scope | State |
| --- | --- | --- | --- |
| `visual-primitives` | `vitest.visual.config.ts` | Existing Phase 3 visual registry/source checks | Source suite only; screenshot comparison is not wired |
| `student-documents` | `vitest.documents.config.ts` | Fictional student ID/certificate PDF and PNG structural checks | Does not include employee, fee, report card, or other document types |
| `website-builder` | `packages/website-builder/vitest.config.ts` | Existing website registry, renderer, responsive, and accessibility source tests | No real browser screenshots |
| `accessibility-source` | `vitest.accessibility.config.ts` | Existing renderer accessibility source test file | Does not establish page-level accessibility |

Test counts are deliberately unknown until Vitest emits real events. No role/module, all-functional, full-regression, cross-browser, Playwright, or device preset is advertised because a matching reviewed runner is absent in the inspected repository.
