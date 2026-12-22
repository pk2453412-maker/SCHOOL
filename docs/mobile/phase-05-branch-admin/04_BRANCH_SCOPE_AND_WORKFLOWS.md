# 04 — Branch Scope, Multi-Branch & Connected Workflows (Phase 05)

## Branch Scenarios Implemented
- **Scenario A (Single Branch):** Opens `/(branch)` directly with active branch name in header; no extra prompt.
- **Scenario B (Multiple Branches):** `LeadershipContextBar` allows switching authorized branches; React Query keys in [branch-api.ts](file:///c:/Users/i-Windows/Documents/BOT/apps/mobile/src/features/branch/branch-api.ts) include `(schoolId, branchId, sessionId?, epoch)` so incompatible branch caches never collide.
- **Scenario C (No Active Branch):** Renders `"No active branch assigned"` with Support, Switch Workspace, and Sign Out — **zero backend requests fired** (unit-tested!).
- **Scenario D (Assignment Changed):** `AppState` foreground listener calls `invalidateBranch(queryClient)`.
- **Scenario E (Multiple Roles):** `WorkspaceSwitcher` preserved cleanly.

## Live PostgreSQL E2E (25 Workflows) & Financial Reconciliation
- **BLOCKED:** Docker Desktop engine (`dockerDesktopLinuxEngine`) was offline, so live multi-branch DB E2E (`₹1,20,000` Main / `₹80,000` North / `₹50,000` South = `₹2,50,000`), PDF/QR checks, and live screenshots were **not executed**.
- Client-side Hermes-safe `formatBranchMoney()` verified on `₹1,20,000` and masked privacy mode (`₹•••••`).
