import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const mobileRoot = fileURLToPath(new URL("../", import.meta.url));
const result = spawnSync(
  process.execPath,
  [require.resolve("expo/bin/cli"), "export", "--platform", "android", "--output-dir", "dist/android", ...process.argv.slice(2)],
  {
    cwd: mobileRoot,
    env: {
      ...process.env,
      EXPO_HOME: `${mobileRoot}.expo`,
      EXPO_NO_TELEMETRY: "1",
      EXPO_OFFLINE: "1",
    },
    stdio: "inherit",
  },
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
