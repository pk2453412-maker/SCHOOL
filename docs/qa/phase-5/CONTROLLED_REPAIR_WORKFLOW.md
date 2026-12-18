# Controlled repair workflow

## Review path

1. Review an automatically grouped failure in `/admin/qa/bugs`; confirm its stable key, classification, affected module, source revision, related test, and occurrence evidence.
2. Change its lifecycle through the reviewed bug actions. Automated classification is provisional and does not confirm product behavior.
3. Generate a focused repair prompt and inspect the sanitized text. It includes the expected/actual behavior if known, error evidence, source scope, test references, regression requirements, acceptance criteria, and production-data protection instructions.
4. Copy the prompt to Codex and use the normal reviewed development workflow. The dashboard does not execute prompts or launch coding agents, and it cannot edit source files.
5. Associate the repair or pull request in normal project tracking. Run the fixed approved QA profile only after isolated environment verification.
6. Record a bug verification against the QA run. Resolve only with passing evidence; a later matching failure reopens the bug.

## Failure classes

The registry distinguishes application defects, test implementation, fixture, missing configuration, dependency, environment, resource exhaustion, flaky tests, and unknown. Group identity is stable per test key and failure class; each run remains a separate occurrence. A repeated test in a different class can form a separate bug, which avoids incorrectly merging unrelated causes.

## Flaky tests

The original failed result remains persisted when a later run passes. Result rows carry attempt and flaky fields, but automatic retries/quarantine are not enabled by this phase. Mandatory tests cannot be quarantined automatically. A reviewer should keep the issue open until repeat evidence establishes whether the cause is timing, fixture, or product behavior.

## Repair verification limitation

The underlying Phase 4 bug lifecycle and prompt generation are reused. The Phase 5 workflow adds stable failure grouping and successful-repair notification. A dedicated PR association field and a fully automated independent verification orchestration are not present; record the PR in the project's normal tracker and attach QA run evidence through the bug verification workflow.
