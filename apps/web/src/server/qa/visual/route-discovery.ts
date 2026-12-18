import fs from "node:fs";
import path from "node:path";
import type { VisualModuleDefinition } from "./registry";

export interface DiscoveredAppPage {
  route: string;
  sourceFile: string;
  featureId: string | null;
  module: string | null;
  coverageState: "BLOCKED_ENVIRONMENT" | "BLOCKED_REGISTRY_LINK";
}

function routeFromPageFile(appRoot: string, pageFile: string): string | null {
  const relative = path.relative(appRoot, pageFile).split(path.sep);
  if (relative.includes("api") || relative.some((segment) => segment.startsWith("@"))) return null;
  const segments = relative.slice(0, -1).filter((segment) => !/^\(.*\)$/.test(segment));
  if (segments.some((segment) => segment.startsWith("(.)") || segment.startsWith("(..)")))
    return null;
  return segments.length ? `/${segments.join("/")}` : "/";
}

function findPageFiles(root: string): string[] {
  if (!fs.existsSync(root))
    throw new Error(`Next.js application route root does not exist: ${root}`);
  const files: string[] = [];
  const visit = (directory: string) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.isDirectory()) visit(path.join(directory, entry.name));
      else if (/^page\.(tsx?|jsx?)$/.test(entry.name)) files.push(path.join(directory, entry.name));
    }
  };
  visit(root);
  return files.sort();
}

export function discoverAppPageRoutes(
  appRoot: string,
  modules: readonly VisualModuleDefinition[],
): DiscoveredAppPage[] {
  const featureByRoute = new Map(modules.map((feature) => [feature.route, feature]));
  const routes = new Map<string, DiscoveredAppPage>();
  for (const sourceFile of findPageFiles(appRoot)) {
    const route = routeFromPageFile(appRoot, sourceFile);
    if (!route) continue;
    const feature = featureByRoute.get(route) ?? null;
    const entry: DiscoveredAppPage = {
      route,
      sourceFile: path.relative(appRoot, sourceFile).replaceAll(path.sep, "/"),
      featureId: feature?.key ?? null,
      module: feature?.group ?? null,
      coverageState: feature ? "BLOCKED_ENVIRONMENT" : "BLOCKED_REGISTRY_LINK",
    };
    const existing = routes.get(route);
    if (!existing || (!existing.featureId && entry.featureId)) routes.set(route, entry);
  }
  return [...routes.values()].sort((a, b) => a.route.localeCompare(b.route));
}
