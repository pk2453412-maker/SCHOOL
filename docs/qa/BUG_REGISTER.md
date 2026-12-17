# QA bug register

No application bug was reproduced and repaired during Phase 1. Existing historical audit issues have not been re-verified here, so this register does not mark them open or fixed.

The following QA-foundation setup issue was reproduced and resolved:

| Bug | Root cause | Fix | Verification |
| --- | --- | --- | --- |
| Playwright self-check initially could not start video capture | Browser and FFmpeg support were absent from the local Playwright cache | Used the installed Chrome channel and installed Playwright FFmpeg support | pnpm qa:browser-check passed |

Use the regression map for verified application defects. Keep unverified historical notes in their original reports.
