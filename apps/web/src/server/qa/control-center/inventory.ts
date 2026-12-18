import "server-only";
import path from "node:path";
import { defaultRoleTemplates } from "@arclivo/permissions";
import {
  footerRegistry,
  headerRegistry,
  websiteComponentRegistry,
} from "@arclivo/website-builder/registry";
import { websiteTemplateRegistry } from "@arclivo/website-builder/templates";
import { erpModuleRegistry } from "@/features/navigation/erp-module-registry";
import { REQUIRED_VIEWPORT_WIDTHS } from "../visual/types";
import { buildVisualTestRegistry } from "../visual/registry";
import { discoverAppPageRoutes } from "../visual/route-discovery";
import { getQaRepositoryRoot } from "./qa-environment";

let cachedInventory: QaRegistryInventory | undefined;

export interface QaRegistryInventory {
  roles: Array<{ key: string; name: string; context: "PLATFORM" | "SCHOOL" }>;
  modules: Array<{
    key: string;
    name: string;
    route: string;
    group: string;
    status: string;
    featureKey: string | null;
  }>;
  routes: Array<{
    route: string;
    sourceFile: string;
    featureId: string | null;
    module: string | null;
    coverageState: "BLOCKED_ENVIRONMENT" | "BLOCKED_REGISTRY_LINK";
  }>;
  features: Array<{ key: string; routeCount: number; moduleCount: number }>;
  summary: {
    roles: number;
    platformRoles: number;
    schoolRoles: number;
    modules: number;
    implementedModules: number;
    features: number;
    routes: number;
    linkedRoutes: number;
    unlinkedRoutes: number;
    websiteTemplates: number;
    websiteSections: number;
    headers: number;
    footers: number;
    viewportWidths: number;
    visualScenarios: number;
    browserCoverage: string;
  };
}

export function getQaRegistryInventory(): QaRegistryInventory {
  if (cachedInventory) return cachedInventory;
  const roles = defaultRoleTemplates.map((role) => ({
    key: role.key,
    name: role.displayName,
    context: role.context,
  }));
  const modules = erpModuleRegistry.map((module) => ({
    key: module.key,
    name: module.label,
    route: module.route,
    group: module.groupLabel,
    status: module.implementationStatus,
    featureKey: module.featureKey ?? null,
  }));
  const appRoot = path.join(getQaRepositoryRoot(), "apps/web/src/app");
  const routes = discoverAppPageRoutes(appRoot, erpModuleRegistry);
  const featureKeys = [...new Set([
    ...modules.flatMap((module) => module.featureKey ? [module.featureKey] : []),
    ...routes.flatMap((route) => route.featureId ? [route.featureId] : []),
  ])].sort();
  const features = featureKeys.map((key) => ({
    key,
    routeCount: routes.filter((route) => route.featureId === key).length,
    moduleCount: modules.filter((module) => module.featureKey === key).length,
  }));
  const visualScenarios = buildVisualTestRegistry({
    modules: erpModuleRegistry,
    roles: defaultRoleTemplates.map((role) => ({
      key: role.key,
      context: role.context,
      permissions: role.permissions.map((grant) => ({ permissionKey: grant.permissionKey })),
    })),
    viewports: REQUIRED_VIEWPORT_WIDTHS.map((viewport) => ({ ...viewport, deviceScaleFactor: 1 })),
  });
  const summary = {
    roles: roles.length,
    platformRoles: roles.filter((role) => role.context === "PLATFORM").length,
    schoolRoles: roles.filter((role) => role.context === "SCHOOL").length,
    modules: modules.length,
    implementedModules: modules.filter((module) => ["AVAILABLE", "PARTIAL"].includes(module.status)).length,
    features: features.length,
    routes: routes.length,
    linkedRoutes: routes.filter((route) => route.featureId !== null).length,
    unlinkedRoutes: routes.filter((route) => route.featureId === null).length,
    websiteTemplates: websiteTemplateRegistry.length,
    websiteSections: websiteComponentRegistry.length,
    headers: headerRegistry.length,
    footers: footerRegistry.length,
    viewportWidths: REQUIRED_VIEWPORT_WIDTHS.length,
    visualScenarios: visualScenarios.length,
    browserCoverage: "No Playwright adapter is configured.",
  };
  cachedInventory = { roles, modules, routes, features, summary };
  return cachedInventory;
}
