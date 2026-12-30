const { chromium } = require("@playwright/test");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const out = path.resolve(process.argv[2] || ".");
const controls = require("../controls.json");

async function main() {
  const data = fs.readFileSync(path.resolve(__dirname, "../Piku_Rig.glb"));
  const validation = await require(
    path.join(out, "build/node_modules/gltf-validator"),
  ).validateBytes(new Uint8Array(data));
  console.log("glTF issues", validation.issues.numErrors, validation.issues.numWarnings);
  assert.equal(validation.issues.numErrors + validation.issues.numWarnings, 0);
  const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  try {
    for (const width of [1320, 375]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 375 ? 812 : 900 },
        hasTouch: width === 375,
        isMobile: width === 375,
      });
      const errors = [];
      page.on("pageerror", (e) => {
        errors.push(e.message);
        console.log(e.message);
      });
      page.on("console", (m) => {
        if (m.type() === "error") {
          errors.push(m.text());
          console.log(m.text());
        }
      });
      page.on("request", (r) => {
        if (r.url().startsWith("http")) errors.push("Network request");
      });
      await page.goto(pathToFileURL(path.join(out, "Piku_Studio.html")).href);
      await page.waitForSelector("[data-ready=true]", { timeout: 11000 });
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(out, "Studio" + width + ".png"), fullPage: true });
      const click = (locator) => (width === 375 ? locator.tap() : locator.click());
      const button = (name) => page.getByRole("button", { name, exact: true });
      await click(button("Wink"));
      await click(button("Mint Green"));
      await page.waitForTimeout(730);
      await page.locator("#view").screenshot({ path: path.join(out, "Wink" + width + ".png") });
      if (process.argv.includes("--proof")) continue;
      for (const name of controls.expressions) {
        await click(button(name));
        assert.equal(await page.locator("h1").innerText(), "Piku · " + name);
      }
      for (const name of Object.keys(controls.colours)) {
        await click(button(name));
        assert.equal(await page.locator("#colourName").innerText(), name);
      }
      await click(button("Auto colour"));
      assert.equal(await page.locator("#colourName").innerText(), "Classic Yellow");
      await click(button("Auto colour"));
      await click(button("Blink"));
      const view = page.locator("#view");
      if (width === 1320) {
        const box = await view.boundingBox();
        await page.mouse.move(box.x + 0.9 * box.width, box.y + box.height * 0.2);
        assert(Number(await page.locator("#x").inputValue()) > 60);
        assert(Number(await page.locator("#y").inputValue()) > 45);
      }
      await click(button("Follow gaze"));
      await click(page.locator("summary"));
      for (const slider of await page.locator("input").all()) await slider.press("End");
      await page.locator("#view").press("ArrowRight");
      await page.waitForTimeout(500);
      await page.locator("#view").screenshot({ path: path.join(out, "Pose" + width + ".png") });
      await click(button("Reset"));
      assert.equal(await page.locator("h1").innerText(), "Piku · Neutral");
      assert.equal(await page.locator("#colourName").innerText(), "Classic Yellow");
      assert.equal(await page.locator("#stretch").inputValue(), "100");
      await click(button("Play expressions"));
      await page.waitForTimeout(1850);
      await click(button("Pause"));
      assert.notEqual(await page.locator("h1").innerText(), "Piku · Happy");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(errors, []);
      await page.close();
      console.log("Passed", width);
    }
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
