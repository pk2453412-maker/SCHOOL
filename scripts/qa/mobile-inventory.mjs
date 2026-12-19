import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { workspaceRoot } from "./core.mjs";

const app = resolve(workspaceRoot, "apps/mobile/app");
const output = resolve(workspaceRoot, "docs/mobile-v2/phase-6/MOBILE_ROUTE_INVENTORY.json");

async function readRoutes(directory = app, relativeDirectory = "") {
  const entries = await readdir(directory, { withFileTypes: true });
  const lists = await Promise.all(entries.map(async (entry) => {
    const relative = relativeDirectory + entry.name;
    const absolute = resolve(directory, entry.name);
    if (entry.isDirectory()) return readRoutes(absolute, relative + "/");
    if (!entry.name.endsWith(".tsx") || entry.name === "_layout.tsx") return [];

    const source = await readFile(absolute, "utf8");
    const route = "/" + relative.replace(/\.tsx$/, "").replace(/(?:^|\/)index$/, "");
    const directApiPaths = [...new Set(source.match(/\/api\/v1\/[A-Za-z0-9/_.-]+/g) ?? [])].sort();
    const endpointConstants = [...new Set(
      Array.from(source.matchAll(/\bMOBILE_ENDPOINTS\.([A-Za-z0-9_]+)/g), ([, name]) => name),
    )].sort();
    return [{
      source: "apps/mobile/app/" + relative,
      route,
      dynamic: relative.includes("["),
      directApiPaths,
      endpointConstants,
      verification: "SOURCE_DISCOVERED",
    }];
  }));
  return lists.flat();
}

const routes = (await readRoutes()).sort((a, b) => a.route.localeCompare(b.route, "en"));
await writeFile(output, JSON.stringify({
  note: "Static route inventory. Paths may stop at interpolated parameters. Imported feature calls and end-to-end results are tracked separately.",
  screenRoutes: routes.length,
  dynamicRoutes: routes.filter((route) => route.dynamic).length,
  routes,
}, null, 2) + "\n");
console.log(`Discovered ${routes.length} screen routes.`);
