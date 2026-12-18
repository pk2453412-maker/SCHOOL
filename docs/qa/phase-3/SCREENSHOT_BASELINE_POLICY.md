# Screenshot baseline policy

Normal visual runs compare against approved PNG files and emit current screenshots, pixel difference images, affected pixel counts/regions, thresholds, and review state. Missing baselines remain `BASELINE_MISSING`; changes remain reviewable candidates. A run never overwrites an approved screenshot.

Use `pnpm qa:baseline:prepare -- --visual-test-id <registry-id> --run-id <run-id>` to create a candidate from run evidence. Review it with `pnpm qa:baseline:list`, then explicitly approve one candidate with `pnpm qa:baseline:approve -- --id <candidate-id> --by <reviewer> --reason <reason>`. Approval records the reviewer and reason. Baselines belong to a fixed browser/OS/font/DPR environment; maintain separate sets when those differ.
