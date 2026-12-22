import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const root = resolve("apps/web");
const require = createRequire(import.meta.url);
const { createServer } = await import(pathToFileURL(require.resolve("vite", { paths: [resolve("node_modules/vitest")] })).href);
const port = Number(process.env.HOSTEL_QA_PORT ?? 4197);
const html = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script>globalThis.process = { env: { NODE_ENV: "development" } };</script><script type="module" src="/@hostel-fixture"></script></html>';
const component = "src/features/operations/HostelWardenWorkspace.tsx";
const fixtureModule = resolve(root, "hostel-fixture.jsx");
const server = await createServer({
  root, configFile: false,
  oxc: { jsx: { runtime: "automatic" } },
  optimizeDeps: { noDiscovery: true, include: ["react", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime", "next/link", "lucide-react", "@arclivo/ui"] },
  server: { host: "127.0.0.1", port, strictPort: true, hmr: false },
  plugins: [{
    name: "hostel-fixture", enforce: "pre",
    resolveId: id => id === "/@hostel-fixture" ? fixtureModule : null,
    load: id => id.endsWith("/hostel-fixture.jsx") || id.endsWith("\\hostel-fixture.jsx") ? `
      import React from "react";
      import { createRoot } from "react-dom/client";
      import { HostelWardenWorkspace } from "/${component}";
      import "/src/styles/globals.css";
      createRoot(document.getElementById("root")).render(React.createElement(HostelWardenWorkspace));
    ` : null,
    transform(code, id) {
      if (!id.replaceAll("\\", "/").endsWith("/src/styles/globals.css")) return null;
      return code.split("\n").filter(line => !line.startsWith("@source") &&
        (!line.startsWith("@import") || line.includes("tailwindcss") || line.includes("@arclivo/ui/styles.css")))
        .join("\n").replace('@import "tailwindcss";', '@import "tailwindcss" source(none);') +
        '\n@source "../features/operations/HostelWardenWorkspace.tsx";';
    },
    configureServer(vite) {
      vite.middlewares.use((request, response, next) => {
        if (request.url !== "/") return next();
        void vite.transformIndexHtml("/", html).then(document => {
          response.setHeader("Content-Type", "text/html");
          response.end(document);
        }, next);
      });
    },
  }],
});

const hostelId = "10000000-0000-4000-8000-000000000001";
const roomId = "20000000-0000-4000-8000-000000000001";
const data = {
  hostels: [{ id: hostelId, name: "QA North Hall", code: "QA-N", branchId: null }],
  buildings: [], floors: [], rooms: [{ id: roomId, hostelId, roomNumber: "101", buildingName: "QA Main Hall", floorName: "1", approvedOccupancy: 2 }],
  beds: [{ id: "bed-1", roomId, code: "A1", status: "OCCUPIED" }, { id: "bed-2", roomId, code: "A2", status: "AVAILABLE" }],
  allocations: [], leaves: [], passes: [], observations: [], records: [], events: [], assignments: [],
  guardians: [], permissions: ["hostel.view", "hostel.manage_residents", "hostel.mark_attendance", "hostel.manage_rooms"],
  occupancy: { total: 2, occupied: 1, available: 1, reserved: 0, unavailable: 0, inactive: 0, percentage: 50 },
  totalRecords: 0, nextCursor: null, asOf: "2026-12-22T15:00:00Z",
};
const sections = [
  [["Home", "होम"], ["50%", "50%"]],
  [["Hostel", "छात्रावास"], ["QA Main Hall", "QA Main Hall"]],
  [["Attendance", "उपस्थिति"], ["Confirmed present", "उपस्थित की पुष्टि"]],
  [["Requests", "अनुरोध"], ["Request guardian consent", "अभिभावक की सहमति माँगें"]],
  [["More", "अधिक"], ["My Workspace", "मेरा कार्यस्थल"]],
];
const output = "artifacts/qa/hostel-phase12";
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.HOSTEL_QA_CHROMIUM });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/api/v1/school/hostel/workspace?*", route => route.fulfill({ json: { data, error: null } }));
  await mkdir(output, { recursive: true });
  let checks = 0;
  for (const [index, width] of [320, 360, 390, 430, 600, 768, 1024].entries()) {
    const hindi = index % 2 === 1;
    const dark = [320, 390, 768].includes(width);
    await page.setViewportSize({ width, height: width === 768 ? 475 : 820 });
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    await page.goto("http://127.0.0.1:" + port, { waitUntil: "commit", timeout: 30_000 });
    await page.getByText("50%", { exact: true }).waitFor({ timeout: 120_000 });
    await page.evaluate(value => document.documentElement.classList.toggle("dark", value), dark);
    const languageSwitch = page.getByRole("button", { name: hindi ? "हिन्दी" : "English", exact: true });
    if (await languageSwitch.count()) await languageSwitch.click();
    for (const [tab, content] of sections) {
      const button = page.getByRole("navigation").getByRole("button", { name: tab[Number(hindi)], exact: true });
      await button.click();
      await page.getByText(content[Number(hindi)], { exact: false }).first().waitFor();
      assert.equal(await button.getAttribute("aria-current"), "page");
      assert((await button.boundingBox())?.height >= 44, "Navigation touch target is too short");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Horizontal overflow at " + width + " on " + tab[0]);
      assert.equal(errors.length, 0, errors.join("\n"));
      checks++;
      if (width === 390 && ["Home", "Attendance"].includes(tab[0])) await page.screenshot({ path: output + "/" + tab[0].toLowerCase() + "-390-dark.png" });
    }
    console.log(width + "px: five screens / " + (hindi ? "Hindi" : "English") + " / " + (dark ? "dark" : "light"));
  }
  console.log(checks + " responsive browser checks passed using synthetic hostel responses.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
}
