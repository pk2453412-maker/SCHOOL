import { readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve("docs/marketing/image-review");
const escape = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const cards = (folder) => readdirSync(join(root, folder))
  .filter((file) => file.endsWith(".jpg"))
  .sort()
  .map((file) => {
    const name = file.replace(".jpg", "").replaceAll("--", " / ").replaceAll("-", " ");
    const src = folder + "/" + file;
    return `<figure><a href="${escape(src)}"><img loading="lazy" src="${escape(src)}" alt="${escape(name)}"></a><figcaption>${escape(name)}</figcaption></figure>`;
  }).join("\n");
writeFileSync(join(root, "index.html"), `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Arclivo image review</title>
<style>
body{margin:0;background:#f5f3ee;color:#161b22;font:16px system-ui,sans-serif}
main{max-width:1500px;margin:auto;padding:24px}h1,h2{letter-spacing:-.04em}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:16px}
figure{margin:0;background:white;border:1px solid #dcdcd5}img{display:block;width:100%;height:260px;object-fit:contain;background:#e7e4dc}
figcaption{padding:12px;font-size:14px}a{color:#3156d8}
</style><main><h1>Arclivo image review</h1>
<p>Open any screenshot at its captured resolution. Prior is the parent revision; baseline is the enhanced revision before the final layout fixes.</p>
<h2>Before: parent revision</h2><div class="grid">${cards("prior")}</div>
<h2>Enhanced revision, before final fixes</h2><div class="grid">${cards("baseline")}</div>
<h2>Final page captures</h2><div class="grid">${cards("final")}</div></main></html>`);
