# Phase 1 Remaining Blockers & Dependencies

## Active Blockers / External Prerequisites
| Item | Impact | Reason / Scope | Next Action Owner |
| --- | --- | --- | --- |
| Physical Android Handset (`PENDING`) | Cannot verify on-device Expo Go startup, hardware back button, and live Wi-Fi touch ergonomics from automated host | No physical Android device or ADB emulator image attached to this Windows build machine. | Owner / QA runs `PHYSICAL_DEVICE_CHECKLIST.md` against live `:3000` + `:8081`. |
| External Push Notification Credentials (Phase 8 scope) | Remote FCM/APNs background delivery inactive in Expo Go | Requires EAS project credentials, Android `google-services.json`, and a Custom Development Build (`expo-dev-client`). | Deferred cleanly to Phase 8 per roadmap. |
| Online Payment PSP Keys (`fees.tsx`) | Live Razorpay/Cashfree card/UPI test charges inactive | Requires sandbox/live gateway merchant credentials configured per school on backend. | Optional per deployment; ledger & verify API endpoints are wired. |
| Pre-existing `@arclivo/web` TypeScript errors outside mobile scope | `pnpm --filter @arclivo/web typecheck` fails on 4 unrelated pre-existing lines in `src/server/cms/cms.service.ts` and `src/server/marketing/sales-workspace.test.ts` | Explicitly left untouched per mandatory rule forbidding modification of sales workspace/unrelated web ERP code. | Separate web cleanup track. |

## Ready for Phase 2 & Subsequent Phases
- Core auth, PostgreSQL `arclivo_auth` audit logging, discovery, API client, TanStack Query cache isolation, RBAC navigation guards, localization, and all 9 seeded school roles are verified working end-to-end.
