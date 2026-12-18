# Physical Android Device Verification Checklist

**Current Verification Status**: **PENDING** (no physical Android device or USB ADB bridge was connected to this build host).

## Pre-Flight Service Startup Commands (Windows PowerShell)
1. **Verify PostgreSQL 18 (`127.0.0.1:55432`)**:
   ```powershell
   Test-NetConnection -ComputerName 127.0.0.1 -Port 55432
   ```
2. **Start ERP Backend (`0.0.0.0:3000`, reachable at `http://192.168.31.21:3000`)**:
   ```powershell
   $env:NODE_OPTIONS='--max-old-space-size=6144'
   Set-Location c:\Users\i-Windows\Documents\BOT\apps\web
   node scripts/dev-with-root-env.mjs --hostname 0.0.0.0 --port 3000
   ```
3. **Start Expo Metro Bundler (`:8081`)**:
   ```powershell
   Set-Location c:\Users\i-Windows\Documents\BOT\apps\mobile
   pnpm exec expo start --lan --host lan
   ```

## Owner Testing Sequence on Physical Android Phone (Expo Go)
1. Connect Android phone to the same Wi-Fi network as this PC (`192.168.31.21`).
2. Scan the QR code shown by Metro (`exp://192.168.31.21:8081`) using Expo Go (`SDK 58`).
3. Confirm launch renders `Find your school` quickly without network error banners.
4. Test Hindi/English toggle (`हिंदी` <-> `En`) on the school screen.
5. Enter school code **`SPS-DEMO-001`** (test lowercase `sps-demo-001` as well) and tap **Continue**.
6. Confirm Sunrise Public School header loads with `Change` link.
7. Using fictional demo credentials stored securely in repository root `.env.local-demo-accounts` (do not commit/share):
   - Sign in with the `SUNRISE_SCHOOL_ADMIN_*` account:
     - Verify Overview metrics load real counts, Pending Approvals list renders, and People -> Students / Employees switch & search work.
     - Open Reports and tap `Run` on a saved report.
     - Open Tasks/Approvals and verify list loads without `session expired` errors.
     - Toggle Settings -> Appearance (`System` / `Light` / `Dark`) and Language (`English` / `हिंदी`).
     - Force-close Expo Go, reopen the app, and confirm valid Admin session restores automatically.
     - Tap Sign out -> confirm return to Sunrise Public School login screen.
   - Sign in with `SUNRISE_TEACHER_*`: verify Teacher Home & Teacher<->Employee role switcher pill.
   - Sign in with `SUNRISE_PARENT_*`: verify Parent Home & multi-child switcher (`Aarav Sharma` / `Ananya Sharma`) and Fees / Academics tabs.
   - Sign in with `SUNRISE_STUDENT_*`: verify Student Home timetable, Tasks, and Profile -> Timetable (`Day`/`Week`/`Agenda`).

## Expo Go vs. Development Build Reminders
- UI navigation, auth, SecureStore, API integration, Dark Mode, Hindi localization, and document download run directly in **Expo Go**.
- Testing real remote push notifications or custom native APK branding requires a **Development Build** (`eas build --profile development`) or **Release APK** (`eas build --profile production`).
