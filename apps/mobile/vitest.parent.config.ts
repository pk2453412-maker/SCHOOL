import { defineConfig } from "vitest/config";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const lucideEsmEntry = path.resolve(
  path.dirname(require.resolve("lucide-react-native/package.json")),
  "dist/esm/lucide-react-native.js",
);
const react1930DomDir = path.resolve(
  __dirname,
  "../../node_modules/.pnpm/react-dom@19.3.0_react@19.3.0/node_modules/react-dom",
);
const react1930Dir = path.resolve(__dirname, "node_modules/react");

export default defineConfig({
  root: __dirname,
  test: {
    environment: "node",
    setupFiles: [path.resolve(__dirname, "tests/vitest.setup.ts")],
    include: [
      "tests/mobile-parent-workflows.test.tsx",
      "src/features/workspace/parent-child-query-cache.test.ts",
      "tests/mobile-offline-sync.test.ts",
      "src/features/workspace/parent-result-summary.test.ts",
      "tests/mobile-phase5-permissions.test.ts",
      "tests/mobile-phase5-cross-role.test.ts",
    ],
    server: {
      deps: {
        inline: [/testing-library/, /react-dom/, /react-query/, /lucide-react-native/],
      },
    },
  },
  resolve: {
    alias: {
      react: react1930Dir,
      "react/jsx-runtime": path.join(react1930Dir, "jsx-runtime.js"),
      "react/jsx-dev-runtime": path.join(react1930Dir, "jsx-dev-runtime.js"),
      "react-dom": react1930DomDir,
      "react-dom/client": path.join(react1930DomDir, "client.js"),
      "react-dom/server": path.join(react1930DomDir, "server.js"),
      "react-native": path.resolve(__dirname, "tests/mocks/react-native.ts"),
      "react-native-svg": path.resolve(__dirname, "tests/mocks/react-native-svg.ts"),
      "lucide-react-native": lucideEsmEntry,
      "@": path.resolve(__dirname, "src"),
      "@arclivo/api-client": path.resolve(__dirname, "../../packages/api-client/src/index.ts"),
      "@arclivo/portal-core": path.resolve(__dirname, "../../packages/portal-core/src/index.ts"),
    },
  },
});
