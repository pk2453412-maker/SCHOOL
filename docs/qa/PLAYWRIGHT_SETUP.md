# Playwright setup

The root project now depends on @playwright/test 1.66.0. playwright.config.ts runs tests/e2e/qa/*.spec.ts with one worker by default, failure-only screenshots, traces, and videos, plus JSON and HTML reporting. If Chrome is installed on Windows, the QA CLI selects the Chrome channel; otherwise configure QA_BROWSER_CHANNEL=chromium and install the browser with pnpm exec playwright install chromium.

pnpm qa:browser-check opens a data URL and verifies an assertion without starting the app or connecting to any database. It passed in installed Chrome after Playwright's FFmpeg support component was installed.

pnpm qa:smoke requires a verified QA database and loopback origin. Playwright starts the app through scripts/qa/start-web.mjs with isolated database, Redis, storage, auth, and delivery settings, then checks the public home page.

No authenticated role login test is currently executable because there are no QA accounts or fixtures.
