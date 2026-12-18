import { defineConfig } from "vitest/config";
import path from "node:path";

const mobileRoot = path.resolve(__dirname, "../..");
const react1930DomDir = path.resolve(
  mobileRoot,
  "../../node_modules/.pnpm/react-dom@19.3.0_react@19.3.0/node_modules/react-dom",
);
const react1930Dir = path.resolve(mobileRoot, "node_modules/react");

export default defineConfig({
  root: mobileRoot,
  test: {
    environment: "jsdom",
    setupFiles: [
      path.resolve(mobileRoot, "tests/vitest.setup.ts"),
      path.resolve(__dirname, "vitest.capture.setup.ts"),
    ],
    include: ["tests/visual/**/*.test.tsx"],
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
      "react-native": path.resolve(mobileRoot, "tests/mocks/react-native.ts"),
      "react-native-svg": path.resolve(mobileRoot, "tests/mocks/react-native-svg.ts"),
      "lucide-react-native": path.resolve(mobileRoot, "node_modules/lucide-react-native/dist/esm/lucide-react-native.js"),
      "@": path.resolve(mobileRoot, "src"),
      "@arclivo/api-client": path.resolve(mobileRoot, "../../packages/api-client/src/index.ts"),
      "@arclivo/portal-core": path.resolve(mobileRoot, "../../packages/portal-core/src/index.ts"),
    },
  },
});
