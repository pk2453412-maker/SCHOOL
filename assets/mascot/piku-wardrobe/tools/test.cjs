const { chromium } = require("@playwright/test");
const { pathToFileURL } = require("node:url"),
  path = require("node:path"),
  fs = require("node:fs");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
const out = path.resolve(process.argv[2] || ".");
const vendor = path.resolve(process.argv[3] || path.join(out, "build/node_modules"));
const validator = require(path.join(vendor, "gltf-validator"));
const {
  characters: [piku],
  pieces,
} = require("../wardrobe.json");
async function test() {
  fs.mkdirSync(path.join(out, "qa"), { recursive: true });
  assert.equal(Object.keys(pieces).length, 45);
  assert.equal(piku.looks.length, 40);
  for (const file of [piku.model, ...Object.values(pieces).map((p) => p.file)]) {
    const issues = (
      await validator.validateBytes(new Uint8Array(fs.readFileSync(path.join(root, file))))
    ).issues;
    if (issues.numErrors + issues.numWarnings)
      console.log(file, issues.messages.filter((m) => m.severity < 2).slice(0, 2));
    assert.equal(issues.numErrors + issues.numWarnings, 0);
  }
  console.log("GLB checks passed");
  const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  try {
    for (const width of [1340, 375]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 375 ? 812 : 936 },
        isMobile: width === 375,
        hasTouch: width === 375,
        reducedMotion: "reduce",
      });
      await page.context().setOffline(true);
      const errors = [];
      page.on("pageerror", (e) => {
        console.error(e.message);
        errors.push(e.message);
      });
      page.on("console", (m) => {
        if (m.type() === "error") {
          console.error(m.text().slice(0, 300));
          errors.push(m.text().slice(0, 300));
        }
      });
      page.on("request", (r) => {
        if (r.url().startsWith("http")) errors.push("Unexpected network request");
      });
      await page.goto(pathToFileURL(path.join(out, "Piku_Wardrobe.html")).href);
      await page.waitForSelector("[data-ready=true]", { timeout: 8000 });
      const click = (el) =>
        width === 375 ? el.tap({ timeout: 4500 }) : el.click({ timeout: 4500 });
      const button = (name) => page.getByRole("button", { name, exact: true });
      const wait = (id) => page.waitForSelector('[data-outfit="' + id + '"]', { timeout: 3500 });
      console.log(
        width,
        await page.locator("#outfitStatus").textContent(),
        await page.locator("#view").getAttribute("data-pieces"),
      );
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(out, "Studio" + width + ".png"), fullPage: true });
      await wait(7);
      if (process.argv.includes("--proof")) continue;
      const canvas = await page.locator("canvas").elementHandle();
      for (const look of piku.looks) {
        await click(button(look.name));
        await wait(look.id);
        assert.equal(await page.locator("#view").getAttribute("data-pieces"), look.items.join(" "));
        assert.equal(await page.locator("#lookTitle").textContent(), look.name);
        assert(await canvas.evaluate((el) => el === document.querySelector("canvas")));
        if (width === 1340 && [3, 8, 12, 13, 14, 16, 19, 20].includes(look.id))
          await page.locator("#view").screenshot({ path: path.join(out, "qa", look.id + ".png") });
      }
      await click(button("Mix accessories"));
      await click(button("Remove all accessories"));
      await wait(1);
      const choose = (slot, key) => page.selectOption("#slot" + slot, key, { timeout: 3000 });
      await choose("Head", "cap");
      await wait(3);
      assert(await page.locator("#slotAudio option[value=headset]").isDisabled());
      await choose("Eyes", "specs");
      await wait(0);
      await choose("Neck", "bow");
      await choose("Back", "bag");
      await choose("Hand", "star");
      await page.waitForFunction(
        () => document.querySelector("#view").dataset.pieces.split(" ").length === 5,
        null,
        { timeout: 3000 },
      );
      assert(await page.locator("#slotBack option[value=cape]").isDisabled());
      await page.locator("#view").screenshot({ path: path.join(out, "Mix" + width + ".png") });
      await click(button("Face & pose"));
      await click(button("Wink"));
      await click(button("Lavender"));
      await page.locator("#armL").press("Home");
      await page.locator("#view").press("ArrowRight");
      await click(button("Outfits"));
      await click(button("Graduate"));
      await wait(4);
      assert.equal(await page.locator("#colourName").textContent(), "Lavender");
      assert.equal(await page.locator("#emotion").textContent(), "Piku · Wink");
      await click(button("Auto outfit"));
      await wait(5);
      await wait(6).catch(async () => {
        await wait(6);
      });
      await click(button("Pause outfits"));
      await click(button("Reset"));
      await wait(1);
      assert.equal(await page.locator("#view").getAttribute("data-pieces"), "");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(errors, []);
      console.log("All presets, mixing, rotation, face controls, reset passed", width);
      await page.close();
    }
    if (!process.argv.includes("--proof")) {
      // Simulate an absent embedded GLB without touching the actual bundle.
      const page = await browser.newPage();
      await page.context().setOffline(true);
      const cap = fs.readFileSync(path.join(root, pieces.cap.file)).toString("base64");
      await page.addInitScript((bad) => {
        const decode = window.atob;
        window.atob = (value) => {
          if (value === bad) throw Error("Missing test asset");
          return decode(value);
        };
      }, cap);
      await page.goto(pathToFileURL(path.join(out, "Piku_Wardrobe.html")).href);
      await page.waitForSelector('[data-outfit="7"]', { timeout: 8000 });
      await page.getByRole("button", { name: "Baseball Cap", exact: true }).click();
      await page.waitForSelector('[data-outfit="1"]', { timeout: 3000 });
      assert.match(await page.locator("#outfitStatus").textContent(), /Classic restored/);
      await page.getByRole("button", { name: "Graduate", exact: true }).click();
      await page.waitForSelector('[data-outfit="4"]', { timeout: 3000 });
      console.log("Classic fallback and recovery passed");
    }
  } finally {
    await browser.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
