# Arclivo School Cloud release decision

**NOT_READY**

| Surface | Status |
| --- | --- |
| Web ERP | Workspace regression passed 338 tests with 30 database-gated skips. Workspace lint, type-check and production build remain open |
| Public school websites | Public draft-read guard added; end-to-end staging verification pending |
| Android APK generator | Zero verified APKs |
| Android distribution | Fixture delivery tested previously; real artifact delivery pending |
| iPhone PWA | Manifest and identity tests available; installed authenticated workflow pending |
| Application updates | Release and version logic covered; native and iPhone device updates pending |
| PostgreSQL | 47-migration clean chain and development seed passed. Historical upgrade and broader ERP database results remain open |
| Security | All 28 dedicated security tests and the restricted white-label distribution test passed. Broader database isolation remains unresolved |
| Infrastructure | Isolated PostgreSQL physical restore passed. Full artifact backup, live Redis rollout and staging remain open |

See the [blocker resolution report](../white-label-apps/FINAL_BLOCKER_RESOLUTION.md) for exact local results and the remaining release prerequisites.
