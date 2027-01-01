const fs = require("node:fs"),
  path = require("node:path");
const esbuild = require("esbuild");
const root = path.resolve(__dirname, "..");
const out = path.resolve(process.argv[2] || ".");
const vendor = path.resolve(process.argv[3] || path.join(out, "build/node_modules"));
const read = (file) => fs.readFileSync(path.resolve(root, file));
const text = (file) => read(file).toString("utf8").replaceAll("\r\n", "\n");
const manifest = require("../wardrobe.json");
const piku = manifest.characters[0];
const base64 = (file) => read(file).toString("base64");
const thumbs = Object.fromEntries(piku.looks.map((l) => [l.id, base64(l.preview)]));
const parts = Object.fromEntries(
  Object.entries(manifest.pieces).map(([k, v]) => [k, base64(v.file)]),
);
const motion = process.argv.includes("--motion");
const extension = path.resolve(root, "../piku-motion/tools");
const extra = (file) => fs.readFileSync(path.join(extension, file), "utf8");
const clips = motion
  ? Object.fromEntries(
      require(path.join(extension, "../motion.json")).clips.map((c) => [
        c.id,
        JSON.parse(extra("../" + c.file)),
      ]),
    )
  : {};
const script = esbuild
  .buildSync({
    entryPoints: [path.resolve(root, "../piku-rig/tools/studio.js")],
    inject: [
      path.join(__dirname, "wardrobe.js"),
      ...(motion ? [path.join(extension, "motion.js")] : []),
    ],
    bundle: true,
    write: false,
    minify: true,
    format: "iife",
    platform: "browser",
    target: "es2021",
    nodePaths: [vendor],
    define: { CONTROL_DATA: text(piku.controls) },
  })
  .outputFiles[0].text.replace("GLB_DATA", () => base64(piku.model))
  .replace('"CLIPS_DATA"', () => JSON.stringify(JSON.stringify(clips)))
  .replace('"MANIFEST_DATA"', () => JSON.stringify(JSON.stringify(manifest)))
  .replace('"PARTS_DATA"', () => JSON.stringify(JSON.stringify(parts)))
  .replace('"THUMBS_DATA"', () => JSON.stringify(JSON.stringify(thumbs)));
const license = fs.readFileSync(path.join(vendor, "three/LICENSE"), "utf8");
const gear =
  '<div id="gearBar"><button id="prev" aria-label="Previous outfit">←</button><span id="counter"></span><button id="next" aria-label="Next outfit">→</button><button id="rotateLooks" aria-pressed="false">Auto outfit</button></div>';
let page = text("../piku-rig/tools/studio.html")
  .replace("Expression studio", "Wardrobe")
  .replace("Character studio &nbsp; / &nbsp; 02", "Wardrobe &nbsp; / &nbsp; 03")
  .replace("</style>", () => text("tools/panel.css") + "</style>")
  .replace(
    '<section class="panel">',
    () => '<section class="panel">' + text("tools/panel.html") + '<div id="facePanel" hidden>',
  )
  .replace("</section>", "</div></section>")
  .replace(
    '<h1 aria-live="polite">Piku · Welcome</h1>',
    '<h1 aria-live="polite" id="lookTitle">Piku</h1>',
  )
  .replace("<h2>Expression</h2>", '<h2 id="emotion">Expression</h2>')
  .replace("</figcaption>", gear + "</figcaption>")
  .replace("STILL_DATA", () => thumbs[7])
  .replace(
    "STUDIO_JS",
    () =>
      "/* Three.js 0.180.0\n" +
      license +
      "*/\n" +
      script.replace("Piku_Demo.mp4", "Wardrobe_Demo.mp4"),
  );
if (motion) {
  page = page
    .replace("Piku · Wardrobe", "Piku · Motion studio")
    .replace(
      'id="mixTab" aria-pressed="false">Mix accessories',
      'id="mixTab" aria-pressed="false" aria-label="Mix accessories">Mix',
    )
    .replace("Wardrobe &nbsp; / &nbsp; 03", "Motion studio &nbsp; / &nbsp; 04")
    .replace("</style>", () => extra("motion.css") + "</style>")
    .replace(
      '<button id="looksTab" aria-pressed="true">',
      '<button id="motionTab" aria-pressed="true">Motion</button><button id="looksTab" aria-pressed="false">',
    )
    .replace('<div id="looksPanel">', () => extra("motion.html") + '<div id="looksPanel" hidden>')
    .replace("Wardrobe_Demo.mp4", process.argv.includes("--funny") ? "Funny_20.mp4" : "Piku_Motion.mp4");
}
fs.writeFileSync(path.join(out, motion ? "Piku_Motion.html" : "Piku_Wardrobe.html"), page);
