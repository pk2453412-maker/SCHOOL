import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const webRoot = resolve("apps/web");
const require = createRequire(import.meta.url);
const vitePath = require.resolve("vite", { paths: [resolve("node_modules/vitest")] });
const { createServer } = await import(pathToFileURL(vitePath).href);

const port = Number(process.env.DRIVER_QA_PORT ?? 4196);
const widthList = [320, 360, 375, 390, 393, 412, 414, 428, 480, 600, 768, 1024];
const tripId = "test-trip";
const studentId = "test-student";
const stopId = "test-stop";
const data = {
  locationSharingEnabled: true,
  trips: [
    {
      id: tripId,
      routeId: "test-route",
      vehicleId: "test-vehicle",
      direction: "PICKUP",
      status: "IN_PROGRESS",
      scheduledDepartAt: "2026-12-20T07:00:00.000Z",
    },
  ],
  routes: [{ id: "test-route", name: "Fixture School Route" }],
  vehicles: [{ id: "test-vehicle", vehicleNo: "QA-BUS-03", registrationNo: "QA0003" }],
  stops: [
    {
      id: stopId,
      routeId: "test-route",
      name: "Fixture First Stop",
      stopOrder: 1,
      latitude: 19,
      longitude: 74,
    },
  ],
  students: [{ id: studentId, preferredDisplayName: "Fixture Student" }],
  events: [],
};
const operations = {
  departureCleared: true,
  records: [{ recordKey: "STOP_ARRIVED:" + stopId, kind: "STOP_ARRIVED" }],
  passengers: data.students,
  reconciled: {
    reconciled: false,
    stopsPending: [stopId],
    passengers: [
      { studentId, stopId, boarded: false, absent: false, received: false, onboard: false },
    ],
  },
  verifiedRecipients: [],
};
const fixture = [
  "<!doctype html><html lang='en'><meta charset='utf-8'>",
  "<meta name='viewport' content='width=device-width,initial-scale=1'><div id='root'></div>",
  '<script type="module" src="/@driver-visual-fixture"></script></html>',
].join("");
const source = [
  'import React from "react";',
  'import { createRoot } from "react-dom/client";',
  'import { DriverWebWorkspace } from "/src/features/operations/DriverWebWorkspace.tsx";',
  'import "/src/styles/globals.css";',
  'createRoot(document.getElementById("root")).render(React.createElement(DriverWebWorkspace));',
].join("\n");

const server = await createServer({
  root: webRoot,
  configFile: false,
  oxc: { jsx: { runtime: "automatic" } },
  server: { host: "127.0.0.1", port, strictPort: true, hmr: false },
  plugins: [
    {
      name: "driver-responsive-fixture",
      enforce: "pre",
      transform(code, id) {
        if (!id.replaceAll("\\", "/").endsWith("/src/styles/globals.css")) return null;
        // Keep the application theme and compile utilities used by this fixture only.
        return code.split("\n").filter((line) => !line.startsWith("@source") &&
          (!line.startsWith("@import") || line.includes("tailwindcss") || line.includes("@arclivo/ui/styles.css")))
          .join("\n")
          .replace('@import "tailwindcss";', '@import "tailwindcss" source(none);\n@source "../features/operations/DriverWebWorkspace.tsx";');
      },
      resolveId(id) {
        return id === "/@driver-visual-fixture"
          ? resolve(webRoot, "driver-visual-fixture.jsx")
          : null;
      },
      load(id) {
        return id.endsWith("/driver-visual-fixture.jsx") ||
          id.endsWith("\\driver-visual-fixture.jsx")
          ? source
          : null;
      },
      configureServer(vite) {
        vite.middlewares.use((req, res, next) => {
          if (req.url !== "/") return next();
          void vite.transformIndexHtml("/", fixture).then((html) => {
            res.setHeader("Content-Type", "text/html");
            res.end(html);
          }, next);
        });
      },
    },
  ],
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.DRIVER_QA_CHROMIUM });
  const page = await browser.newPage();
  page.setDefaultTimeout(30_000);
  page.on("console", (message) => { if (message.type() === "error") console.error(message.text()); });
  const failures = [];
  page.on("pageerror", (error) => failures.push(error.message));
  await page.route(/\/api\/v1\/school\/transport\/driver(?:\/.*)?$/, async (route) => {
    await route.fulfill({
      json: {
        data: route.request().url().endsWith("/operations") ? operations : data,
        error: null,
      },
    });
  });
  const sections = [
    [
      ["Home", "होम"],
      ["QA-BUS-03", "QA-BUS-03"],
    ],
    [
      ["Route", "मार्ग"],
      ["Fixture First Stop", "Fixture First Stop"],
    ],
    [
      ["Trip", "यात्रा"],
      ["Trip readiness and clearance", "यात्रा जाँच और मंज़ूरी"],
    ],
    [
      ["Students", "विद्यार्थी"],
      ["Fixture Student", "Fixture Student"],
    ],
    [
      ["More", "अधिक"],
      ["Delay reason", "देरी का कारण"],
    ],
  ];
  let passes = 0;
  for (const [index, width] of widthList.entries()) {
    const hindi = index % 2 === 1;
    const dark = width === 320 || width === 390 || width === 768;
    await page.setViewportSize({ width, height: width === 768 ? 470 : 820 });
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    await page.goto("http://127.0.0.1:" + port, { waitUntil: "domcontentloaded", timeout: 120_000 });
    await page.getByText("QA-BUS-03", { exact: true }).waitFor();
    if (dark) await page.evaluate(() => document.documentElement.classList.add("dark"));
    if (hindi) await page.getByRole("button", { name: "हिन्दी", exact: true }).click();
    for (const [tab, content] of sections) {
      const button = page.getByRole("button", { name: tab[Number(hindi)], exact: true });
      await button.click();
      await page.getByText(content[Number(hindi)], { exact: false }).first().waitFor();
      const bounds = await button.boundingBox();
      assert(bounds && bounds.height >= 44, "Navigation touch target is too short");
      assert.equal(await button.getAttribute("aria-current"), "page");
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        "Horizontal overflow at " + width + " on " + tab[0],
      );
      assert.equal(failures.length, 0, failures.join("\n"));
      passes++;
    }
    console.log(
      width +
        "px: five screens / " +
        (hindi ? "Hindi" : "English") +
        " / " +
        (dark ? "dark" : "light"),
    );
  }
  console.log(passes + " responsive browser checks passed with isolated fixtures.");
} finally {
  await browser?.close();
  await server.close();
}
