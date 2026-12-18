# Visual QA architecture

The implementation is under `apps/web/src/server/qa/visual/` and uses the existing Vitest and `sharp` dependencies. It provides a typed scenario/result schema, role and ERP feature registry expansion, a Next.js page route inventory, a browser page adapter, deterministic readiness and motion handling, DOM layout analysis, PNG comparison, and controlled baseline candidate/approval storage.

The screenshot runner requires a fresh isolation attestation before it navigates. It captures the current page, stores layout findings and comparison results separately from functional results, records browser/OS/DPR/locale/theme and source revision, and never creates or approves a baseline automatically. Browser captures have not yet run in this checkout.
