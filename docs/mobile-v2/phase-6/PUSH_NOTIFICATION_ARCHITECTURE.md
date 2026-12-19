# Push notification architecture

## Implemented in existing mobile infrastructure

- Expo notification registration/permission flow, device token registration and refresh handling, logout/account/school cleanup.
- Shared notification center screen (`app/(shared)/notifications.tsx`) with unread filter, mark read, mark all read, and navigation preferences.
- Notification preferences screen (`app/(shared)/notification-preferences.tsx`) wired to `/api/v1/school/notifications/preferences`.
- Routing validates authentication, active school context, destination permission and record availability before opening a screen; expired/unavailable destinations fail gracefully.

## Configuration required

- Approved Expo/EAS project and platform push credentials (FCM for Android; web push as supported). No paid service was added and no credentials are stored in the repository.
- Server-side provider credentials must be set by the owner in the deployment environment.

## Verification status

Not device-verified. No real notifications were sent during automated tests. Delivery must be checked on an Android development build and supported iPhone PWA after credentials are configured.
