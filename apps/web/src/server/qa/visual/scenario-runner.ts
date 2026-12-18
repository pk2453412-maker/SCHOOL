import fs from "node:fs/promises";
import path from "node:path";
import { comparePngScreenshots } from "./comparison";
import { requireFreshQaIsolationAttestation } from "./isolation-guard";
import { inspectPageLayout } from "./layout-inspector";
import type { LayoutFinding, VisualTestScenario } from "./types";

export interface VisualBrowserPage {
  setViewportSize(size: { width: number; height: number }): Promise<void>;
  emulateMedia(options: { colorScheme: "light" | "dark"; reducedMotion: "reduce" }): Promise<void>;
  goto(url: string): Promise<unknown>;
  evaluate<T, Arg = undefined>(fn: (arg: Arg) => T | Promise<T>, arg?: Arg): Promise<T>;
  addStyleTag(options: { content: string }): Promise<unknown>;
  addInitScript(
    fn: (arg: { timestamp: number }) => void,
    arg: { timestamp: number },
  ): Promise<void>;
  screenshot(options: { fullPage: boolean; animations: "disabled" }): Promise<Buffer>;
}

export interface VisualScenarioRunResult {
  schemaVersion: 1;
  visualTestId: string;
  featureId: string;
  module: string;
  route: string;
  role: string;
  requiredFixture: string;
  fixtureVersion: string;
  sourceRevision: string;
  viewport: VisualTestScenario["viewport"];
  theme: VisualTestScenario["theme"];
  language: string;
  timezone: string;
  fixedDateTime: string;
  interactionState: string;
  screenshotType: VisualTestScenario["screenshotType"];
  approvedBaselineReference: string | null;
  browser: string;
  state: string;
  screenshotPath: string;
  differencePath: string | null;
  layoutFindingPath: string;
  layoutFindingCount: number;
  durationMs: number;
  threshold: VisualTestScenario["comparison"];
  changedPixelCount: number;
  differentPixelRatio: number | null;
  affectedRegion: { x: number; y: number; width: number; height: number } | null;
  summary: string;
}

function safeSegment(value: string): string {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}$/.test(value))
    throw new Error("Unsafe visual run path segment.");
  return value;
}

async function waitForVisualReadiness(
  page: VisualBrowserPage,
  readySelector?: string,
): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts?.ready;
    const images = Array.from(document.images);
    await Promise.all(
      images.map((image) => {
        if (image.complete) return Promise.resolve();
        return new Promise<void>((resolve) => {
          image.addEventListener("load", () => resolve(), { once: true });
          image.addEventListener("error", () => resolve(), { once: true });
        });
      }),
    );
  });

  if (readySelector) {
    await page.evaluate(
      (selector) =>
        new Promise<void>((resolve, reject) => {
          if (document.querySelector(selector)) return resolve();
          const observer = new MutationObserver(() => {
            if (document.querySelector(selector)) {
              observer.disconnect();
              resolve();
            }
          });
          observer.observe(document.documentElement, {
            childList: true,
            subtree: true,
            attributes: true,
          });
          window.setTimeout(() => {
            observer.disconnect();
            reject(new Error(`Application readiness selector not found: ${selector}`));
          }, 30_000);
        }),
      readySelector,
    );
  }

  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        let previous = "";
        let stableFrames = 0;
        const started = performance.now();
        const sample = () => {
          const root = document.documentElement;
          const current = `${root.scrollWidth}:${root.scrollHeight}:${root.clientWidth}:${root.clientHeight}`;
          stableFrames = current === previous ? stableFrames + 1 : 0;
          previous = current;
          if (stableFrames >= 3) return resolve();
          if (performance.now() - started > 15_000)
            return reject(new Error("Page layout did not stabilize within 15 seconds."));
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      }),
  );
}

export async function runVisualScenario(input: {
  page: VisualBrowserPage;
  scenario: VisualTestScenario;
  baseUrl: string;
  isolationAttestationPath: string;
  runId: string;
  sourceRevision: string;
  outputRoot: string;
  approvedBaseline: Buffer | null;
  readySelector?: string;
  prepare?: (page: VisualBrowserPage, scenario: VisualTestScenario) => Promise<void>;
}): Promise<VisualScenarioRunResult> {
  const started = Date.now();
  const visualTestId = safeSegment(input.scenario.visualTestId);
  const runId = safeSegment(input.runId);
  await requireFreshQaIsolationAttestation({
    attestationPath: input.isolationAttestationPath,
    baseUrl: input.baseUrl,
    databaseUrl: process.env.DATABASE_URL,
  });
  const outputDir = path.resolve(input.outputRoot, runId, "visual");
  const scenarioDir = path.join(outputDir, visualTestId);
  await fs.mkdir(scenarioDir, { recursive: true });

  await input.page.setViewportSize({
    width: input.scenario.viewport.width,
    height: input.scenario.viewport.height,
  });
  await input.page.emulateMedia({
    colorScheme: input.scenario.theme === "dark" ? "dark" : "light",
    reducedMotion: "reduce",
  });
  await input.page.addInitScript(
    ({ timestamp }) => {
      const NativeDate = Date;
      type FixedDateArgs =
        | []
        | [value: string | number]
        | [
            year: number,
            month: number,
            date?: number,
            hours?: number,
            minutes?: number,
            seconds?: number,
            ms?: number,
          ];
      class FixedDate extends NativeDate {
        constructor(...args: FixedDateArgs) {
          if (args.length === 0) super(timestamp);
          else if (args.length === 1) super(args[0]);
          else
            super(
              args[0] as number,
              args[1] as number,
              args[2],
              args[3],
              args[4],
              args[5],
              args[6],
            );
        }
        static now() {
          return timestamp;
        }
      }
      Object.defineProperty(window, "Date", {
        configurable: true,
        writable: true,
        value: FixedDate,
      });
    },
    { timestamp: Date.parse(input.scenario.fixedDateTime) },
  );
  const url = new URL(input.scenario.route, input.baseUrl).toString();
  await input.page.goto(url);
  await input.prepare?.(input.page, input.scenario);
  await input.page.addStyleTag({
    content:
      "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;scroll-behavior:auto!important;caret-color:transparent!important}",
  });
  await waitForVisualReadiness(input.page, input.readySelector);

  const screenshot = await input.page.screenshot({ fullPage: true, animations: "disabled" });
  const screenshotFile = "current.png";
  const screenshotPath = path.join(scenarioDir, screenshotFile);
  await fs.writeFile(screenshotPath, screenshot);
  const browserMetadata = await input.page.evaluate(() => ({
    userAgent: navigator.userAgent,
    language: navigator.language,
    devicePixelRatio: window.devicePixelRatio,
    operatingSystem: navigator.platform,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    darkTheme: window.matchMedia("(prefers-color-scheme: dark)").matches,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }));
  const environmentMismatches: string[] = [];
  if (
    browserMetadata.viewportWidth !== input.scenario.viewport.width ||
    browserMetadata.viewportHeight !== input.scenario.viewport.height
  ) {
    environmentMismatches.push("viewport");
  }
  if (Math.abs(browserMetadata.devicePixelRatio - input.scenario.viewport.deviceScaleFactor) > 0.01)
    environmentMismatches.push("devicePixelRatio");
  if (
    input.scenario.language &&
    !browserMetadata.language.toLowerCase().startsWith(input.scenario.language.toLowerCase())
  )
    environmentMismatches.push("language");
  if (browserMetadata.timezone !== input.scenario.timezone) environmentMismatches.push("timezone");
  if ((input.scenario.theme === "dark") !== browserMetadata.darkTheme)
    environmentMismatches.push("theme");
  const browserMatch =
    input.scenario.browser === "chromium"
      ? /Chrome|Chromium|HeadlessChrome/i.test(browserMetadata.userAgent)
      : input.scenario.browser === "firefox"
        ? /Firefox/i.test(browserMetadata.userAgent)
        : /Safari/i.test(browserMetadata.userAgent) &&
          !/Chrome|Chromium/i.test(browserMetadata.userAgent);
  if (!browserMatch) environmentMismatches.push("browser");
  const comparison = await comparePngScreenshots(
    input.approvedBaseline,
    screenshot,
    input.scenario.comparison,
  );
  const resultState = environmentMismatches.length > 0 ? "BLOCKED" : comparison.state;
  const diffBytes = comparison.differencePng;
  const diffPath = diffBytes ? path.join(scenarioDir, "difference.png") : null;
  if (diffPath && diffBytes) await fs.writeFile(diffPath, diffBytes);

  const layoutFindings: LayoutFinding[] = await inspectPageLayout(input.page, {
    featureId: input.scenario.featureId,
    route: input.scenario.route,
    screenshotReference: path.relative(input.outputRoot, screenshotPath).replaceAll(path.sep, "/"),
  });
  const layoutFindingPath = path.join(scenarioDir, "layout-findings.json");
  await fs.writeFile(
    layoutFindingPath,
    `${JSON.stringify({ schemaVersion: 1, findings: layoutFindings }, null, 2)}\n`,
    "utf8",
  );

  const result: VisualScenarioRunResult = {
    schemaVersion: 1,
    visualTestId,
    featureId: input.scenario.featureId,
    module: input.scenario.module,
    route: input.scenario.route,
    role: input.scenario.role,
    requiredFixture: input.scenario.requiredFixture,
    fixtureVersion: input.scenario.fixtureVersion,
    sourceRevision: input.sourceRevision,
    viewport: input.scenario.viewport,
    theme: input.scenario.theme,
    language: input.scenario.language,
    timezone: input.scenario.timezone,
    fixedDateTime: input.scenario.fixedDateTime,
    interactionState: input.scenario.interactionState,
    screenshotType: input.scenario.screenshotType,
    approvedBaselineReference: input.scenario.approvedBaselineReference,
    browser: browserMetadata.userAgent,
    state: resultState,
    screenshotPath: path.relative(input.outputRoot, screenshotPath).replaceAll(path.sep, "/"),
    differencePath: diffPath
      ? path.relative(input.outputRoot, diffPath).replaceAll(path.sep, "/")
      : null,
    layoutFindingPath: path.relative(input.outputRoot, layoutFindingPath).replaceAll(path.sep, "/"),
    layoutFindingCount: layoutFindings.length,
    durationMs: Date.now() - started,
    threshold: comparison.threshold,
    changedPixelCount: comparison.changedPixelCount,
    differentPixelRatio: comparison.differentPixelRatio,
    affectedRegion: comparison.affectedRegion,
    summary: `${comparison.summary} Layout findings: ${layoutFindings.length}. DPR ${browserMetadata.devicePixelRatio}; language ${browserMetadata.language}.${environmentMismatches.length ? ` Environment mismatch: ${environmentMismatches.join(", ")}.` : ""}`,
  };
  await fs.writeFile(
    path.join(scenarioDir, "result.json"),
    `${JSON.stringify({ ...result, browserMetadata, environmentMismatches, comparison: { ...comparison, differencePng: undefined } }, null, 2)}\n`,
    "utf8",
  );
  return result;
}
