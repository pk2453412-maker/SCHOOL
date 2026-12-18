# Mobile Environment Setup & Configuration Security (Phase 1)

## Validation Module (`apps/mobile/src/config/public-env.ts`)
Centralized runtime validation parses `Constants.expoConfig.extra` and `process.env.EXPO_PUBLIC_*` variables. Missing or invalid configuration fails fast with an explicit setup screen rather than falling back to broken or cross-environment endpoints.

## Safe `.env.example` Template
Location: `apps/mobile/.env.example`

```env
EXPO_PUBLIC_APP_ENV=development
EXPO_PUBLIC_APP_CHANNEL=development
EXPO_PUBLIC_API_BASE_URL=http://<YOUR-PC-LAN-IP>:3000
EXPO_PUBLIC_APP_NAME=Arclivo School Cloud
```

## Networking Rules by Target Environment
| Environment / Target | Allowed API URL Scheme | Valid Host Examples |
| --- | --- | --- |
| Physical Android via Expo Go / Wi-Fi LAN | `http://` or `https://` | `http://192.168.31.21:3000` (PC LAN IPv4 verified in local dev) |
| Android Emulator | `http://` or `https://` | `http://10.0.2.2:3000` |
| iOS Simulator / Web localhost | `http://` or `https://` | `http://localhost:3000` |
| Automated Vitest suite | `http://127.0.0.1:3000` or mocked `fetch` | Isolated local QA host only |
| Staging (`preview` / `staging`) | **Strict `https://` required** | `https://staging-api.arclivolabs.com` (HTTP, `localhost`, and RFC1918 LAN IPs rejected) |
| Production (`production`) | **Strict `https://` required** | `https://api.school.arclivolabs.com` (All dev diagnostics, HTTP, and LAN IPs disabled/blocked) |

## Secret Protection Guarantees
- Zero PostgreSQL credentials (`DATABASE_URL`), JWT/session secrets (`AUTH_JWT_SECRET`), Redis credentials, or PSP secret keys appear in `apps/mobile/.env` or `app.config.ts`.
- Fictional QA login accounts used for local verification live exclusively in gitignored `.env.local-demo-accounts` (never bundled in APK or printed in reports/logs).
- Production release builds block developer diagnostic screens (`/(shared)/dev-diagnostics` redirects immediately to `/(shared)/settings`).
