const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// Support pnpm hoisted monorepo packages on Windows without NTFS symlink failures
config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];
config.resolver.extraNodeModules = {
  "@arclivo/api-client": path.resolve(monorepoRoot, "packages/api-client"),
  "@arclivo/portal-core": path.resolve(monorepoRoot, "packages/portal-core"),
  "@arclivo/examinations": path.resolve(monorepoRoot, "packages/examinations"),
  "@arclivo/operations": path.resolve(monorepoRoot, "packages/operations"),
};
config.resolver.disableHierarchicalLookup = false;

module.exports = config;
