# School Application Branding Specification

## Supported Brand Controls

Authorized administrators (`platform.mobile_apps.manage_branding`) configure:

- Application display name (`2..200` chars) and home-screen short name (`2..32` chars).
- Primary color, secondary color, and background color (`#RRGGBB` strict hex).
- Dark Theme support toggle aligning with Arclivo Light (`#F8FAFC`/`#FFFFFF`/`#101828`) and Dark (`#09090B`/`#18181B`/`#FAFAFA`) design system tokens.
- School support email and phone metadata.
- Uploaded visual assets across 7 roles (`logo`, `android-icon`, `adaptive-icon`, `notification-icon`, `iphone-icon`, `splash`, `login-background`) stored safely under `storage/app-assets/<schoolId>/<applicationId>/`.

## Accessibility & Asset Safety

1. **WCAG Contrast Validation:** `evaluateBrandingContrast` computes relative luminance contrast ratios (`>= 4.5:1` for body text on background; identical `primary === background` rejected; button text and dark-card contrast warnings surfaced).
2. **Binary Signature Verification:** `validateUploadedImageBuffer` inspects PNG (`IHDR`), JPEG (`SOF`), and WebP (`VP8`/`VP8L`/`VP8X`) headers against declared MIME type and enforces minimum dimensions and a `5 MiB` file-size cap. SVG images and inline scripts are rejected.
3. **Deterministic Icon Synthesis:** `generateAndStoreSchoolBrandAssets` produces valid PNG files (`logo`, `android-icon`, `adaptive-icon`, monochrome `notification-icon`, `iphone-icon` / `apple-touch-icon` 180px, `icon-192`, `icon-512`, `maskable-512`, `splash`) using native `node:zlib`.
