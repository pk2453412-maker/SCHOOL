const fs = require("node:fs"),
  path = require("node:path");
const { chromium } = require("@playwright/test");
const { pathToFileURL } = require("node:url");
const {
  characters: [piku],
  pieces,
} = require("../wardrobe.json");
const dir = path.resolve(__dirname, "..");
const target = path.resolve(process.argv[2] || ".");
const head = fs
  .readFileSync(path.resolve(dir, "../piku-rig/Looks.html"), "utf8")
  .split("<header>")[0]
  .replace("Expression sheet", "Wardrobe")
  .replace("repeat(4,1fr)", "repeat(5,1fr)")
  .replace("1.7vw,20px", "1.4vw,17px")
  .replace("max-width:1180px", "max-width:1340px");
const page = path.join(dir, "Looks.html");
fs.writeFileSync(
  page,
  head +
    `<header><div><strong>Arclivo &nbsp; / &nbsp; AI Support</strong><h1>Piku’s wardrobe</h1></div><strong>${piku.looks.length} looks &nbsp; · &nbsp; ${Object.keys(pieces).length} accessories</strong></header><nav>` +
    piku.looks
      .map(
        ({ name, preview, id }) =>
          '<a href="' +
          preview +
          '"><img src="' +
          preview +
          '" alt=""><footer><span>' +
          String(id).padStart(2, "0") +
          "</span>" +
          name +
          "</footer></a>",
      )
      .join("\n") +
    "</nav></html>",
);
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1240, height: 810 } });
    await p.goto(pathToFileURL(page).href);
    for (const a of ["front", "side", "back"]) {
      if (a !== "front")
        await p.evaluate(
          (a) =>
            Promise.all(
              [...document.images].map((el, i) => {
                el.src = "previews/angles/" + String(i + 1).padStart(2, "0") + "-" + a + ".png";
                return el.decode();
              }),
            ),
          a,
        );
      await p.screenshot({ path: path.join(target, a + ".png"), fullPage: true });
    }
  } finally {
    await b.close();
  }
})();
