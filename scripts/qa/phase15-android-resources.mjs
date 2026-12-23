import assert from "node:assert/strict";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const [project, name, color] = process.argv.slice(2);
assert(project && name && /^#[0-9a-f]{6}$/i.test(color));
const require = createRequire(resolve(import.meta.dirname, "../../apps/web/package.json"));
const sharp = require("sharp");
const root = join(project, "android/app/src/main/res");
const files = new Map([
  ["ic_launcher.webp", "icon"],
  ["ic_launcher_round.webp", "icon"],
  ["ic_launcher_foreground.webp", "adaptive-icon"],
  ["notification_icon.png", "notification-icon"],
  ["splashscreen_logo.png", "splash"],
]);
for (const directory of await readdir(root, { withFileTypes: true })) {
  if (!directory.isDirectory()) continue;
  for (const filename of await readdir(join(root, directory.name))) {
    const asset = files.get(filename);
    if (!asset) continue;
    const output = join(root, directory.name, filename);
    const { width, height, format } = await sharp(await readFile(output)).metadata();
    const image = await sharp(join(project, "assets/build", `${asset}.png`))
      .resize(width, height, { fit: "contain", background: "#00000000" })
      .toFormat(format)
      .toBuffer();
    await writeFile(output, image);
  }
}

const strings = join(root, "values/strings.xml");
const escapedName = name.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
const label = await readFile(strings, "utf8");
await writeFile(
  strings,
  label.replace(/(<string name="app_name">)[^<]+(<\/string>)/, `$1${escapedName}$2`),
);
const colors = join(root, "values/colors.xml");
const palette = await readFile(colors, "utf8");
await writeFile(colors, palette.replace(/#[0-9a-f]{6}(?=<\/color>)/gi, color));

const debugManifest = join(project, "android/app/src/debug/AndroidManifest.xml");
const xml = await readFile(debugManifest, "utf8");
if (!xml.includes('android:name="EXDevClientEmbeddedBundle"')) {
  const metadata = `>
    <meta-data android:name="EXDevClientEmbeddedBundle" android:value="true" />
    <meta-data android:name="EXDevMenuIsOnboardingFinished" android:value="true" />
  </application>`;
  assert(/(<application[^>]*?)\s*\/>/.test(xml));
  await writeFile(debugManifest, xml.replace(/(<application[^>]*?)\s*\/>/, `$1${metadata}`));
}
