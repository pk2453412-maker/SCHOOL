# Mobile Session Storage & Device Isolation

## Storage Classification
| Data | Location | Lifecycle |
| :--- | :--- | :--- |
| Short-lived Bearer `accessToken` | Volatile JS RAM (`useAuthStore`) | Rotated on 401; cleared on logout/expiry |
| Refresh token (`refresh_token`) | `expo-secure-store` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`) | Single-use rotation with reuse detection; purged on logout/revocation |
| `deviceKeyId`, push token, last `schoolCode` | `expo-secure-store` | Bound to device/app installation; push token cleared on logout |
| Theme, language (`en`/`hi`), bandwidth flag | `AsyncStorage` (`arclivo.mobile.preferences.v1`) | Non-sensitive UI preferences only |
| Low-risk homework/attendance drafts | `AsyncStorage` (`arclivo.mobile.offline_queue.v1`) | Strictly keyed per `(userId, schoolId)`; other-user drafts purged on sign-in (`purgeAllOtherUsersOperations`) |
| Downloaded PDF/media temporary previews | `Paths.cache/arclivo-private-docs` | Max 24h TTL (`purgeExpiredPrivateDocuments`); deleted completely on logout |

## Shared Device Rules
- No sensitive token is ever stored in AsyncStorage, URL params, Redux/Zustand persistent logs, or console output.
- Account switching or sign-out cancels active TanStack Query requests, clears `mobileQueryClient`, wipes SecureStore session secrets, deletes temp private cache directories, and prevents cross-user draft synchronization.
- Optional biometric lock (`expo-local-authentication`) only guards local UI convenience unlock; no raw biometric data is read or sent to the VPS.
