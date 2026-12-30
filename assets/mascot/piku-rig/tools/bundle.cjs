// Bundle a standalone, file:// compatible preview. No network during playback.
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");
const root = path.resolve(__dirname, "..");
const out = path.resolve(process.argv[2] || ".");
const vendor = path.join(out, "build/node_modules");
const read = (p) => fs.readFileSync(path.join(root, p));
const config = JSON.parse(read("controls.json").toString());
const js = esbuild
  .buildSync({
    entryPoints: [path.join(__dirname, "studio.js")],
    bundle: true,
    minify: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: "es2021",
    nodePaths: [vendor],
    define: { CONTROL_DATA: JSON.stringify(config) },
  })
  .outputFiles[0].text.replace("GLB_DATA", () => read("Piku_Rig.glb").toString("base64"));
const license = fs.readFileSync(path.join(vendor, "three/LICENSE"), "utf8");
const page = read("tools/studio.html")
  .toString()
  .replace("STILL_DATA", () => read("previews/Welcome.png").toString("base64"))
  .replace("STUDIO_JS", () => "/* Three.js 0.180.0\n" + license + "*/\n" + js);
fs.writeFileSync(path.join(out, "Piku_Studio.html"), page);
