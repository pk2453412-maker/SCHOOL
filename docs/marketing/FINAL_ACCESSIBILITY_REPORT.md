# Final Accessibility Report

## Verified in this pass

- The 85 sitemap URLs render one main landmark in the HTTP audit; the browser confirmed the client-rendered 404 also has one main landmark.
- Guided demo modules are embedded as sections, with one page-level h1 and one main landmark.
- The template renderer uses a labelled section inside the template studio’s main landmark.
- Desktop Platform menu Escape/outside dismissal and mobile menu Escape/focus restoration were exercised in browser/component checks.
- The existing global stylesheet includes visible `:focus-visible` outlines and a `prefers-reduced-motion: reduce` rule.
- The invalid-page state offers keyboard-accessible recovery links.

## Not verified

No automated axe/WCAG audit, contrast calculation across every state, screen-reader review, or full keyboard traversal of all routes was run. No conformance claim is made. The pre-existing Pages-directory ESLint rule warning is unrelated to accessibility but appears in the scoped lint output.
