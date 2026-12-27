const fs = require("node:fs");
const path = require("node:path");

const windowsAndroidSourcePackages = [
  ["@react-native-async-storage/async-storage", 1],
  ["@react-native-community/netinfo", 2],
  ["react-native-gesture-handler", 3],
  ["react-native-reanimated", 4],
  ["react-native-safe-area-context", 5],
  ["react-native-screens", 6],
  ["react-native-svg", 7],
  ["react-native-worklets", 8],
];

const dependencies = {};
if (process.platform === "win32") {
  for (const [name, aliasNumber] of windowsAndroidSourcePackages) {
    // A normal pnpm install already has short junctions inside the app.
    // Use them when the optional Windows build aliases haven't been created.
    const alias = `C:/m/${aliasNumber}`;
    const root = fs.existsSync(path.join(alias, "android"))
      ? alias
      : path.join(__dirname, "node_modules", name);
    const sourceDir = path.join(root, "android");
    if (fs.existsSync(sourceDir)) {
      // Expo autolinking resolves `root` through junctions to the long PNPM
      // store path. Use a relative path that normalizes back to the junction
      // for Android's generated CMake paths.
      const resolvedRoot = fs.realpathSync(root);
      dependencies[name] = {
        root: path.win32.normalize(root),
        platforms: {
          android: {
            sourceDir: path.win32.relative(resolvedRoot, path.win32.normalize(sourceDir)),
          },
        },
      };
    }
  }
}

module.exports = { dependencies };
