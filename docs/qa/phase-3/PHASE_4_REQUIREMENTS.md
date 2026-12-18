# Phase 4 integration requirements

Do not build the QA Control Center in Phase 3. Future integration should consume the versioned JSON records for scenario execution, visual comparisons, baseline status and approval metadata, viewport coverage, DOM layout findings, template/section discovery, actual generated document references, PDF physical dimensions, accessibility results, and regression history.

The control center must display `BLOCKED`, missing-baseline, pending-review, failed, and passed states distinctly; it must not turn absent results into passes. Baseline approvals remain explicit. Any command selection must resolve only to validated registry identifiers and must not expose unrestricted shell execution. Protect private screenshot/document artifacts with authenticated access and retention controls.
