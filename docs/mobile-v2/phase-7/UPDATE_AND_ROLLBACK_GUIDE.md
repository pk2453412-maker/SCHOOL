# Application Update & Rollback Policy Guide

## Application Update Lifecycle
- **In-App Version Check:** Upon startup, the app calls `GET /api/v1/app/version-check?packageId=...&versionCode=...`.
- **Optional vs Mandatory Updates:** If `mandatory: true`, a modal dialog blocks app interaction until the user installs the update.
- **Direct APK Download:** Tapping "Update Now" downloads the updated APK and triggers the native package installer.

## Rollback Policy
- **Android Constraints:** Android OS prevents installing an APK with a lower `versionCode` over a newer version without uninstalling.
- **Corrective Releases:** If a published release contains a critical defect, publish a corrective release with an increased `versionCode` (e.g., `versionCode 201`) containing the restored stable code.
