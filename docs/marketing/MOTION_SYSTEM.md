# Marketing Motion & Interaction System

## Philosophy

Motion inside `apps/web/src/features/marketing/` serves only two duties: spatial orientation (showing which wing, stage, role, or canvas node is active) and calm state transition. Decorative looping entrances or parallax hijacking are excluded.

## Technical Implementation

- **CSS Conduit Flow:** `.marketing-conduit-animated` (`stroke-dasharray: 4 4`, `6s linear infinite`) illuminates active campus corridors and automation workflow vectors cleanly without JavaScript ticker overhead.
- **Reduced Motion Compliance:** `marketing.css` explicitly resets `animation: none` and `stroke-dasharray: none` under `@media (prefers-reduced-motion: reduce)`, matching root `AppProviders` (`<MotionConfig reducedMotion="user">`).
- **Interactive Demonstrations:** Deterministic local React state drives tab transitions, timeline selectors, financial calculators, attendance tallies, workflow step simulations, and template brand previews cleanly at zero database/network latency.
