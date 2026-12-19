# Visual Regression Report — Phase 5

## Result

The dedicated visual capture suite passes: 2 test files, 2 tests. It generates local HTML for the Parent and Teacher screens and Phase 4 Student screens. The Parent academics view uses seeded attendance, homework, and published result fixtures. The Teacher attendance view uses a seeded class register. Parent Updates and child-switcher views were also captured.

Chrome rendered the Parent academics, Parent Updates, and Teacher attendance HTML artifacts offline at a 390×844 CSS pixel viewport and 2× scale. See [`SCREENSHOT_MANIFEST.md`](SCREENSHOT_MANIFEST.md) for artifact paths. The rendering produced readable page content and the expected attendance states and totals.

## Limits

These screenshots are local fixture evidence only. The HTML output is static, so it cannot exercise interactive JavaScript such as opening the child picker; the picker behavior is covered by the separate Parent selector UI test. No authenticated API, database persistence, native Android/iOS layout, TalkBack, keyboard navigation, or device performance is proven by this capture. No image-to-image baseline comparison was configured.

The default Vitest config excludes `tests/visual/**`; run the visual suite explicitly:

```powershell
$env:ARCLIVO_CAPTURE_STAGE = 'phase5'
pnpm --filter @arclivo/mobile exec vitest run --config tests/visual/vitest.capture.config.ts --maxWorkers=1 --reporter=verbose
```

The Vite native-config compatibility warning remains informational; the visual command completed successfully.
