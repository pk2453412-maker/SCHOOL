import type { NextConfig } from "next";
import { copyFileSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

// Ship the engine and language files with public/ for dev and standalone builds.
// No CDN or per-user model cache is needed. Bump v1 when updating these assets.
const ocrRoot = join(__dirname, "public", "guide-ocr", "v1");
mkdirSync(ocrRoot, { recursive: true });
for (const [file, source] of Object.entries({
  "core.js": "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "LICENSE.txt": "tesseract.js-core/LICENSE",
  "eng.gz": "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
  "hin.gz": "@tesseract.js-data/hin/4.0.0_best_int/hin.traineddata.gz",
})) {
  const from = join(__dirname, "node_modules", source);
  const to = join(ocrRoot, file);
  if (statSync(to, { throwIfNoEntry: false })?.size !== statSync(from).size) copyFileSync(from, to);
}

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: ["127.0.0.1", "10.0.2.2", "192.168.31.21"],
  distDir: process.env.NEXT_DIST_DIR ?? (process.env.NODE_ENV === "development" ? ".next-dev-clean" : ".next"),
  experimental: {
    optimizePackageImports: ["@arclivo/ui"],
    webpackMemoryOptimizations: true,
    // Keep the large workspace compilation in-process. The Next worker IPC
    // cannot serialize its multi-gigabyte build result on Windows.
    webpackBuildWorker: false,
    cpus: 2,
  },
  serverExternalPackages: ["pdfkit", "sharp", "qrcode", "bullmq", "ioredis", "@node-rs/argon2", "@node-rs/argon2-win32-x64-msvc"],
  transpilePackages: [
    "@arclivo/app-generator",
    "@arclivo/analytics",
    "@arclivo/automation",
    "@arclivo/billing",
    "@arclivo/cache",
    "@arclivo/cms",
    "@arclivo/communication",
    "@arclivo/dashboards",
    "@arclivo/domains",
    "@arclivo/examinations",
    "@arclivo/finance",
    "@arclivo/lms",
    "@arclivo/payroll",
    "@arclivo/reporting",
    "@arclivo/storage",
    "@arclivo/students",
    "@arclivo/support",
    "@arclivo/auth",
    "@arclivo/config",
    "@arclivo/database",
    "@arclivo/permissions",
    "@arclivo/ui",
    "@arclivo/website-builder",
  ],
  webpack(config, { isServer, dev }) {
    // The monorepo's generated Prisma client creates multi-gigabyte production
    // packfiles. Next's build worker then cannot serialize the build result on
    // Windows (RangeError: Invalid string length), so use a fresh in-memory
    // compilation and keep the unstable filesystem cache out of production builds.
    // Skip large persisted packs on low-memory development machines.
    if (!dev || process.env.ARCLIVO_DEV_NO_WEBPACK_CACHE === "1") {
      config.cache = false;
    }

    config.resolve.extensionAlias = {
      ...config.resolve.extensionAlias,
      ".js": [".ts", ".tsx", ".js"],
      ".mjs": [".mts", ".mjs"],
      ".cjs": [".cts", ".cjs"],
    };
    if (isServer) {
      const existingExternals = Array.isArray(config.externals)
        ? config.externals
        : config.externals
          ? [config.externals]
          : [];
      config.externals = [
        ...existingExternals,
        (
          { request }: { request?: string },
          callback: (err?: Error | null, result?: string) => void,
        ) => {
          if (
            request &&
            (request === "@node-rs/argon2" ||
              request.startsWith("@node-rs/argon2-"))
          ) {
            return callback(null, `commonjs ${request}`);
          }
          callback();
        },
      ];
    }
    return config;
  },
  async headers() {
    const devScriptEval = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
    const siteCsp = `default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'${devScriptEval}; font-src 'self' data:; frame-src 'self' https://www.openstreetmap.org https://maps.google.com https://www.google.com https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com; frame-ancestors 'self';`;
    return [
      {
        source: "/sites/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value: siteCsp,
          },
        ],
      },
      {
        source: "/preview/website/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value: siteCsp,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
