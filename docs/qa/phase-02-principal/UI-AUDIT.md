# Principal Portal UI audit

## Scope and evidence

- Reviewed Principal role/navigation inventory, the native Principal dashboard, dashboard widget presets, the school-timezone date helper, localization and the existing Principal native tests.
- Source review covered the shared website portal and PWA route inventory. This was not a visual browser audit: no authenticated Principal browser session was available.
- Android UI review was source and component-test based. No emulator or physical-device session was connected.

## Changes made

| Surface | Change | Evidence |
| --- | --- | --- |
| Android Principal dashboard | Added a School Overview section for active students, teaching faculty and active employees, populated from existing dashboard widget values. | Focused Principal mobile test asserts the labels, values and heading. |
| Android dashboard navigation | Added permission-gated shortcuts from the overview cards to Principal people and HR destinations. | Existing navigation/RBAC coverage plus focused Principal mobile suite passed. |
| Dashboard date heading | Uses the school's configured timezone. | Mobile Principal screen test and shared date helper coverage. |
| Examinations summary data | Shows only active, current/future examinations in nearest-first order. | Three direct regression tests cover local date boundary, filtering, order and limit. |

## Responsive and visual checks

The requested widths (360, 390, 768, 1024, 1366 and 1920 px) were not rendered in a browser. No claims are made about overflow, contrast, modal placement, table behavior, touch targets or screenshot parity at those widths. No before/after screenshots were captured because there was no authenticated live UI to render.

Screenshot directories exist under `screenshots/website`, `screenshots/pwa`, `screenshots/android`, `screenshots/before` and `screenshots/after`; they are intentionally empty pending runtime access.

## Remaining UI audit work

- Visually inspect every Principal route and interactive state at the six requested widths.
- Compare website and PWA shell, installation branding and standalone layout.
- Inspect native safe areas, keyboard behavior, touch target sizes, scrolling, loading/empty/error states and Android system back behavior on a device.
