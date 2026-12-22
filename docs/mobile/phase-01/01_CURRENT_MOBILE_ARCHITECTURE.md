# 01 — Current Mobile Architecture

**Verified Date:** 2026-12-22

## Stack
- **Mobile App:** Expo `~58.1.3`, React Native `0.88.2`, Expo Router `~58.1.0`, React `19.3.0`, TypeScript `~5.9.3`
- **State & Data:** TanStack Query `^5.90.0`, Zustand `^5.0.9`, React Hook Form `^7.68.0`, Zod `^4.1.12`
- **Storage & Auth:** `expo-secure-store`, `@react-native-async-storage/async-storage`, `expo-local-authentication`, `mobileApi` single-flight refresh (`apps/mobile/src/api/session-client.ts`)
- **Backend & DB:** Next.js App Router (`apps/web`), PostgreSQL + Prisma (`packages/database`), domain packages (`@arclivo/api-client`, `@arclivo/portal-core`, `@arclivo/finance`, `@arclivo/hrms`, `@arclivo/attendance`, `@arclivo/leave`, `@arclivo/payroll`)
- **Package Manager:** `pnpm@10.28.0` monorepo

## Existing Protected Route Groups
- `(auth)` — school select, login, 2FA, forgot password, activation
- `(workspace)` — workspace selection, maintenance, force update
- `(student)`, `(parent)`, `(teacher)`, `(hr)`, `(accountant)`, `(librarian)`, `(employee)`
- `(admin)` — School Admin 5-tab workspace (`Home`, `People`, `Tasks`, `Reports`, `More`)
- `(principal)` — Principal 5-tab workspace (`Home`, `Academics`, `Approvals`, `Reports`, `More`)
- `(leadership)` — shared permission-gated department screens (academics, admissions, examinations, finance, hr, payroll, operations, notices, calendar, search, support, website)
- `(shared)` — notifications, notification-preferences, settings, security, scanner, document-viewer, offline-queue, operations, requests, dev-diagnostics

## New Phase 01 Route Group
- **`(roles)`** — 12 files (`_layout.tsx`, `school-owner`, `branch-admin`, `vice-principal`, `academic-coordinator`, `reception`, `transport`, `driver`, `hostel`, `exams`, `inventory`, `my-workspace`) built on centralized **`role-registry.ts`**, **`platform-capabilities.ts`**, and **`RoleWorkspaceShell.tsx`**.
