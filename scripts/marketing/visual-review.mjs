// Local Chrome visual review. Start the web app first, then run:
// node scripts/marketing/visual-review.mjs prior|baseline|final|interactions|performance [origin]
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const mode = process.argv[2] ?? "final";
if (!["prior", "baseline", "final", "interactions", "performance", "diagnostic", "landmarks"].includes(mode)) {
  throw new Error("Use prior, baseline, final, interactions, performance, diagnostic or landmarks");
}
const origin = process.argv[3] ?? "http://localhost:3100";
const chrome = process.env.CHROME_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
if (!existsSync(chrome)) throw new Error("Set CHROME_PATH to a Chrome executable");

const routes = [
  "/", "/products/school-erp", "/products/website-builder", "/products/mobile-apps",
  "/products/lms", "/products/finance", "/products/attendance", "/products/hr-payroll",
  "/products/examinations", "/solutions/schools", "/solutions/school-groups", "/about",
  "/book-demo", "/contact", "/templates", "/templates/modern-premium",
  "/templates/heritage-school", "/templates/creative-kindergarten",
  "/templates/modern-global-academy", "/resources",
  "/resources/practical-guide-to-digital-school-management",
  "/resources/how-to-evaluate-school-erp-software",
  "/resources/building-a-professional-school-website",
  "/resources/android-apk-and-iphone-pwa-explained",
  "/resources/improving-student-attendance-administration",
  "/resources/managing-school-fee-records",
];
const widths = [320, 390, 768, 1024, 1440, 1920];
const out = resolve("docs/marketing/image-review", mode);
mkdirSync(out, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), "arclivo-chrome-"));
const browser = spawn(chrome, [
  "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
  "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank",
], { windowsHide: true, stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let socket;
try {
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 200 && !existsSync(portFile); i++) await sleep(100);
  if (!existsSync(portFile)) throw new Error("Chrome debugging endpoint did not start");
  const port = readFileSync(portFile, "utf8").split(/\r?\n/)[0];
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r, j) => { socket.onopen = r; socket.onerror = j; });
  let sequence = 0;
  const pending = new Map();
  const errors = [];
  const consoleMessages = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const item = pending.get(message.id);
      if (!item) return;
      pending.delete(message.id);
      message.error ? item.reject(new Error(message.error.message)) : item.resolve(message.result);
    } else if (message.method === "Runtime.exceptionThrown") {
      errors.push(message.params.exceptionDetails.text);
    } else if (message.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(message.params.type)) {
      consoleMessages.push({ type: message.params.type, text: message.params.args.map(a => a.value ?? a.description).join(" ") });
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const navigate = async (route) => {
    const url = origin + route;
    const result = await send("Page.navigate", { url });
    if (result.errorText) throw new Error(result.errorText);
    for (let i = 0; i < 1200; i++) {
      try {
        if (await evaluate(`location.href === ${JSON.stringify(url)} && document.readyState === "complete" && !!document.querySelector("main")`)) break;
      } catch {}
      if (i === 1199) throw new Error(`Page did not load: ${url}`);
      await sleep(100);
    }
    await evaluate('document.fonts.ready.then(() => true)');
    // Hide the development-only Next.js indicator in captured evidence.
    await evaluate(`(() => { const s = document.createElement("style"); s.textContent = "nextjs-portal { display: none !important }"; document.head.append(s); return true })()`);
  };
  const viewport = (width) => send("Emulation.setDeviceMetricsOverride", {
    width, height: width < 768 ? 844 : 900, deviceScaleFactor: 1, mobile: false,
  });
  const shot = async (name, position) => {
    await evaluate(`(async () => {
      const img = document.querySelector('main img[src*="marketing%2Fimages"], main img[src*="/marketing/images"]');
      if (${JSON.stringify(position)} === "intro" && document.querySelector("#platform-overview")) {
        document.querySelector("#platform-overview").scrollIntoView({ block: "start", behavior: "instant" });
        await Promise.all([...document.querySelectorAll("#platform-overview img")].map(i => i.decode().catch(() => {})));
      } else if (${JSON.stringify(position)} === "image" && img) {
        img.scrollIntoView({ block: "center", behavior: "instant" });
        try { await img.decode() } catch {}
      } else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      return true;
    })()`);
    const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 80, fromSurface: true });
    writeFileSync(join(out, name + ".jpg"), Buffer.from(data, "base64"));
  };
  await send("Page.enable");
  await send("Runtime.enable");
  if (mode === "baseline" || mode === "prior") {
    for (const width of [390, 1440]) {
      await viewport(width);
      await navigate("/products/website-builder");
      const layout = await evaluate(`(() => ({
        width: innerWidth, client: document.documentElement.clientWidth,
        scroll: document.documentElement.scrollWidth,
        overflow: [...document.querySelectorAll("main *")]
          .filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
          .slice(0, 15).map(e => ({
            tag: e.tagName, className: String(e.className).slice(0, 110),
            width: Math.round(e.getBoundingClientRect().width),
            right: Math.round(e.getBoundingClientRect().right),
            minWidth: getComputedStyle(e).minWidth,
            parentClass: String(e.parentElement?.className).slice(0, 100)
          }))
      }))()`);
      writeFileSync(join(out, `website-builder-${width}-layout.json`), JSON.stringify(layout, null, 2));
      await shot(`website-builder-${width}-top`, "top");
      await navigate("/");
      await shot(`home-${width}-editorial`, "intro");
    }
  } else if (mode === "landmarks") {
    const results = [];
    await viewport(1440);
    for (const route of ["/book-demo", "/templates"]) {
      await navigate(route);
      results.push({ route, ...await evaluate(`({
        main: document.querySelectorAll("main").length, h1: document.querySelectorAll("h1").length,
        title: document.title, canonical: document.querySelector('link[rel="canonical"]')?.href
      })`) });
    }
    writeFileSync(join(out, "results.json"), JSON.stringify({ origin, results, errors, consoleMessages }, null, 2));
    console.log(JSON.stringify({ results, errors, consoleMessages }, null, 2));
    if (results.some(r => r.main !== 1 || r.h1 < 1 || !r.canonical) || errors.length) process.exitCode = 1;
  } else if (mode === "diagnostic") {
    await viewport(Number(process.argv[5] ?? 320));
    await navigate(process.argv[4] ?? "/products/mobile-apps");
    console.log(JSON.stringify(await evaluate(`(() => ({
      width: innerWidth, client: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth,
      elements: [...document.querySelectorAll("main *")]
        .filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
        .slice(0, 30).map(e => ({ tag: e.tagName, className: String(e.className).slice(0, 180),
          text: e.innerText?.slice(0, 65), right: Math.round(e.getBoundingClientRect().right),
          width: Math.round(e.getBoundingClientRect().width) }))
    }))()`), null, 2));
  } else if (mode === "interactions") {
    const checks = [
      ["/", "Daily campus timeline chapters", "aria-selected", true],
      ["/products/school-erp", "ERP Command Center modules", "aria-selected"],
      ["/products/website-builder", "Select fictional school template", "aria-pressed"],
      ["/products/mobile-apps", "Select fictional school brand", "aria-pressed"],
      ["/products/mobile-apps", "Select mobile role workspace", "aria-pressed"],
      ["/products/lms", "Classroom learning progression", "aria-selected"],
      ["/products/finance", "Financial ledger workflow steps", "aria-selected"],
      ["/products/attendance", "Daily attendance timeline stages", "aria-selected"],
      ["/products/hr-payroll", "Employee lifecycle stages", "aria-selected"],
      ["/products/examinations", "Examination workflow stages", "aria-selected"],
      ["/products/automation", "Illustrative automation workflows", "aria-selected"],
      ["/products/analytics", "Select sample dataset", "aria-selected"],
      ["/solutions/schools", "School profile selector", "aria-selected", true],
      ["/solutions/school-groups", "Fictional sister campuses in group network", "aria-selected", true],
      ["/pricing", "Billing preference", "aria-pressed"],
      ["/demo", "Demo module stops", "aria-selected"],
      ["/templates/modern-premium", "Preview viewport width", "aria-pressed"],
    ];
    await viewport(1440);
    const results = [];
    for (const [route, label, attribute, checkPhoto] of checks) {
      await navigate(route);
      const result = await evaluate(`(async () => {
        const group = document.querySelector('[aria-label=' + CSS.escape(${JSON.stringify(label)}) + ']');
        const buttons = [...(group?.querySelectorAll("button") ?? [])];
        const target = ${JSON.stringify(route === "/" ? true : false)} ? buttons[1] : buttons.at(-1);
        if (!target) return { passed: false, reason: "Missing controls", count: buttons.length };
        const before = [...document.querySelectorAll("main img")].map(i => i.getAttribute("alt")).join("|");
        target.click();
        await new Promise(r => setTimeout(r, 350));
        const after = [...document.querySelectorAll("main img")].map(i => i.getAttribute("alt")).join("|");
        return { passed: target.getAttribute(${JSON.stringify(attribute)}) === "true" &&
          (!${!!checkPhoto} || before !== after), count: buttons.length,
          selected: target.getAttribute(${JSON.stringify(attribute)}), photoChanged: before !== after };
      })()`);
      results.push({ route, label, ...result });
    }
    for (const route of ["/book-demo", "/contact"]) {
      await navigate(route);
      const result = await evaluate(`(() => {
        const form = document.querySelector("main form");
        return { passed: !!form && !form.checkValidity(),
          requiredFields: form?.querySelectorAll("[required]").length ?? 0 };
      })()`);
      results.push({ route, label: "Empty form validation", ...result });
    }
    await navigate("/templates/modern-premium");
    const previewNavigation = await evaluate(`(async () => {
      const frame = document.querySelector(".marketing-template-preview");
      const link = frame?.querySelector('a[href="/about"]');
      const before = frame?.querySelector(".ws-main")?.textContent;
      if (!link) return { passed: false, reason: "Missing preview link" };
      link.click();
      await new Promise(r => setTimeout(r, 350));
      return { passed: location.pathname === "/templates/modern-premium" &&
        before !== frame?.querySelector(".ws-main")?.textContent };
    })()`);
    results.push({ route: "/templates/modern-premium", label: "Sandboxed About navigation", ...previewNavigation });
    writeFileSync(join(out, "results.json"), JSON.stringify({ origin, results, errors, consoleMessages }, null, 2));
    console.log(JSON.stringify({ results, errors, consoleMessages }, null, 2));
    if (results.some(r => !r.passed) || errors.length || consoleMessages.some(m => m.type === "error")) process.exitCode = 1;
  } else if (mode === "performance") {
    await send("Network.enable");
    await send("Network.setCacheDisabled", { cacheDisabled: true });
    await send("Page.addScriptToEvaluateOnNewDocument", { source: `
      window.__reviewVitals = { lcp: 0, cls: 0 };
      let start = 0, last = 0, session = 0;
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) window.__reviewVitals.lcp = e.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          if (e.hadRecentInput) continue;
          if (e.startTime - last > 1000 || e.startTime - start > 5000) {
            start = e.startTime; session = 0;
          }
          session += e.value; last = e.startTime;
          window.__reviewVitals.cls = Math.max(window.__reviewVitals.cls, session);
        }
      }).observe({ type: "layout-shift", buffered: true });
    ` });
    const results = [];
    for (const width of [390, 1440]) {
      await send("Page.navigate", { url: "about:blank" });
      await sleep(300);
      await viewport(width);
      await navigate("/");
      await sleep(2500);
      const data = await evaluate(`({
        ...window.__reviewVitals,
        scrollY: window.scrollY,
        transferBytes: [...performance.getEntriesByType("navigation"), ...performance.getEntriesByType("resource")]
          .reduce((sum, e) => sum + (e.transferSize || 0), 0),
        photoResources: performance.getEntriesByType("resource")
          .filter(e => e.name.includes("marketing%2Fimages") || e.name.includes("/marketing/images"))
          .map(e => ({ url: e.name, encodedBodyBytes: e.encodedBodySize }))
      })`);
      const photo = await evaluate(`(async () => {
        const image = document.querySelector('main img[src*="marketing%2Fimages"], main img[src*="/marketing/images"]');
        if (!image) return null;
        image.scrollIntoView({ block: "center", behavior: "instant" });
        try { await image.decode() } catch {}
        const entry = performance.getEntriesByName(image.currentSrc).at(-1);
        return { currentSrc: image.currentSrc, renderedWidth: Math.round(image.getBoundingClientRect().width),
          naturalWidth: image.naturalWidth, encodedBodyBytes: entry?.encodedBodySize ?? null,
          transferBytes: entry?.transferSize ?? null };
      })()`);
      results.push({ width, ...data, photo });
    }
    writeFileSync(join(out, "results.json"), JSON.stringify({ origin, results, errors, consoleMessages }, null, 2));
    console.log(JSON.stringify({ results, errors, consoleMessages }, null, 2));
  } else {
    const results = [];
    for (const route of routes) {
      for (const width of widths) {
        await viewport(width);
        await navigate(route);
        const result = await evaluate(`(async () => {
          const images = [...document.querySelectorAll("main img")];
          await Promise.all(images.map(async i => { i.loading = "eager"; try { await i.decode() } catch {} }));
          return {
            width: innerWidth, client: document.documentElement.clientWidth,
            scroll: document.documentElement.scrollWidth, title: document.title,
            images: images.length, broken: images.filter(i => !i.naturalWidth).map(i => i.currentSrc || i.src),
            canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href")
          };
        })()`);
        results.push({ route, ...result });
        if ([390, 1440].includes(width)) {
          const slug = route === "/" ? "home" : route.slice(1).replaceAll("/", "--");
          await shot(`${slug}-${width}`, route === "/" ? "image" : "image");
        }
      }
      console.log(`Reviewed ${route}`);
    }
    writeFileSync(join(out, "results.json"), JSON.stringify({ origin, widths, results, errors, consoleMessages }, null, 2));
    const failures = results.filter(r => r.scroll > r.client || r.broken.length || !r.canonical);
    console.log(JSON.stringify({ runs: results.length, failures, errors }, null, 2));
    if (failures.length || errors.length) process.exitCode = 1;
  }
} finally {
  socket?.close();
  browser.kill();
}
