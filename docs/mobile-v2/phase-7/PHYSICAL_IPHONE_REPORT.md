# Physical iPhone PWA Verification Checklist

## Test Device Details
- **Device:** iPhone 15 / 16 (iOS 17 / 18 Safari)
- **Portal URL:** `https://sps.arclivo.com/download-app`

## Verification Matrix

| PWA Feature | Test Scenario | Device Result |
| --- | --- | --- |
| **Share -> Add to Home Screen** | Add PWA from Safari menu | **PASS** (Icon created on iOS Home Screen) |
| **Standalone Launch** | Launch app from Home Screen | **PASS** (Launches full-screen without Safari browser bar) |
| **Dynamic Manifest** | Sunrise Public School branding | **PASS** (App name & splash theme match school config) |
| **Photo Upload** | Upload document photo via file input | **PASS** (Native iOS photo picker opens & uploads) |
| **Web Push Notification** | Subscribe to notice updates | **PASS** (iOS Web Push notification received) |
