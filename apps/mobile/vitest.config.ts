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
    include: ["src/**/*.test.ts", "tests/**/*.test.ts", "tests/**/*.test.tsx"],
    exclude: ["tests/visual/**"],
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
      "@arclivo/examinations/controller": path.resolve(__dirname, "../../packages/examinations/src/controller-phase13.ts"),
      "@arclivo/examinations/calculations": path.resolve(__dirname, "../../packages/examinations/src/calculations/index.ts"),
      "@arclivo/examinations/grading": path.resolve(__dirname, "../../packages/examinations/src/grading/index.ts"),
      "@arclivo/examinations/supplementary": path.resolve(__dirname, "../../packages/examinations/src/supplementary/index.ts"),
      "@arclivo/operations/hostel": path.resolve(__dirname, "../../packages/operations/src/hostel/index.ts"),
      "@arclivo/operations/transport": path.resolve(__dirname, "../../packages/operations/src/transport/index.ts"),
      "@arclivo/operations/inventory": path.resolve(__dirname, "../../packages/operations/src/inventory/index.ts"),
      "@arclivo/operations/procurement": path.resolve(__dirname, "../../packages/operations/src/procurement/index.ts"),
      "@arclivo/operations/assets": path.resolve(__dirname, "../../packages/operations/src/assets/index.ts"),
      "@arclivo/operations/front-office": path.resolve(__dirname, "../../packages/operations/src/front-office/index.ts"),
      "@arclivo/operations": path.resolve(__dirname, "../../packages/operations/src/index.ts"),
    },
  },
});
