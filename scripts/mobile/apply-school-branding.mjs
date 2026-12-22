/**
 * White-label mobile & PWA branding asset generator for Arclivo School Cloud.
 *
 * Generates school-specific:
 * - Expo assets (icon.png, adaptive-icon.png, splash.png, notification-icon.png)
 * - Native Android mipmaps (legacy square, round, and adaptive foreground WebP across mdpi..xxxhdpi)
 * - Native Android splashscreen_logo.png & monochrome notification_icon.png across mdpi..xxxhdpi
 * - Android values/strings.xml, values/colors.xml, values-night/colors.xml
 * - iPhone/PWA icons (apple-touch-icon.png 180x180, icon-192.png, icon-512.png, maskable-512.png) & manifest.webmanifest
 * - Runtime brand-meta.json for zero-flash cold-start rendering
 *
 * Supports real uploaded logos (PNG/JPEG/WebP, including transparent backgrounds)
 * with safe-area padding, or generates crisp school-specific SVG crest emblems.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const require = createRequire(import.meta.url);
const sharp = require(path.resolve(repoRoot, "apps/web/node_modules/sharp"));

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const eq = token.indexOf("=");
    if (eq > 0) {
      args[token.slice(2, eq)] = token.slice(eq + 1);
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
      args[token.slice(2)] = argv[i + 1];
      i += 1;
    } else {
      args[token.slice(2)] = "true";
    }
  }
  return args;
}

function sanitizeHex(raw, fallback) {
  const val = String(raw ?? "").trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(val) ? val : fallback;
}

function escapeXml(raw) {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "\\'");
}

function contrastText(hex) {
  const clean = hex.slice(1);
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.72 ? "#101828" : "#FFFFFF";
}

function computeInitials(name, explicit) {
  if (explicit && /^[A-Za-z0-9]{1,3}$/.test(explicit.trim())) {
    return explicit.trim().toUpperCase();
  }
  const parts = String(name || "SC")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0]?.slice(0, 2) ?? "SC").toUpperCase();
}

function buildCrestSvg({ primaryColor, secondaryColor, emblem = "shield", initials, size = 1024, monochrome = false }) {
  const fg = monochrome ? "#FFFFFF" : contrastText(primaryColor);
  const accent = monochrome ? "#FFFFFF" : secondaryColor;
  const fillBg = monochrome ? "transparent" : primaryColor;
  const strokeMain = monochrome ? "#FFFFFF" : "#FFFFFF";
  const glyphFill = monochrome ? "transparent" : "#FFFFFF";

  // Carefully balanced motifs kept cleanly inside the 62% Android Adaptive Icon safe zone.
  let motif = "";
  if (emblem === "sunburst") {
    // Sunrise Public School: radiant horizon arc & clean geometric sun rays over serif monogram
    motif = monochrome
      ? `<path d="M512 290 L512 340 M372 348 L404 384 M652 348 L620 384 M310 470 L360 470 M664 470 L714 470" stroke="#FFFFFF" stroke-width="34" stroke-linecap="round"/>
         <path d="M366 540 A146 146 0 0 1 658 540 Z" fill="#FFFFFF"/>
         <rect x="292" y="576" width="440" height="44" rx="22" fill="#FFFFFF"/>
         <path d="M342 664 L682 664" stroke="#FFFFFF" stroke-width="34" stroke-linecap="round"/>`
      : `<g transform="translate(0, 12)">
           <circle cx="512" cy="496" r="244" fill="${fillBg}" fill-opacity="0.12"/>
           <path d="M512 254 L512 308 M366 312 L400 352 M658 312 L624 352 M298 446 L350 452 M726 446 L674 452" stroke="${fg}" stroke-width="26" stroke-linecap="round" stroke-opacity="0.92"/>
           <path d="M362 500 A150 150 0 0 1 662 500 Z" fill="${fg}"/>
           <rect x="288" y="528" width="448" height="22" rx="11" fill="${fg}" fill-opacity="0.95"/>
           <rect x="334" y="566" width="356" height="14" rx="7" fill="${fg}" fill-opacity="0.7"/>
           <text x="512" y="688" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="136" font-weight="700" letter-spacing="10" fill="${fg}">${escapeXml(initials)}</text>
         </g>`;
  } else if (emblem === "leaf") {
    // Green Valley Academy: crisp academic shield framing a twin-leaf botanical emblem & monogram
    motif = monochrome
      ? `<path d="M512 260 C380 310 316 324 316 324 L316 532 C316 658 416 742 512 780 C608 742 708 658 708 532 L708 324 C708 324 644 310 512 260 Z" fill="#FFFFFF"/>`
      : `<path d="M512 248 C392 296 318 310 318 310 L318 526 C318 656 418 742 512 784 C606 742 706 656 706 526 L706 310 C706 310 632 296 512 248 Z" fill="none" stroke="${strokeMain}" stroke-width="26" stroke-linejoin="round"/>
         <path d="M500 554 C434 540 396 482 404 404 C462 414 498 468 500 554 Z" fill="${fg}" fill-opacity="0.96"/>
         <path d="M524 554 C590 540 628 482 620 404 C562 414 526 468 524 554 Z" fill="${fg}" fill-opacity="0.78"/>
         <path d="M512 396 L512 586" stroke="${fg}" stroke-width="14" stroke-linecap="round"/>
         <text x="512" y="690" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="112" font-weight="700" letter-spacing="8" fill="${fg}">${escapeXml(initials)}</text>`;
  } else if (emblem === "horizon") {
    // Horizon International School: architectural open-book/compass globe arch over monogram
    motif = monochrome
      ? `<circle cx="512" cy="512" r="228" fill="#FFFFFF"/>`
      : `<circle cx="512" cy="480" r="218" fill="none" stroke="${fg}" stroke-width="26"/>
         <ellipse cx="512" cy="480" rx="108" ry="214" fill="none" stroke="${fg}" stroke-width="16" stroke-opacity="0.78"/>
         <path d="M300 480 L724 480" stroke="${fg}" stroke-width="18" stroke-linecap="round" stroke-opacity="0.9"/>
         <path d="M342 386 Q512 436 682 386" fill="none" stroke="${fg}" stroke-width="14" stroke-linecap="round" stroke-opacity="0.68"/>
         <path d="M342 574 Q512 524 682 574" fill="none" stroke="${fg}" stroke-width="14" stroke-linecap="round" stroke-opacity="0.68"/>
         <rect x="358" y="622" width="308" height="122" rx="28" fill="${accent}"/>
         <text x="512" y="718" text-anchor="middle" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="96" font-weight="800" letter-spacing="10" fill="${glyphFill}">${escapeXml(initials)}</text>`;
  } else {
    // Clean default academic shield crest
    motif = monochrome
      ? `<path d="M512 252 L716 322 L716 520 C716 654 622 746 512 786 C402 746 308 654 308 520 L308 322 Z" fill="#FFFFFF"/>`
      : `<path d="M512 252 L716 322 L716 520 C716 654 622 746 512 786 C402 746 308 654 308 520 L308 322 Z" fill="none" stroke="${fg}" stroke-width="28" stroke-linejoin="round"/>
         <text x="512" y="564" text-anchor="middle" font-family="Georgia, serif" font-size="184" font-weight="700" letter-spacing="6" fill="${fg}">${escapeXml(initials)}</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${motif}</svg>`;
}

function buildFullIconSvg({ primaryColor, secondaryColor, emblem, initials, shape = "square" }) {
  const inner = buildCrestSvg({ primaryColor, secondaryColor, emblem, initials, size: 1024, monochrome: false })
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>$/, "");
  const clip =
    shape === "circle"
      ? `<clipPath id="mask"><circle cx="512" cy="512" r="512"/></clipPath>`
      : shape === "rounded"
        ? `<clipPath id="mask"><rect width="1024" height="1024" rx="220"/></clipPath>`
        : "";
  const groupOpen = clip ? `<g clip-path="url(#mask)">` : `<g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <defs>
      <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${primaryColor}"/>
        <stop offset="100%" stop-color="${secondaryColor}"/>
      </linearGradient>
      ${clip}
    </defs>
    ${groupOpen}
      <rect width="1024" height="1024" fill="url(#bgGrad)"/>
      <circle cx="860" cy="140" r="320" fill="#FFFFFF" fill-opacity="0.06"/>
      ${inner}
    </g>
  </svg>`;
}

async function renderForegroundBuffer({ logoPath, primaryColor, secondaryColor, emblem, initials, size = 1024, safeFraction = 0.62 }) {
  if (logoPath) {
    const raw = await readFile(logoPath);
    const inner = Math.round(size * safeFraction);
    const pad = Math.floor((size - inner) / 2);
    const resized = await sharp(raw, { limitInputPixels: 25_000_000 })
      .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    return sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: resized, top: pad, left: pad }])
      .png()
      .toBuffer();
  }
  const svg = buildCrestSvg({ primaryColor, secondaryColor, emblem, initials, size, monochrome: false });
  return sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
}

async function renderLegacyIconBuffer({ logoPath, primaryColor, secondaryColor, emblem, initials, size, shape = "square" }) {
  if (logoPath) {
    const raw = await readFile(logoPath);
    const inner = Math.round(size * 0.68);
    const pad = Math.floor((size - inner) / 2);
    const bgSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${primaryColor}"/>
          <stop offset="100%" stop-color="${secondaryColor}"/>
        </linearGradient>
      </defs>
      ${shape === "circle"
        ? `<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="url(#g)"/>`
        : shape === "rounded"
          ? `<rect width="${size}" height="${size}" rx="${Math.round(size * 0.22)}" fill="url(#g)"/>`
          : `<rect width="${size}" height="${size}" fill="url(#g)"/>`}
    </svg>`;
    const logoResized = await sharp(raw, { limitInputPixels: 25_000_000 })
      .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    return sharp(Buffer.from(bgSvg)).composite([{ input: logoResized, top: pad, left: pad }]).png().toBuffer();
  }
  const svg = buildFullIconSvg({ primaryColor, secondaryColor, emblem, initials, shape });
  return sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
}

async function renderMonochromeNotificationBuffer({ logoPath, primaryColor, secondaryColor, emblem, initials, size }) {
  if (logoPath) {
    // Convert uploaded logo silhouette to crisp monochrome white alpha mask
    const raw = await readFile(logoPath);
    const inner = Math.round(size * 0.78);
    const pad = Math.floor((size - inner) / 2);
    const alphaSrc = await sharp(raw, { limitInputPixels: 25_000_000 })
      .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .ensureAlpha()
      .extractChannel(3)
      .toBuffer();
    const whiteMask = await sharp({
      create: { width: inner, height: inner, channels: 3, background: { r: 255, g: 255, b: 255 } },
    })
      .joinChannel(alphaSrc)
      .png()
      .toBuffer();
    return sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: whiteMask, top: pad, left: pad }])
      .png()
      .toBuffer();
  }
  const svg = buildCrestSvg({ primaryColor, secondaryColor, emblem, initials, size, monochrome: true });
  return sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
}

async function writeWithDir(filePath, content) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, content);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const schoolSlug = (args["school-slug"] ?? "sunrise").trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
  const appName = (args["app-name"] ?? "Sunrise Public School").trim();
  const shortName = (args["short-name"] ?? appName.split(/\s+/).slice(0, 2).join(" ")).trim().slice(0, 14);
  const schoolCode = (args["school-code"] ?? schoolSlug.toUpperCase()).trim().toUpperCase();
  const packageId = (args["package-id"] ?? `com.arclivolabs.school.${schoolSlug.replace(/-/g, "")}`).trim();
  const primaryColor = sanitizeHex(args["primary-color"], "#B91C1C");
  const secondaryColor = sanitizeHex(args["secondary-color"], primaryColor);
  const backgroundColor = sanitizeHex(args["background-color"], "#FFFFFF");
  const splashBackground = sanitizeHex(args["splash-background"], primaryColor);
  const darkSplashBackground = sanitizeHex(args["dark-splash-background"], "#09090B");
  const emblem = (args.emblem ?? "shield").trim().toLowerCase();
  const initials = computeInitials(appName, args.monogram);
  const versionName = (args.version ?? "1.0.0").trim();
  const versionCode = Number.parseInt(args["version-code"] ?? "1", 10) || 1;
  const applyMobile = args["apply-mobile"] === "true";
  const outDir = args["out-dir"] ? path.resolve(repoRoot, args["out-dir"]) : null;
  const logoPath = args.logo ? path.resolve(repoRoot, args.logo) : null;
  const splashLogoPath = args["splash-logo"] ? path.resolve(repoRoot, args["splash-logo"]) : logoPath;

  if (logoPath) {
    const info = await stat(logoPath).catch(() => null);
    if (!info?.isFile()) throw new Error(`Logo file not found: ${logoPath}`);
  }
  if (!outDir && !applyMobile) {
    throw new Error("Specify --out-dir <path> and/or --apply-mobile.");
  }

  // Generate high-res master buffers
  const icon1024 = await renderLegacyIconBuffer({ logoPath, primaryColor, secondaryColor, emblem, initials, size: 1024, shape: "square" });
  const iconRound1024 = await renderLegacyIconBuffer({ logoPath, primaryColor, secondaryColor, emblem, initials, size: 1024, shape: "circle" });
  const adaptiveFg1024 = await renderForegroundBuffer({ logoPath, primaryColor, secondaryColor, emblem, initials, size: 1024, safeFraction: 0.62 });
  const splash1024 = await renderForegroundBuffer({ logoPath: splashLogoPath, primaryColor, secondaryColor, emblem, initials, size: 1024, safeFraction: 0.66 });
  const notif96 = await renderMonochromeNotificationBuffer({ logoPath, primaryColor, secondaryColor, emblem, initials, size: 96 });
  const apple180 = await sharp(icon1024).resize(180, 180).png().toBuffer();
  const pwa192 = await sharp(icon1024).resize(192, 192).png().toBuffer();
  const pwa512 = await sharp(icon1024).resize(512, 512).png().toBuffer();
  const maskable512 = await renderLegacyIconBuffer({ logoPath, primaryColor, secondaryColor, emblem, initials, size: 512, shape: "square" });

  const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

  const stringsXml = `<resources>
  <string name="app_name">${escapeXml(appName)}</string>
  <string name="expo_runtime_version" translatable="false">${escapeXml(versionName)}</string>
  <string name="expo_splash_screen_resize_mode" translatable="false">contain</string>
</resources>
`;
  const colorsXml = `<resources>
  <color name="splashscreen_background">${splashBackground}</color>
  <color name="iconBackground">${primaryColor}</color>
  <color name="colorPrimary">${primaryColor}</color>
  <color name="notification_icon_color">${primaryColor}</color>
</resources>
`;
  const darkColorsXml = `<resources>
  <color name="splashscreen_background">${darkSplashBackground}</color>
</resources>
`;
  const manifestJson = JSON.stringify({
    id: `/app/${schoolSlug}/`,
    name: appName,
    short_name: shortName,
    description: `Official ${appName} application`,
    start_url: `/app/${schoolSlug}/launch`,
    scope: `/app/${schoolSlug}/`,
    display: "standalone",
    background_color: backgroundColor,
    theme_color: primaryColor,
    icons: [
      { src: `/app/${schoolSlug}/icons/icon-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `/app/${schoolSlug}/icons/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `/app/${schoolSlug}/icons/maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }, null, 2);

  const meta = {
    schoolSlug,
    schoolCode,
    appName,
    shortName,
    packageId,
    versionName,
    versionCode,
    emblem,
    initials,
    primaryColor,
    secondaryColor,
    backgroundColor,
    splashBackground,
    darkSplashBackground,
    sourceLogoProvided: Boolean(logoPath),
    hashes: {
      iconPng: sha256(icon1024),
      adaptiveIconPng: sha256(adaptiveFg1024),
      splashPng: sha256(splash1024),
      notificationIconPng: sha256(notif96),
      appleTouchIconPng: sha256(apple180),
      pwa192Png: sha256(pwa192),
      pwa512Png: sha256(pwa512),
    },
    generatedAt: new Date().toISOString(),
  };

  if (outDir) {
    await writeWithDir(path.join(outDir, "expo/icon.png"), icon1024);
    await writeWithDir(path.join(outDir, "expo/adaptive-icon.png"), adaptiveFg1024);
    await writeWithDir(path.join(outDir, "expo/splash.png"), splash1024);
    await writeWithDir(path.join(outDir, "expo/notification-icon.png"), notif96);
    await writeWithDir(path.join(outDir, "android-preview/ic_launcher_square.png"), await sharp(icon1024).resize(192, 192).png().toBuffer());
    await writeWithDir(path.join(outDir, "android-preview/ic_launcher_round.png"), await sharp(iconRound1024).resize(192, 192).png().toBuffer());
    await writeWithDir(path.join(outDir, "android-preview/ic_launcher_adaptive_fg.png"), await sharp(adaptiveFg1024).resize(432, 432).png().toBuffer());
    await writeWithDir(path.join(outDir, "pwa/apple-touch-icon.png"), apple180);
    await writeWithDir(path.join(outDir, "pwa/icon-192.png"), pwa192);
    await writeWithDir(path.join(outDir, "pwa/icon-512.png"), pwa512);
    await writeWithDir(path.join(outDir, "pwa/maskable-512.png"), maskable512);
    await writeWithDir(path.join(outDir, "pwa/manifest.webmanifest"), manifestJson);
    await writeWithDir(path.join(outDir, "android-res/values/strings.xml"), stringsXml);
    await writeWithDir(path.join(outDir, "android-res/values/colors.xml"), colorsXml);
    await writeWithDir(path.join(outDir, "android-res/values-night/colors.xml"), darkColorsXml);
    await writeWithDir(path.join(outDir, "branding-meta.json"), JSON.stringify(meta, null, 2));
  }

  if (applyMobile) {
    const mobileBuildDir = path.resolve(repoRoot, "apps/mobile/assets/build");
    const androidResDir = path.resolve(repoRoot, "apps/mobile/android/app/src/main/res");

    await writeWithDir(path.join(mobileBuildDir, "icon.png"), icon1024);
    await writeWithDir(path.join(mobileBuildDir, "adaptive-icon.png"), adaptiveFg1024);
    await writeWithDir(path.join(mobileBuildDir, "splash.png"), splash1024);
    await writeWithDir(path.join(mobileBuildDir, "notification-icon.png"), notif96);
    await writeWithDir(path.join(mobileBuildDir, "brand-meta.json"), JSON.stringify(meta, null, 2));

    const mipmapSizes = [
      ["mipmap-mdpi", 48, 108],
      ["mipmap-hdpi", 72, 162],
      ["mipmap-xhdpi", 96, 216],
      ["mipmap-xxhdpi", 144, 324],
      ["mipmap-xxxhdpi", 192, 432],
    ];
    for (const [folder, legacySize, fgSize] of mipmapSizes) {
      await writeWithDir(
        path.join(androidResDir, folder, "ic_launcher.webp"),
        await sharp(icon1024).resize(legacySize, legacySize).webp({ quality: 92 }).toBuffer(),
      );
      await writeWithDir(
        path.join(androidResDir, folder, "ic_launcher_round.webp"),
        await sharp(iconRound1024).resize(legacySize, legacySize).webp({ quality: 92 }).toBuffer(),
      );
      await writeWithDir(
        path.join(androidResDir, folder, "ic_launcher_foreground.webp"),
        await sharp(adaptiveFg1024).resize(fgSize, fgSize).webp({ quality: 92 }).toBuffer(),
      );
    }

    const drawableSizes = [
      ["drawable-mdpi", 288, 24],
      ["drawable-hdpi", 432, 36],
      ["drawable-xhdpi", 576, 48],
      ["drawable-xxhdpi", 864, 72],
      ["drawable-xxxhdpi", 1152, 96],
    ];
    for (const [folder, splashSize, notifSize] of drawableSizes) {
      await writeWithDir(
        path.join(androidResDir, folder, "splashscreen_logo.png"),
        await sharp(splash1024).resize(splashSize, splashSize).png().toBuffer(),
      );
      await writeWithDir(
        path.join(androidResDir, folder, "notification_icon.png"),
        await sharp(notif96).resize(notifSize, notifSize).png().toBuffer(),
      );
    }

    await writeWithDir(path.join(androidResDir, "values/strings.xml"), stringsXml);
    await writeWithDir(path.join(androidResDir, "values/colors.xml"), colorsXml);
    await writeWithDir(path.join(androidResDir, "values-night/colors.xml"), darkColorsXml);
  }

  console.log(JSON.stringify({ ok: true, schoolSlug, appName, packageId, primaryColor, appliedMobile: applyMobile, outDir, hashes: meta.hashes }, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
