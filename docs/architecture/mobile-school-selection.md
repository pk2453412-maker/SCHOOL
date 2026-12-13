# School Selection Architecture

## Workflow (`/(auth)/school-select`)
1. On first launch (when no valid refresh session restores), the bootstrap screen routes to `/(auth)/school-select`.
2. The user enters an institution's School Code (e.g., `SUNRISE`, `GVA`, `NDS`).
3. `mobileApi.discoverSchool()` sends `POST /api/auth/discover` (`{ schoolCode }`).
4. Backend returns only public, pre-auth approved fields: `name`, `schoolCode`, `logoUrl`, `supportedLoginMethods` — never exposing member rosters, internal IDs, or private configs.
5. After visual confirmation via `SchoolBranding`, the user proceeds to `/(auth)/login`. Switching schools returns to `/(auth)/school-select` or invokes authenticated multi-school switching in `/(workspace)/select`.
