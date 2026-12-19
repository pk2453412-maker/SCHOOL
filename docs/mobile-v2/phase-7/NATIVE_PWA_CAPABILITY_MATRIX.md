# Native Android vs iPhone PWA Feature Comparison Matrix

| Feature / Capability | Native Android APK | iPhone PWA (Safari Standalone) | Fallback / Alternative Handling |
| --- | --- | --- | --- |
| **Home Screen Icon & Branding** | Full Native Adaptive Icon | Apple Touch Icon Manifest | Automatic manifest injection |
| **Full-Screen Display Mode** | Native Android Activity | Standalone Web App Mode | `display: standalone` in manifest |
| **Camera & Document Upload** | `expo-camera` / ImagePicker | HTML5 `<input type="file" capture>` | Supported in iOS Safari 14+ |
| **QR / Barcode Scanner** | Native Camera Scanner Widget | WebCam JS Barcode Detector API | Manual code entry fallback |
| **Push Notifications** | Expo / FCM Native Push | Web Push API (iOS 16.4+) | User permission request flow |
| **Offline Cache** | Safe Storage & SQLite Queue | Service Worker CacheStorage | Protected offline queue store |
| **Biometric App Lock** | `expo-local-authentication` | Device Passcode / WebAuthn | Biometric lock gate screen |
| **PDF Document Viewer** | Native Document Viewer | Embedded PDF Viewer / Preview | iOS native quick-look export |
