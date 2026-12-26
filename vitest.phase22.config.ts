import { defineConfig } from "vitest/config";
import path from "node:path";

const root = process.cwd();
const mockDb = path.resolve(root, "tests/phase22/db-mock.ts");

export default defineConfig({
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: [
      { find: /^@arclivo\/examinations$/, replacement: path.resolve(root, "packages/examinations/src/index.ts") },
      { find: /^@arclivo\/database\/client$/, replacement: mockDb },
      { find: /^@arclivo\/database\/tenant$/, replacement: mockDb },
      { find: /^@arclivo\/database\/audit$/, replacement: mockDb },
      { find: /^@arclivo\/database\/features$/, replacement: mockDb },
      { find: /^@arclivo\/database\/numbering$/, replacement: mockDb },
      { find: /^@arclivo\/permissions\/server$/, replacement: mockDb },
      { find: /^motion\/react$/, replacement: path.resolve(root, "tests/phase22/motion-react-mock.ts") },
      { find: /^recharts$/, replacement: path.resolve(root, "tests/phase22/recharts-mock.ts") },
      { find: /^next\/link$/, replacement: path.resolve(root, "tests/phase22/next-link-mock.ts") },
      { find: /^@\/server\/authorization-context$/, replacement: mockDb },
      { find: /^@\/server\/workspace\/workspace\.service$/, replacement: mockDb },
      { find: /^react$/, replacement: path.resolve(root, "apps/web/node_modules/react/index.js") },
      { find: /^react\/jsx-runtime$/, replacement: path.resolve(root, "apps/web/node_modules/react/jsx-runtime.js") },
      { find: /^react\/jsx-dev-runtime$/, replacement: path.resolve(root, "apps/web/node_modules/react/jsx-dev-runtime.js") },
      { find: /^react-dom$/, replacement: path.resolve(root, "apps/web/node_modules/react-dom/index.js") },
      { find: /^react-dom\/server$/, replacement: path.resolve(root, "apps/web/node_modules/react-dom/server.node.js") },
      { find: "@", replacement: path.resolve(root, "apps/web/src") },
      { find: "server-only", replacement: path.resolve(root, "tests/server-only.ts") },
    ],
  },
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    include: ["tests/phase22/**/*.test.ts", "tests/phase22/**/*.test.tsx"],
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
