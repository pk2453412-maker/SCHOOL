# Biometric application lock

- Existing biometric lock module uses expo-local-authentication with explicit user opt-in, supported-device detection, lock timeout, background/foreground handling, device-credential fallback where supported, and logout cleanup.
- No raw biometric data is collected or stored.
- Biometric app lock supplements and never replaces server authentication, MFA, or session validation.
- Sensitive screen protection and app-switcher preview minimization use available platform capabilities; screenshot prevention is not claimed universally.

## Verification status

Logic is present from prior phases and covered by existing test infrastructure where applicable. Actual fingerprint/face unlock, timeout behavior, and background/foreground transitions were not verified on a physical device in this run.
