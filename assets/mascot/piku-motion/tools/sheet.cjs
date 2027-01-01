const fs = require("node:fs"),
  path = require("node:path");
const { chromium } = require("@playwright/test");
const { pathToFileURL } = require("node:url");
const { clips } = require("../motion.json");
const base = path.resolve(__dirname, "..");
const file = path.join(base, "Actions.html");
const target = path.resolve(process.argv[2] || "outputs/piku4");
const sheet = `<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Piku • Action library</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:3%;font:16px 'Segoe UI',sans-serif;background:#f6f5ef;color:#142c46}
header{display:flex;justify-content:space-between;align-items:end;margin:0 0 22px}
b{font-size:13px;text-transform:uppercase;letter-spacing:.12em}
h1{font-size:clamp(26px,4vw,56px);margin:0;line-height:1.2;letter-spacing:-.045em}
nav{display:grid;grid-template-columns:repeat(5,1fr);gap:12px}
a{border:1px solid #e6e4dc;border-radius:20px;background:white;text-decoration:none;color:inherit;padding:1px 0 15px}
img{width:100%;display:block;aspect-ratio:1.1;object-fit:contain}
footer{display:flex;gap:8px;padding:0 8%;font-size:clamp(13px,1.5vw,18px);align-items:baseline;font-weight:650}
span{font-size:.82em;color:#337267}
@media(max-width:800px){nav{grid-template-columns:repeat(3,1fr)}}
@media(max-width:560px){nav{grid-template-columns:repeat(2,1fr);gap:6px}header{display:block}b{font-size:11px}}
</style>
<header><div><b>Arclivo &nbsp; / &nbsp; AI Support</b><h1>Piku in motion</h1></div><b>${clips.length} actions &nbsp; · &nbsp; 24 fps</b></header>
<nav>${clips.map((c, i) => '<a href="previews/' + c.id + '.png"><img src="previews/' + c.id + '.png" alt=""><footer><span>' + String(i + 1).padStart(2, "0") + "</span>" + c.name + "</footer></a>").join("\n")}</nav></html>`;
fs.writeFileSync(file, sheet);
(async () => {
  const b = await chromium.launch();
  try {
    const page = await b.newPage({ viewport: { width: 1160, height: 800 } });
    await page.goto(pathToFileURL(file).href);
    await page.screenshot({ path: path.join(target, "Actions.png"), fullPage: true });
  } finally {
    await b.close();
  }
})();
