import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  distDir: process.env.NEXT_DIST_DIR ?? (process.env.NODE_ENV === "development" ? ".next-dev-clean" : ".next"),
  experimental: {
    optimizePackageImports: ["@arclivo/ui"],
    webpackMemoryOptimizations: true,
    webpackBuildWorker: true,
    cpus: 2,
  },
  serverExternalPackages: ["pdfkit", "bullmq", "ioredis", "@node-rs/argon2", "@node-rs/argon2-win32-x64-msvc"],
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
    "@arclivo/support",
    "@arclivo/auth",
    "@arclivo/config",
    "@arclivo/database",
    "@arclivo/permissions",
    "@arclivo/ui",
    "@arclivo/website-builder",
  ],
  webpack(config, { isServer }) {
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
    return [
      {
        source: "/sites/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-src 'self' https://www.openstreetmap.org https://maps.google.com https://www.google.com https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com; frame-ancestors 'self';",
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
            value:
              "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-src 'self' https://www.openstreetmap.org https://maps.google.com https://www.google.com https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com; frame-ancestors 'self';",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
