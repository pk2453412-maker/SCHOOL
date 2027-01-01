// Drive the real preview one frame at a time, with local playback and a deterministic clock.
const { chromium } = require("@playwright/test");
const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { clips: all, fps } = require("../motion.json");
const clips = process.argv.includes("--funny") ? all.slice(25,45) : all;
const out = path.resolve(process.argv[2] || "outputs/piku4");
async function render() {
  fs.mkdirSync(path.join(out, "frames"), { recursive: true });
  const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1420, height: 1080 } });
    page.on("pageerror", (e) => console.error(e));
    await page.context().setOffline(true);
    await page.addInitScript(() => {
      const callbacks = new Set();
      let t = 10000;
      window.requestAnimationFrame = (fn) => {
        callbacks.add(fn);
        return callbacks.size;
      };
      window.step = (dt) => {
        t += dt;
        const batch = [...callbacks];
        callbacks.clear();
        for (const fn of batch) fn(t);
      };
    });
    await page.goto(pathToFileURL(path.join(out, "Piku_Motion.html")).href);
    await page.waitForFunction(() => document.querySelector("[data-ready=true]"), null, {
      polling: 20,
    });
    await page.evaluate((total) => {
      const view = document.getElementById("view");
      view.style.width = "636px";
      view.style.height = "594px";
      document.getElementById("repeat").checked = true;
      const c = document.createElement("canvas");
      c.width = c.height = 720;
      const ctx = c.getContext("2d");
      const g = ctx.createRadialGradient(350, 315, 25, 350, 315, 530);
      g.addColorStop(0, "#fffefb");
      g.addColorStop(1, "#ffedbe");
      window.capture = (clip, i, dt) => {
        window.step(dt);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 720, 720);
        const s = view.closest("figure").style;
        ctx.save();
        ctx.translate(360 + parseFloat(s.getPropertyValue("--shadow-x")), 532);
        ctx.scale(+s.getPropertyValue("--shadow-size"), 0.115);
        ctx.globalAlpha = +s.getPropertyValue("--shadow-alpha");
        const shadow = ctx.createRadialGradient(0, 0, 2, 0, 0, 137);
        shadow.addColorStop(0, "#6c41072b");
        shadow.addColorStop(1, "#6c410700");
        ctx.fillStyle = shadow;
        ctx.fillRect(-140, -140, 280, 280);
        ctx.restore();
        ctx.drawImage(document.querySelector("canvas"), 42, 14, 636, 594);
        ctx.fillStyle = "#192f49";
        ctx.font = "bold 22px Segoe UI";
        ctx.fillText("Arclivo   /   Piku", 32, 45);
        ctx.textAlign = "right";
        ctx.fillText(String(i + 1).padStart(2, "0") + "   /   "+total, 688, 45);
        ctx.textAlign = "center";
        ctx.font = "bold 39px Segoe UI";
        ctx.fillText(clip.name, 360, 616);
        ctx.font = "21px Segoe UI";
        ctx.fillText(document.getElementById("lookTitle").textContent, 360, 654);
        ctx.textAlign = "left";
        ctx.fillStyle = "#e2d7b9";
        ctx.fillRect(32, 687, 656, 6);
        ctx.fillStyle = "#147868";
        ctx.fillRect(32, 687, 656 * document.getElementById("timeline").value, 6);
        return c.toDataURL("image/jpeg", 0.965).split(",")[1];
      };
    }, clips.length);
    for (const [i, clip] of clips.entries()) {
      await page.evaluate((c) => {
        document.getElementById("match").checked = true;
        document.querySelectorAll("#looks button")[c.outfit - 1].click();
      }, clip);
      await page.waitForFunction(
        (n) => +document.querySelector("#view").dataset.outfit === n,
        clip.outfit,
        { polling: 20 },
      );
      await page.evaluate(
        (c) => document.querySelector('[data-clip="' + c.id + '"]').click(),
        clip,
      );
      for (let j = 0; j < clip.frames; j++) {
        const data = await page.evaluate((args) => window.capture(...args), [clip, i, 1000 / fps]);
        const name = String(clip.start + j - clips[0].start + 1).padStart(4, "0") + ".jpg";
        fs.writeFileSync(path.join(out, "frames", name), Buffer.from(data, "base64"));
      }
      assert.equal(await page.locator("#motionPanel").getAttribute("data-action"), clip.id);
      console.log(clip.name, clip.start);
    }
  } finally {
    await browser.close();
  }
}
render().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
