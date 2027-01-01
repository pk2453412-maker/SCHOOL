const { chromium } = require("@playwright/test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
const { clips, defaults } = require("../motion.json");
const out = path.resolve(process.argv[2] || "outputs/piku4");
async function test() {
  const { events, quiet, allowed, sample, transition } = await import("./player.mjs");
  for (const c of clips) {
    const clip = { ...c, ...require("../" + c.file) };
    for (let i = 0; i < c.frames; i += 0.5) {
      const f = sample(clip, i, defaults);
      assert(Object.values(f).every(Number.isFinite));
      assert(f.stretch >= 86 && f.stretch <= 114 && f.lift >= 0 && f.blink >= 0 && f.blink <= 1);
    }
    if (c.group === "Stunts") {
      for (const e of quiet) assert(!allowed(e, c, false));
      assert(!allowed("manual", c, true));
    }
  }
  assert(Math.abs(transition({ turn: 359 }, { turn: 0 }, 0.5).turn) < 1);
  for (const file of [
    "piku/Piku_Base",
    "piku/Piku_Curious",
    "piku-rig/Piku_Rig",
    "piku-wardrobe/Piku_Rig",
  ]) {
    const b = fs.readFileSync(path.resolve(__dirname, "../../" + file + ".glb"));
    const data = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
    assert(data.nodes.every((n) => !/(foot|feet|leg)\./i.test(n.name)));
    if (data.skins) assert.equal(data.skins[0].joints.length, 7);
  }
  console.log("All samples, policies and footless rigs passed");
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  try {
    for (const width of [1340, 375]) {
      const page = await b.newPage({
        viewport: { width, height: width === 375 ? 812 : 933 },
        isMobile: width === 375,
        hasTouch: width === 375,
      });
      await page.context().setOffline(true);
      await page.addInitScript(() => {
        let hidden = false;
        Object.defineProperty(document, "hidden", { get: () => hidden, configurable: true });
        window.hideTab = (flag) => {
          hidden = flag;
          document.dispatchEvent(new Event("visibilitychange"));
        };
      });
      page.setDefaultTimeout(7000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (/^https?:/.test(r.url())) errors.push("Unexpected network request");
      });
      const action = () => page.locator("#motionPanel").getAttribute("data-action");
      const click = (selector) => (width === 375 ? page.tap(selector) : page.click(selector));
      const at = () => page.locator("#timeline").evaluate((el) => el.value);
      const wait = async (id) => page.waitForSelector('[data-action="' + id + '"]');
      const send = async (value) =>
        page.evaluate(
          (detail) => window.dispatchEvent(new CustomEvent("piku:support", { detail })),
          value,
        );
      await page.goto(pathToFileURL(path.join(out, "Piku_Motion.html")).href);
      await page.waitForSelector("[data-ready=true]");
      assert.equal(await page.locator("[data-clip]").count(), clips.length);
      assert.equal(await page.locator('[id^="foot"]').count(), 0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: path.join(out, "Studio" + width + ".png"), fullPage: true });
      for (const c of clips) {
        await click('[data-clip="' + c.id + '"]');
        assert.equal(await action(), c.id);
      }
      await click("#funnyReel");
      await wait("ribbit");
      await page.waitForSelector('[data-outfit="21"]');
      await wait("achoo");
      await page.waitForSelector('[data-outfit="22"]');
      await click("#stopMotion");
      await page.waitForSelector('[data-outfit="1"]');
      await click("#reel");
      await wait("wave");
      await wait("nod");
      await click("#pauseMotion");
      const a = await at();
      await page.waitForTimeout(220);
      assert.equal(await at(), a);
      await click("#pauseMotion");
      await page.waitForTimeout(240);
      assert((await at()) > a);
      await click('[data-clip="flip"]');
      await page.waitForFunction(() => document.querySelector("#timeline").value > 0.32);
      await send("typing");
      await wait("listen");
      assert(await page.isDisabled("#reel"));
      assert(await page.isDisabled("#funnyReel"));
      await page.evaluate(() => window.hideTab(true));
      const frozen = await at();
      await page.waitForTimeout(250);
      assert.equal(await at(), frozen);
      await page.evaluate(() => window.hideTab(false));
      await page.waitForTimeout(250);
      assert((await at()) > frozen);
      await send({ message: "invalid" });
      await send("constructor");
      assert.equal(await action(), "listen");
      await send("manual");
      await click("#next");
      await page.waitForSelector('[data-outfit="2"]');
      await click("#next");
      await page.waitForSelector('[data-outfit="3"]');
      for (const [name, def] of Object.entries(events)) {
        await send(name);
        assert.equal(await action(), def[1] || "");
        if (quiet.has(name)) {
          assert.equal(await page.locator("[data-clip]:disabled").count(), clips.filter(c=>c.group==="Stunts").length);
          await page.evaluate(() => document.querySelector('[data-clip="dance"]').click());
          assert.equal(await action(), def[1]);
        }
        if (name === "scanning") {
          await page.waitForSelector('[data-outfit="2"]');
          await send("scanning");
        }
        if (name === "writing") await page.waitForSelector('[data-outfit="3"]');
      }
      await send("payment");
      await page.waitForFunction(() =>
        document.querySelector("#now").textContent.includes("holding"),
      );
      assert(await page.isDisabled("#pauseMotion"));
      await send("solved");
      await wait("celebrate");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await wait("idle");
      assert.equal(await page.locator("[data-clip]:disabled").count(), clips.filter(c=>c.group==="Stunts").length);
      await send("searching");
      await wait("think");
      await page.waitForTimeout(150);
      assert.equal(await at(), 0);
      await click("#reset");
      await page.waitForSelector('[data-outfit="1"]');
      assert.equal(await action(), "");
      assert.deepEqual(errors, []);
      await page.close();
      console.log(
        "Passed",
        width,
        "all 51 clips, playback, interruption, support states, visibility, reduced motion and reset",
      );
    }
  } finally {
    await b.close();
  }
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
