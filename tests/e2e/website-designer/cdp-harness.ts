import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
export const CHROME_EXECUTABLE =
  process.env.CHROME_EXECUTABLE_PATH ??
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

export const SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  "docs/website-designer/screenshots",
);

export interface DesignerCredentials {
  email: string;
  password: string;
}

export function loadDesignerCredentials(): DesignerCredentials {
  const credsPath = path.resolve(process.cwd(), ".env.local-demo-accounts");
  assert.ok(fs.existsSync(credsPath), `Missing credentials file at ${credsPath}`);
  const map = new Map<string, string>();
  for (const raw of fs.readFileSync(credsPath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    map.set(line.slice(0, eq).trim(), line.slice(eq + 1).trim().replace(/^"(.*)"$/, "$1"));
  }
  const email = map.get("PLATFORM_WEBSITE_DESIGNER_DEMO_EMAIL") ?? "website-designer@arclivo.local";
  const password = map.get("PLATFORM_WEBSITE_DESIGNER_DEMO_PASSWORD");
  assert.ok(password, "PLATFORM_WEBSITE_DESIGNER_DEMO_PASSWORD must exist in .env.local-demo-accounts");
  return { email, password };
}

interface CdpMessage {
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { message?: string };
}

export class DesignerCdpPage {
  private readonly ws: WebSocket;
  private nextId = 1;
  private readonly pending = new Map<
    number,
    { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }
  >();
  readonly consoleErrors: string[] = [];
  readonly pageErrors: string[] = [];
  readonly serverErrors: Array<{ url: string; status: number }> = [];

  private constructor(ws: WebSocket) {
    this.ws = ws;
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data)) as CdpMessage;
      if (msg.id && this.pending.has(msg.id)) {
        const entry = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error) {
          entry.reject(new Error(msg.error.message ?? "CDP command failed"));
        } else {
          entry.resolve(msg.result ?? {});
        }
        return;
      }
      if (msg.method === "Runtime.consoleAPICalled") {
        const type = String(msg.params?.type ?? "");
        if (type === "error") {
          const args = (msg.params?.args as Array<{ value?: unknown; description?: string }>) ?? [];
          const text = args.map((a) => String(a.value ?? a.description ?? "")).join(" ");
          if (
            !text.includes("the server responded with a status of 403") &&
            !text.includes("status of 404") &&
            !text.includes("status of 400")
          ) {
            this.consoleErrors.push(text);
          }
        }
      } else if (msg.method === "Runtime.exceptionThrown") {
        const details = msg.params?.exceptionDetails as
          | { text?: string; exception?: { description?: string } }
          | undefined;
        this.pageErrors.push(details?.exception?.description ?? details?.text ?? "Uncaught page error");
      } else if (msg.method === "Network.responseReceived") {
        const resp = msg.params?.response as { url?: string; status?: number } | undefined;
        if (resp && typeof resp.status === "number" && resp.status >= 500) {
          this.serverErrors.push({ url: resp.url ?? "", status: resp.status });
        }
      }
    });
  }

  static async create(wsUrl: string): Promise<DesignerCdpPage> {
    const ws = new WebSocket(wsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener("open", () => resolve(), { once: true });
      ws.addEventListener("error", () => reject(new Error("CDP WebSocket failed to connect")), {
        once: true,
      });
    });
    const page = new DesignerCdpPage(ws);
    await page.send("Page.enable");
    await page.send("Runtime.enable");
    await page.send("Network.enable");
    await page.send("DOM.enable");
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
    await sleep(120);
  }

  async evaluate<T>(fnOrExpr: string): Promise<T> {
    const res = await this.send("Runtime.evaluate", {
      expression: `(async () => { return (${fnOrExpr}); })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const ex = res.exceptionDetails as { text?: string; exception?: { description?: string } };
      throw new Error(ex.exception?.description ?? ex.text ?? "Browser evaluation error");
    }
    const result = res.result as { value?: T } | undefined;
    return result?.value as T;
  }

  async goto(routePath: string, timeoutMs = 35_000): Promise<void> {
    const url = routePath.startsWith("http") ? routePath : `${BASE_URL}${routePath}`;
    await this.send("Page.navigate", { url });
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const ready = await this.evaluate<string>("document.readyState");
      if (ready === "complete") {
        await sleep(450);
        return;
      }
      await sleep(150);
    }
    throw new Error(`Timed out waiting for navigation to ${url}`);
  }

  async getUrl(): Promise<string> {
    return this.evaluate<string>("window.location.href");
  }

  async getBodyText(): Promise<string> {
    return this.evaluate<string>("document.body ? document.body.innerText : ''");
  }

  async waitForText(substring: string, timeoutMs = 40_000): Promise<void> {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const text = await this.getBodyText();
      if (text.includes(substring)) return;
      await sleep(200);
    }
    const currentText = await this.getBodyText();
    throw new Error(
      `Timed out waiting for text "${substring}" on ${await this.getUrl()}. Snippet: ${currentText.slice(0, 350)}`,
    );
  }

  async waitForUrlIncludes(segment: string, timeoutMs = 25_000): Promise<void> {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const current = await this.getUrl();
      if (current.includes(segment)) return;
      await sleep(150);
    }
    throw new Error(`Timed out waiting for URL to include "${segment}". Current URL: ${await this.getUrl()}`);
  }

  async waitForSelector(selector: string, timeoutMs = 25_000): Promise<void> {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const found = await this.evaluate<boolean>(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
      if (found) return;
      await sleep(150);
    }
    throw new Error(`Timed out waiting for selector "${selector}" on ${await this.getUrl()}`);
  }

  async fill(selector: string, value: string): Promise<void> {
    await this.waitForSelector(selector);
    const ok = await this.evaluate<boolean>(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) setter.call(el, ${JSON.stringify(value)});
      else el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    assert.ok(ok, `Failed to fill ${selector}`);
  }

  async click(selector: string): Promise<void> {
    await this.waitForSelector(selector);
    const ok = await this.evaluate<boolean>(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      el.scrollIntoView({ block: 'center' });
      el.click();
      return true;
    })()`);
    assert.ok(ok, `Failed to click ${selector}`);
  }

  async selectValue(selector: string, value: string): Promise<void> {
    await this.waitForSelector(selector);
    const ok = await this.evaluate<boolean>(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el || el.tagName !== 'SELECT') return false;
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      if (setter) setter.call(el, ${JSON.stringify(value)});
      else el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    assert.ok(ok, `Failed to set select ${selector}=${value}`);
  }

  async apiJson<T = unknown>(
    apiPath: string,
    init: { method?: string; body?: unknown } = {},
  ): Promise<{ status: number; json: { ok?: boolean; data?: T; error?: { code?: string; message?: string } } | null }> {
    return this.evaluate(`(async () => {
      const res = await fetch(${JSON.stringify(apiPath)}, {
        method: ${JSON.stringify(init.method ?? "GET")},
        credentials: 'same-origin',
        headers: ${init.body ? JSON.stringify({ "Content-Type": "application/json" }) : "{}"},
        body: ${init.body ? JSON.stringify(JSON.stringify(init.body)) : "undefined"}
      });
      const json = await res.json().catch(() => null);
      return { status: res.status, json };
    })()`);
  }

  async screenshot(fileName: string): Promise<string> {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    const fullPath = path.join(SCREENSHOT_DIR, fileName);
    const res = await this.send("Page.captureScreenshot", { format: "png", fromSurface: true });
    const b64 = String(res.data ?? "");
    assert.ok(b64.length > 100, `Empty screenshot buffer for ${fileName}`);
    fs.writeFileSync(fullPath, Buffer.from(b64, "base64"));
    return fullPath;
  }

  async clearCookies(): Promise<void> {
    await this.send("Network.clearBrowserCookies");
  }

  assertZeroUnexpectedErrors(context: string): void {
    assert.deepEqual(
      this.pageErrors,
      [],
      `Uncaught runtime errors (${context}): ${this.pageErrors.join(" | ")}`,
    );
    assert.deepEqual(
      this.serverErrors,
      [],
      `Unexpected 5xx responses (${context}): ${JSON.stringify(this.serverErrors)}`,
    );
  }

  close(): void {
    this.ws.close();
  }
}

export async function launchDesignerBrowser(): Promise<{
  page: DesignerCdpPage;
  close: () => Promise<void>;
}> {
  assert.ok(fs.existsSync(CHROME_EXECUTABLE), `Chrome executable missing: ${CHROME_EXECUTABLE}`);
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "arclivo-designer-e2e-"));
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
    const timer = setTimeout(() => reject(new Error("Chrome CDP startup timed out")), 15_000);
    proc.stderr?.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      const m = text.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m?.[1]) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    proc.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited prematurely (${code})`));
    });
  });

  const baseHttp = wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "");
  const targets = (await (await fetch(`${baseHttp}/json/list`)).json()) as Array<{
    type: string;
    webSocketDebuggerUrl: string;
  }>;
  const pageTarget = targets.find((t) => t.type === "page");
  assert.ok(pageTarget?.webSocketDebuggerUrl, "No page target found in Chrome");

  const page = await DesignerCdpPage.create(pageTarget.webSocketDebuggerUrl);
  return {
    page,
    close: async () => {
      page.close();
      proc.kill();
      await sleep(500);
      try {
        fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
      } catch {
        // Ignore transient Windows Chrome profile file lock on exit
      }
    },
  };
}

export async function loginAsWebsiteDesigner(page: DesignerCdpPage): Promise<void> {
  const { email, password } = loadDesignerCredentials();
  await page.clearCookies();
  await page.goto("/login");
  await page.waitForSelector('input[type="radio"][value="platform"]');

  const started = Date.now();
  while (Date.now() - started < 15_000) {
    await page.click('input[type="radio"][value="platform"]');
    await sleep(200);
    const hasSchoolCode = await page.evaluate<boolean>("Boolean(document.getElementById('schoolCode'))");
    if (!hasSchoolCode) break;
  }

  await page.waitForSelector('input[type="password"]');
  await page.fill('input[name="identifier"], input[type="email"], input[id="identifier"], input[id="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForUrlIncludes("/admin", 90_000);
  await page.goto("/admin/websites", 60_000);
  await page.waitForText("School Websites Workspace", 60_000);
}

export async function ensureLoggedInAsDesigner(page: DesignerCdpPage): Promise<void> {
  const url = await page.getUrl();
  if (url.startsWith(BASE_URL)) {
    const res = await page.apiJson("/api/v1/website-builder/templates");
    if (res.status === 200) return;
  }
  await loginAsWebsiteDesigner(page);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
