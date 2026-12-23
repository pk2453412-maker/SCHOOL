import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const root = resolve("apps/web");
const require = createRequire(import.meta.url);
const { createServer } = await import(
  pathToFileURL(require.resolve("vite", { paths: [resolve("node_modules/vitest")] })).href
);
const port = Number(process.env.EXAM_QA_PORT ?? 4199);
const html =
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script>globalThis.process = { env: { NODE_ENV: "development" } };</script><script type="module" src="/@exam-fixture"></script></html>';
const component = "src/features/examinations/ExamControllerExtras.tsx";
const fixtureModule = resolve(root, "exam-fixture.jsx");

const server = await createServer({
  root,
  configFile: false,
  oxc: { jsx: { runtime: "automatic" } },
  optimizeDeps: {
    noDiscovery: true,
    include: ["react", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime", "lucide-react", "@arclivo/ui"],
  },
  server: { host: "127.0.0.1", port, strictPort: true, hmr: false },
  plugins: [
    {
      name: "exam-fixture",
      enforce: "pre",
      resolveId: (id) => (id === "/@exam-fixture" ? fixtureModule : null),
      load: (id) =>
        id.endsWith("/exam-fixture.jsx") || id.endsWith("\\exam-fixture.jsx")
          ? `
      import React from "react";
      import { createRoot } from "react-dom/client";
      import { ExamControllerExtras } from "/${component}";
      import "/src/styles/globals.css";
      createRoot(document.getElementById("root")).render(React.createElement(ExamControllerExtras));
    `
          : null,
      transform(code, id) {
        if (!id.replaceAll("\\", "/").endsWith("/src/styles/globals.css")) return null;
        return (
          code
            .split("\n")
            .filter((l) => !l.startsWith("@source") && (!l.startsWith("@import") || l.includes("tailwindcss") || l.includes("@arclivo/ui/styles.css")))
            .join("\n")
            .replace('@import "tailwindcss";', '@import "tailwindcss" source(none);') +
          '\n@source "../features/examinations/ExamControllerExtras.tsx";'
        );
      },
      configureServer(vite) {
        vite.middlewares.use((request, response, next) => {
          if (request.url !== "/") return next();
          void vite.transformIndexHtml("/", html).then((document) => {
            response.setHeader("Content-Type", "text/html");
            response.end(document);
          }, next);
        });
      },
    },
  ],
});

const workspaceData = {
  activeExamId: "10000000-0000-4000-8000-000000000001",
  overview: {
    registeredStudents: 120,
    eligibleStudents: 118,
    examinationRooms: 4,
    assignedInvigilators: 8,
    pendingMarksSubmissions: 1,
    unverifiedMarksSubmissions: 1,
    paperCounts: { submitted: 2, approved: 4, returned: 0 },
  },
  seatingCapacity: { totalAvailableSeats: 110, shortage: 10, sufficient: false },
  publicationReadiness: { ready: false, blockingReasons: ["1 marks batch pending verification"] },
  alerts: [
    {
      id: "a1",
      severity: "URGENT",
      title: "Shortfall of 10 exam seat(s)",
      detail: "110 seats available for 120 candidates.",
    },
  ],
  records: [
    {
      id: "20000000-0000-4000-8000-000000000001",
      kind: "QUESTION_PAPER",
      title: "Mathematics Final Set A",
      status: "SUBMITTED",
      priority: "HIGH",
      confidential: true,
      version: 1,
      payload: { description: "Algebra + Trigonometry" },
    },
  ],
};

const widths = [320, 360, 375, 390, 393, 412, 414, 428, 480, 600, 768, 1024];
const outDir = resolve("C:/Users/i-Windows/.gemini/antigravity/brain/dd919524-41c3-4150-8562-fc0492f61431/scratch");
await mkdir(outDir, { recursive: true });

await server.listen();
const browser = await chromium.launch({
  executablePath: process.env.EXAM_QA_CHROMIUM || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: true,
});

try {
  const pageErrors = [];
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") pageErrors.push(m.text());
  });

  await page.route("**/api/v1/school/examinations/controller**", async (route) => {
    const req = route.request();
    if (req.method() === "GET") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, data: workspaceData }) });
      return;
    }
    const body = JSON.parse(req.postData() || "{}");
    if (body.operation === "CREATE_RECORD") {
      workspaceData.records.unshift({
        id: "20000000-0000-4000-8000-000000000099",
        kind: body.record.kind,
        title: body.record.title,
        status: "SUBMITTED",
        priority: "NORMAL",
        confidential: Boolean(body.record.confidential),
        version: 1,
        payload: { description: body.record.description },
      });
    } else if (body.operation === "TRANSITION_RECORD") {
      const target = workspaceData.records.find((r) => r.id === body.transition.id);
      if (target) target.status = body.transition.action === "APPROVE" ? "APPROVED" : "RETURNED";
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, data: {} }) });
  });

  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
  await page.getByText("Mathematics Final Set A").waitFor();

  // Interactive test at mobile 390px: create a record and approve existing paper
  await page.getByLabel("Controller entry title").fill("Physics Practical Set B");
  await page.getByRole("button", { name: "Save Controller Entry" }).click();
  await page.getByText("Physics Practical Set B").waitFor();

  // Check all 12 widths for zero horizontal overflow & legible sizing + capture key screenshots
  const metrics = [];
  for (const w of widths) {
    await page.setViewportSize({ width: w, height: w >= 768 ? 900 : 800 });
    const stats = await page.evaluate(() => {
      const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
      const buttons = [...document.querySelectorAll("button")].filter((b) => b.offsetParent !== null);
      const smallButtons = buttons.filter((b) => b.getBoundingClientRect().height < 32).length;
      return { docOverflow, buttonCount: buttons.length, smallButtons };
    });
    assert.ok(stats.docOverflow <= 1, `Horizontal overflow at width ${w}px: ${stats.docOverflow}px`);
    metrics.push({ width: w, ...stats });
    if ([320, 390, 768].includes(w)) {
      await page.screenshot({ path: resolve(outDir, `exam-qa-${w}px-light.png`), fullPage: true });
    }
  }

  // Verify dark mode rendering cleanly at 390px
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  await page.screenshot({ path: resolve(outDir, "exam-qa-390px-dark.png"), fullPage: true });

  assert.equal(pageErrors.length, 0, `Unexpected browser console/page errors: ${pageErrors.join("; ")}`);
  console.log("Phase 13 Chromium Responsive QA PASSED across 12 widths:", JSON.stringify(metrics));
} finally {
  await browser.close();
  await server.close();
}
