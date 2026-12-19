# Accessibility report

## Automated evidence

- `tests/mobile-design-system-a11y.test.tsx` passes (5 tests): minimum 44pt/48dp touch targets, explicit control heights, Hindi core strings, reduced-motion preference handling.
- Shared design-system components include accessible labels/roles; forms expose error text; status indicators use labels as well as color.
- Dark/light theme tokens and typography are centralized.

## Manual/device checks pending

- Screen-reader traversal and focus order on physical Android/iOS.
- Font scaling at large system sizes, color contrast on actual panels, keyboard/IME navigation, reduced-motion behavior on device, accessible chart descriptions.
- Newly added Phase 6 department screens use shared components but have not had a manual accessibility pass.
