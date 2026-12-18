# Local Development Guide — Windows & Physical Android (Phase 1)

## Verified Infrastructure Endpoints
- **PostgreSQL 18 Service**: `127.0.0.1:55432` (database: `arclivo_school`)
- **Backend Web/API Server**: `http://0.0.0.0:3000` (reachable on LAN at `http://192.168.31.21:3000` and locally at `http://127.0.0.1:3000`)
- **Expo Metro Bundler**: `exp://192.168.31.21:8081` (port `8081`)

## Windows PowerShell Startup Sequence

### 1. Verify PostgreSQL on `127.0.0.1:55432`
```powershell
Test-NetConnection -ComputerName 127.0.0.1 -Port 55432
```
If the service is stopped, start the local PostgreSQL 18 Windows service before booting the ERP backend.

### 2. Start the ERP Backend on All Interfaces (`0.0.0.0:3000`)
Physical Android devices on the same Wi-Fi LAN cannot connect if Next.js binds only to `127.0.0.1`. Use:
```powershell
$env:NODE_OPTIONS='--max-old-space-size=6144'
Set-Location c:\Users\i-Windows\Documents\BOT\apps\web
node scripts/dev-with-root-env.mjs --hostname 0.0.0.0 --port 3000
```
Verify backend readiness:
```powershell
Invoke-RestMethod -Uri "http://192.168.31.21:3000/api/health"
```

### 3. Configure & Start Expo Metro (`apps/mobile`)
Verify your current PC LAN IPv4 address via `ipconfig | Select-String "IPv4"` (currently `192.168.31.21`) and ensure `apps/mobile/.env` sets:
```env
EXPO_PUBLIC_API_BASE_URL=http://192.168.31.21:3000
EXPO_PUBLIC_APP_ENV=development
```
Start Expo for Expo Go (clear Metro cache if env changed):
```powershell
Set-Location c:\Users\i-Windows\Documents\BOT\apps\mobile
pnpm exec expo start --lan --host lan -c
```

## Notes on Windows Networking & Firewalls
- Ensure Windows Defender Firewall permits inbound TCP on ports `3000` and `8081` for Private/Wi-Fi networks.
- Check `apps/mobile/.env` whenever your router assigns a new Wi-Fi DHCP address.
- Never commit `apps/mobile/.env` or `.env.local-demo-accounts` to source control.
