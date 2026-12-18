# Visual test registry

`buildVisualTestRegistry()` links active entries from the actual ERP module registry to default role templates and expands theme, language, and viewport dimensions. IDs include feature, role, theme, language, and viewport. Every scenario carries a fixture name, browser, screenshot type, comparison thresholds, baseline state, latest result, and evidence references.

The generated inventory is `artifacts/qa/visual-runs/inventory/phase3-visual-coverage.json`. It records all 580 discovered page routes; 146 map to an ERP feature ID and 434 still need a feature registry link. The current complete module matrix has 48,708 combinations, all `BLOCKED` pending safe browser execution. Do not interpret a blocked record as a pass.
