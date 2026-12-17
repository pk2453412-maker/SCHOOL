import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const CHROME_EXECUTABLE =
  process.env.CHROME_EXECUTABLE_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const AFTER_DIR = path.resolve(process.cwd(), "docs/student-documents/screenshots/after");

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function loadSunriseDemoCredentials() {
  const credsPath = path.resolve(process.cwd(), ".env.local-demo-accounts");
  assert.ok(fs.existsSync(credsPath), `Missing credentials file: ${credsPath}`);
  const map = new Map<string, string>();
  for (const raw of fs.readFileSync(credsPath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    map.set(line.slice(0, eq).trim(), line.slice(eq + 1).trim().replace(/^"(.*)"$/, "$1"));
  }
  const email = map.get("SUNRISE_SCHOOL_ADMIN_EMAIL")!;
  const password = map.get("SUNRISE_SCHOOL_ADMIN_PASSWORD")!;
  const schoolCode = map.get("SUNRISE_SCHOOL_ADMIN_CODE")!;
  assert.ok(email && password && schoolCode, "Missing SUNRISE_SCHOOL_ADMIN credentials");
  return { email, password, schoolCode };
}

class StudioCdpPage {
  private readonly ws: WebSocket;
  private nextId = 1;
  private readonly pending = new Map<
    number,
    { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }
  >();
  readonly pageErrors: string[] = [];
  readonly serverErrors: Array<{ url: string; status: number }> = [];

  private constructor(ws: WebSocket) {
    this.ws = ws;
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data)) as {
        id?: number;
        method?: string;
        params?: Record<string, unknown>;
        result?: Record<string, unknown>;
        error?: { message?: string };
      };
      if (msg.id && this.pending.has(msg.id)) {
        const entry = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) entry.reject(new Error(msg.error.message ?? "CDP failed"));
        else entry.resolve(msg.result ?? {});
        return;
      }
      if (msg.method === "Runtime.exceptionThrown") {
        const details = msg.params?.exceptionDetails as { text?: string; exception?: { description?: string } } | undefined;
        this.pageErrors.push(details?.exception?.description ?? details?.text ?? "Page exception");
      } else if (msg.method === "Network.responseReceived") {
        const resp = msg.params?.response as { url?: string; status?: number } | undefined;
        if (resp && typeof resp.status === "number" && resp.status >= 500) {
          this.serverErrors.push({ url: resp.url ?? "", status: resp.status });
        }
      }
    });
  }

  static async create(wsUrl: string): Promise<StudioCdpPage> {
    const ws = new WebSocket(wsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener("open", () => resolve(), { once: true });
      ws.addEventListener("error", () => reject(new Error("WebSocket error")), { once: true });
    });
    const page = new StudioCdpPage(ws);
    await page.send("Page.enable");
    await page.send("Runtime.enable");
    await page.send("Network.enable");
    await page.setViewport(1440, 900);
    return page;
  }

  async send(method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async setViewport(width: number, height: number): Promise<void> {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 768,
    });
    await sleep(180);
  }

  async evaluate<T>(expr: string): Promise<T> {
    const res = await this.send("Runtime.evaluate", {
      expression: `(async () => { return (${expr}); })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const ex = res.exceptionDetails as { text?: string; exception?: { description?: string } };
      throw new Error(ex.exception?.description ?? ex.text ?? "Eval error");
    }
    return (res.result as { value?: T } | undefined)?.value as T;
  }

  async goto(urlPath: string, timeoutMs = 45_000): Promise<void> {
    const url = urlPath.startsWith("http") ? urlPath : `${BASE_URL}${urlPath}`;
    await this.send("Page.navigate", { url });
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const state = await this.evaluate<string>("document.readyState");
      if (state === "complete") {
        await sleep(500);
        return;
      }
      await sleep(150);
    }
    throw new Error(`Navigation timeout: ${url}`);
  }

  async waitForText(text: string, timeoutMs = 45_000): Promise<void> {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const body = await this.evaluate<string>("document.body ? document.body.innerText : ''");
      if (body.includes(text)) return;
      await sleep(200);
    }
    throw new Error(`Timed out waiting for text "${text}" on ${await this.evaluate<string>("window.location.href")}`);
  }

  async fill(selector: string, value: string): Promise<void> {
    await this.evaluate<boolean>(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      if (setter) setter.call(el, ${JSON.stringify(value)});
      else el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
  }

  async clickByText(tag: string, needle: string): Promise<void> {
    const clicked = await this.evaluate<boolean>(`(() => {
      const els = Array.from(document.querySelectorAll(${JSON.stringify(tag)}))
        .filter((el) => (el.innerText || el.textContent || '').includes(${JSON.stringify(needle)}))
        .sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);
      const hit = els[0];
      if (!hit) return false;
      hit.scrollIntoView({ block: 'center' });
      hit.click();
      return true;
    })()`);
    assert.ok(clicked, `Failed to click <${tag}> containing "${needle}"`);
    await sleep(300);
  }

  async clickSelector(selector: string): Promise<void> {
    const clicked = await this.evaluate<boolean>(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      el.scrollIntoView({ block: 'center' });
      el.click();
      return true;
    })()`);
    assert.ok(clicked, `Failed to click selector "${selector}"`);
    await sleep(300);
  }

  async screenshot(fileName: string): Promise<string> {
    fs.mkdirSync(AFTER_DIR, { recursive: true });
    const full = path.join(AFTER_DIR, fileName);
    const res = await this.send("Page.captureScreenshot", { format: "png", fromSurface: true });
    fs.writeFileSync(full, Buffer.from(String(res.data ?? ""), "base64"));
    return full;
  }

  close() {
    this.ws.close();
  }
}

async function launchBrowser() {
  assert.ok(fs.existsSync(CHROME_EXECUTABLE), `Chrome missing at ${CHROME_EXECUTABLE}`);
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "arclivo-studio-e2e-"));
  const proc: ChildProcess = spawn(
    CHROME_EXECUTABLE,
    [
      "--headless=new",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe"] },
  );

  const wsUrl = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Chrome startup timeout")), 15_000);
    proc.stderr?.on("data", (chunk: Buffer) => {
      const m = chunk.toString("utf8").match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m?.[1]) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
  });

  const baseHttp = wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "");
  const targets = (await (await fetch(`${baseHttp}/json/list`)).json()) as Array<{
    type: string;
    webSocketDebuggerUrl: string;
  }>;
  const pageTarget = targets.find((t) => t.type === "page");
  assert.ok(pageTarget?.webSocketDebuggerUrl, "Missing page target");
  const page = await StudioCdpPage.create(pageTarget.webSocketDebuggerUrl);
  return {
    page,
    close: async () => {
      page.close();
      proc.kill();
      await sleep(400);
      try {
        fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch {
        // Windows Chrome subprocess handles may release temp dir slightly after exit
      }
    },
  };
}

async function runPdfScreenshotServer(): Promise<{ port: number; close: () => Promise<void> }> {
  const repoRoot = process.cwd();
  const server = http.createServer((req, res) => {
    const urlPath = (req.url ?? "/").split("?")[0]!;
    const rel = urlPath.replace(/^\/+/, "");
    const abs = path.resolve(repoRoot, rel);
    if (!abs.startsWith(path.resolve(repoRoot, "docs/student-documents/samples")) || !fs.existsSync(abs)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": "application/pdf" });
    fs.createReadStream(abs).pipe(res);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  return {
    port: addr.port,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

async function main() {
  const creds = loadSunriseDemoCredentials();
  const { page, close } = await launchBrowser();
  const pdfServer = await runPdfScreenshotServer();
  const viewports = [
    [320, 700],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [1920, 1080],
  ] as const;

  const results: Record<string, unknown> = { responsiveIdCards: [], responsiveCertificates: [], issued: {} };

  try {
    // 0. Unauthenticated privacy boundary checks (before login!)
    const unauthSig = await fetch(`${BASE_URL}/api/v1/school/students/documents/branding/asset?kind=signature`);
    assert.ok(unauthSig.status === 401 || unauthSig.status === 403, `Expected 401/403 unauth signature, got ${unauthSig.status}`);

    // 1. Authenticate as Sunrise School Admin
    await page.goto("/login");
    await page.waitForText("Sign in");
    await page.fill("#schoolCode", creds.schoolCode);
    await page.fill("#identifier", creds.email);
    await page.fill("#password", creds.password);
    await page.clickByText("button", "Sign in");

    const started = Date.now();
    while (Date.now() - started < 45_000) {
      const href = await page.evaluate<string>("window.location.href");
      if (href.includes("/portal")) break;
      await sleep(250);
    }

    // 2. Test ID Card Studio (/portal/students/id-cards)
    await page.setViewport(1440, 900);
    await page.goto("/portal/students/id-cards");
    await page.waitForText("Student ID Card Design Studio");
    await page.fill('[data-testid="student-search-input"]', "आर्यन");
    await page.waitForText("आर्यन शर्मा");
    await page.clickByText("button", "Clear");
    await page.clickByText("button", "Select Filtered");
    await page.clickSelector('[data-testid="student-row-DEMO-STD-03"]');
    await sleep(400);
    await page.fill('[data-testid="student-search-input"]', "");
    // Wait for Aryan's prefetched student photo to resolve as data URI inside SVG (<=30s on cold compile)
    const photoStart = Date.now();
    let dataImgs = 0;
    while (Date.now() - photoStart < 30_000) {
      dataImgs = await page.evaluate<number>(
        `Array.from(document.querySelectorAll('[data-testid="studio-primary-preview"] svg image')).filter((i) => (i.getAttribute('href') || '').startsWith('data:image')).length`,
      );
      if (dataImgs >= 2) break;
      await sleep(250);
    }
    assert.ok(dataImgs >= 2, `Expected logo + student photo data URIs in SVG, saw ${dataImgs}`);
    await sleep(300);
    await page.screenshot("after-id-cards-1440.png");

    // Verify SVG live preview rendered with Hindi Devanagari text
    const svgCheck = await page.evaluate<boolean>(
      `Boolean(document.querySelector('[data-testid="studio-primary-preview"] svg'))`,
    );
    assert.ok(svgCheck, "Live ID Card SVG preview did not render");

    // Open 10 Templates Gallery & capture screenshot
    await page.clickByText("button", "10 Templates");
    await sleep(500);
    await page.screenshot("after-id-gallery-1440.png");
    // Select Modern Cobalt inside gallery
    const selectedCobalt = await page.evaluate<boolean>(`(() => {
      const cards = Array.from(document.querySelectorAll('div'))
        .filter((d) => (d.innerText || '').includes('Modern Cobalt') && d.querySelector('button'))
        .sort((a, b) => (a.innerText || '').length - (b.innerText || '').length);
      const c = cards[0];
      const btn = c ? Array.from(c.querySelectorAll('button')).find((b) => b.textContent?.includes('Use Template') || b.textContent?.includes('Selected')) : null;
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    assert.ok(selectedCobalt, "Could not select Modern Cobalt from gallery");
    await sleep(400);

    // Ensure student "आर्यन शर्मा" still loaded in preview
    const previewHasHindi = await page.evaluate<boolean>(
      `Boolean(document.querySelector('[data-testid="studio-primary-preview"] svg')?.textContent?.includes("आर्यन शर्मा"))`,
    );
    assert.ok(previewHasHindi, "Live SVG preview did not update to Aryan Sharma (Hindi)");

    // Toggle A4 Sheet preview
    await page.clickByText("button", "A4 Sheet");
    await sleep(400);
    await page.screenshot("after-id-a4-sheet-1440.png");
    await page.clickByText("button", "Front + Back");

    // Test Sample PDF + 300 DPI PNG API response via browser cookies (retry only transient network reset during dev compile)
    const samplePdfCheck = await page.evaluate<{ status: number; magic: string; size: number }>(`(async () => {
      for (let i = 0; i < 4; i++) {
        try {
          const r = await fetch('/api/v1/school/students/id-cards/export', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'SAMPLE', format: 'PDF', design: { templateKey: 'modern-cobalt' } })
          });
          const buf = new Uint8Array(await r.arrayBuffer());
          return { status: r.status, magic: String.fromCharCode(...buf.slice(0, 5)), size: buf.byteLength };
        } catch (err) {
          if (i === 3) throw err;
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
      throw new Error("unreachable");
    })()`);
    assert.equal(samplePdfCheck.status, 200);
    assert.equal(samplePdfCheck.magic, "%PDF-");

    const samplePngCheck = await page.evaluate<{ status: number; isPng: boolean; size: number }>(`(async () => {
      for (let i = 0; i < 4; i++) {
        try {
          const r = await fetch('/api/v1/school/students/id-cards/export', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'SAMPLE', format: 'PNG_FRONT', design: { templateKey: 'modern-cobalt' } })
          });
          const buf = new Uint8Array(await r.arrayBuffer());
          return { status: r.status, isPng: buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47, size: buf.byteLength };
        } catch (err) {
          if (i === 3) throw err;
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
      throw new Error("unreachable");
    })()`);
    assert.equal(samplePngCheck.status, 200);
    assert.equal(samplePngCheck.isPng, true);

    // Issue official ID card via studio UI button!
    await page.clickByText("button", "Issue Official (");
    await page.waitForText("Issued 1 official ID card(s)", 35_000);
    await sleep(600);
    await page.screenshot("after-id-issued-1440.png");

    // Check light mode toggle cleanly too since studio supports both light and dark themes
    await page.evaluate(`(() => {
      document.documentElement.classList.remove('dark');
    })()`);
    await sleep(350);
    await page.screenshot("after-id-cards-light-1440.png");
    await page.evaluate(`(() => {
      document.documentElement.classList.add('dark');
    })()`);
    await sleep(250);

    // Responsive check across all 6 widths for ID Cards page
    for (const [w, h] of viewports) {
      await page.setViewport(w, h);
      const metrics = await page.evaluate<{ scrollWidth: number; innerWidth: number }>(
        "({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth })",
      );
      (results.responsiveIdCards as unknown[]).push({ width: w, height: h, ...metrics, ok: metrics.scrollWidth <= metrics.innerWidth });
      assert.ok(
        metrics.scrollWidth <= metrics.innerWidth + 1,
        `ID Cards overflow at ${w}px: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`,
      );
      if (w === 390) await page.screenshot("after-id-cards-390.png");
      if (w === 768) await page.screenshot("after-id-cards-768.png");
    }

    // 3. Test Certificate Studio (/portal/students/certificates)
    await page.setViewport(1440, 900);
    await page.goto("/portal/students/certificates");
    await page.waitForText("Certificate Design & Issuance Studio");
    await page.fill('[data-testid="student-search-input"]', "DEMO-STD-01");
    await page.waitForText("Om Roy");
    await page.clickByText("button", "Clear");
    await page.clickByText("button", "Select Filtered");
    await page.clickSelector('[data-testid="student-row-DEMO-STD-01"]');
    await page.fill('[data-testid="student-search-input"]', "");
    await sleep(500);
    await page.screenshot("after-certificates-1440.png");

    // Open 12 Templates gallery & capture screenshot
    await page.clickByText("button", "12 Templates");
    await sleep(500);
    await page.screenshot("after-cert-gallery-1440.png");
    await page.clickByText("button", "Selected");

    // Test variable insertion + live preview update
    await page.clickByText("button", "{{student.fullName}}");
    await sleep(300);
    const certHasStudent = await page.evaluate<boolean>(
      `Boolean(document.querySelector('[data-testid="studio-primary-preview"] svg')?.textContent?.includes("Om Roy"))`,
    );
    assert.ok(certHasStudent, "Certificate live SVG preview did not render Om Roy");

    // Issue official certificate for active selected student via UI
    await page.clickByText("button", "Approve, Issue & Download PDF");
    await page.waitForText("Issued 1 certificate(s)", 35_000);
    await sleep(600);
    await page.screenshot("after-certificates-issued-1440.png");

    // Verify Bonafide guard rejects withdrawn student (DEMO-STD-06 Neha Kulkarni)
    const contextJson = await page.evaluate<{ students: Array<{ id: string; admissionNumber: string }> }>(`(async () => {
      for (let i = 0; i < 4; i++) {
        try {
          return (await (await fetch('/api/v1/school/students/documents/context?mode=certificates')).json()).data;
        } catch (err) {
          if (i === 3) throw err;
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
      throw new Error("unreachable");
    })()`);
    const withdrawn = contextJson.students.find((s) => s.admissionNumber === "DEMO-STD-06");
    if (withdrawn) {
      const bonafideCheck = await page.evaluate<{ succeeded: number; failedReason: string | null }>(`(async () => {
        const r = await fetch('/api/v1/school/students/certificates/export', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'BULK',
            returnEnvelope: true,
            studentIds: [${JSON.stringify(withdrawn.id)}],
            certificateType: 'BONAFIDE',
            bodyTemplate: 'This is to certify that {{student.fullName}} is a student.',
            actionMode: 'ISSUE_IMMEDIATELY',
            exportFormat: 'NONE'
          })
        });
        const j = await r.json();
        return { succeeded: j.data?.succeeded?.length ?? 0, failedReason: j.data?.failed?.[0]?.reason ?? null };
      })()`);
      assert.equal(bonafideCheck.succeeded, 0);
      assert.ok(bonafideCheck.failedReason?.toLowerCase().includes("active enrollment"), "Expected active enrollment failure on Bonafide");
      (results as Record<string, unknown>).bonafideWithdrawnGuard = bonafideCheck.failedReason;
    }

    // Responsive check across all 6 widths for Certificate Studio page
    for (const [w, h] of viewports) {
      await page.setViewport(w, h);
      const metrics = await page.evaluate<{ scrollWidth: number; innerWidth: number }>(
        "({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth })",
      );
      (results.responsiveCertificates as unknown[]).push({ width: w, height: h, ...metrics, ok: metrics.scrollWidth <= metrics.innerWidth });
      assert.ok(
        metrics.scrollWidth <= metrics.innerWidth + 1,
        `Certificates overflow at ${w}px: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`,
      );
      if (w === 390) await page.screenshot("after-certificates-390.png");
      if (w === 768) await page.screenshot("after-certificates-768.png");
    }

    // 4. Public QR Verification pages (sample + live issued certificate + invalid token)
    const afterCertCtx = await page.evaluate<{
      certificateHistory: Array<{ status: string; certificateNumber: string; snapshot?: { qrVerifyUrl?: string | null } }>;
    }>(`(async () => {
      for (let i = 0; i < 4; i++) {
        try {
          return (await (await fetch('/api/v1/school/students/documents/context?mode=certificates')).json()).data;
        } catch (err) {
          if (i === 3) throw err;
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
      throw new Error("unreachable");
    })()`);
    const liveCertVerifyUrl = afterCertCtx.certificateHistory.find(
      (c) => c.status === "ISSUED" && c.snapshot?.qrVerifyUrl,
    )?.snapshot?.qrVerifyUrl;

    await page.setViewport(1280, 800);
    await page.goto("/verify/id-card?sample=1");
    await page.waitForText("SAMPLE PREVIEW");
    await page.screenshot("after-verify-id-card.png");

    if (liveCertVerifyUrl) {
      const verifyPath = liveCertVerifyUrl.startsWith("http")
        ? new URL(liveCertVerifyUrl).pathname + new URL(liveCertVerifyUrl).search
        : liveCertVerifyUrl;
      await page.goto(verifyPath);
      await page.waitForText("VALID");
      const verifyText = await page.evaluate<string>("document.body.innerText");
      assert.ok(/\b20\d{2}-\d{2}-\d{2}\b/.test(verifyText), `Expected YYYY-MM-DD issue date in verification UI, got: ${verifyText}`);
      assert.ok(!verifyText.includes("98200"), "Public QR verification leaked guardian phone number");
      assert.ok(!verifyText.includes("Aadhaar"), "Public QR verification mentioned restricted Aadhaar");
      await page.screenshot("after-verify-cert-valid.png");
      (results as Record<string, unknown>).liveCertVerifyPath = verifyPath;
    }

    await page.goto("/verify/certificate?ref=INVALID_REF&t=badtoken");
    await page.waitForText("NOT_FOUND");
    await page.screenshot("after-verify-cert-not-found.png");

    // 5. Render actual generated PDF files via Chrome PDF viewer over HTTP to inspect true PDF output
    await page.setViewport(950, 1280);
    await page.goto(`http://127.0.0.1:${pdfServer.port}/docs/student-documents/samples/id-cards/01-classic-academic.pdf#toolbar=0&navpanes=0`);
    await sleep(1200);
    await page.screenshot("pdf-render-id-01.png");

    await page.goto(`http://127.0.0.1:${pdfServer.port}/docs/student-documents/samples/print-sheets/a4-portrait-9cards-sheet.pdf#toolbar=0&navpanes=0`);
    await sleep(1400);
    await page.screenshot("pdf-render-a4-sheet.png");

    await page.goto(`http://127.0.0.1:${pdfServer.port}/docs/student-documents/samples/certificates/workflow-bonafide-certificate.pdf#toolbar=0&navpanes=0`);
    await sleep(1200);
    await page.screenshot("pdf-render-bonafide.png");

    assert.deepEqual(page.pageErrors, [], `Page errors detected: ${page.pageErrors.join("; ")}`);
    assert.deepEqual(page.serverErrors, [], `5xx errors detected: ${JSON.stringify(page.serverErrors)}`);

    console.log("E2E_DOCUMENT_STUDIO_PASSED", JSON.stringify(results, null, 2));
  } finally {
    await pdfServer.close();
    await close();
  }
}

main().catch((err) => {
  console.error("E2E_DOCUMENT_STUDIO_FAILED:", err);
  process.exit(1);
});
