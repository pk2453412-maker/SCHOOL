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
  "docs/sales-executive/screenshots",
);

export interface SalesDemoCredentials {
  execAEmail: string;
  execAPassword: string;
  execBEmail: string;
  execBPassword: string;
}

export function loadSalesDemoCredentials(): SalesDemoCredentials {
  const credsPath = path.resolve(process.cwd(), ".env.local-demo-accounts");
  if (!fs.existsSync(credsPath)) {
    throw new Error(
      `Missing ${credsPath}. Run ALLOW_DEVELOPMENT_SEED=true NODE_ENV=development pnpm db:seed:sales-demo first.`,
    );
  }
  const map = new Map<string, string>();
  for (const raw of fs.readFileSync(credsPath, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    map.set(line.slice(0, eq).trim(), line.slice(eq + 1).trim().replace(/^"(.*)"$/, "$1"));
  }
  const execAEmail = map.get("SALES_EXEC_A_EMAIL") ?? "sales-exec-a@arclivo.local";
  const execAPassword = map.get("SALES_EXEC_A_PASSWORD");
  const execBEmail = map.get("SALES_EXEC_B_EMAIL") ?? "sales-exec-b@arclivo.local";
  const execBPassword = map.get("SALES_EXEC_B_PASSWORD");

  assert.ok(execAPassword, "SALES_EXEC_A_PASSWORD must exist in .env.local-demo-accounts");
  assert.ok(execBPassword, "SALES_EXEC_B_PASSWORD must exist in .env.local-demo-accounts");
  return { execAEmail, execAPassword, execBEmail, execBPassword };
}

interface CdpMessage {
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { message?: string };
}

export class CdpPage {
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
          // Expected negative tests (e.g. 403/400 API assertions) can log Failed to load resource in Chromium
          if (!text.includes("the server responded with a status of 403") && !text.includes("status of 404") && !text.includes("status of 400")) {
            this.consoleErrors.push(text);
          }
        }
      } else if (msg.method === "Runtime.exceptionThrown") {
        const details = msg.params?.exceptionDetails as { text?: string; exception?: { description?: string } } | undefined;
        this.pageErrors.push(details?.exception?.description ?? details?.text ?? "Uncaught page error");
      } else if (msg.method === "Network.responseReceived") {
        const resp = msg.params?.response as { url?: string; status?: number } | undefined;
        if (resp && typeof resp.status === "number" && resp.status >= 500) {
          this.serverErrors.push({ url: resp.url ?? "", status: resp.status });
        }
      }
    });
  }

  static async create(wsUrl: string): Promise<CdpPage> {
    const ws = new WebSocket(wsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener("open", () => resolve(), { once: true });
      ws.addEventListener("error", () => reject(new Error("CDP WebSocket failed to connect")), {
        once: true,
      });
    });
    const page = new CdpPage(ws);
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

  async goto(routePath: string, timeoutMs = 25_000): Promise<void> {
    const url = routePath.startsWith("http") ? routePath : `${BASE_URL}${routePath}`;
    await this.send("Page.navigate", { url });
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const ready = await this.evaluate<string>("document.readyState");
      if (ready === "complete") {
        await sleep(300);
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

  async waitForText(substring: string, timeoutMs = 35_000): Promise<void> {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const text = await this.getBodyText();
      if (text.includes(substring)) return;
      await sleep(200);
    }
    const currentText = await this.getBodyText();
    throw new Error(
      `Timed out waiting for text "${substring}" on ${await this.getUrl()}. Page snippet: ${currentText.slice(0, 400)}`,
    );
  }

  async waitForUrlIncludes(segment: string, timeoutMs = 20_000): Promise<void> {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const current = await this.getUrl();
      if (current.includes(segment)) return;
      await sleep(150);
    }
    throw new Error(`Timed out waiting for URL to include "${segment}". Current URL: ${await this.getUrl()}`);
  }

  async waitForSelector(selector: string, timeoutMs = 20_000): Promise<void> {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const found = await this.evaluate<boolean>(
        `Boolean(document.querySelector(${JSON.stringify(selector)}))`,
      );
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
    assert.ok(ok, `Failed to fill selector ${selector}`);
  }

  async fillByLabel(labelText: string, value: string): Promise<void> {
    const ok = await this.evaluate<boolean>(`(() => {
      const labels = Array.from(document.querySelectorAll('label'));
      const target = labels.find((l) => (l.textContent || '').toLowerCase().includes(${JSON.stringify(labelText.toLowerCase())}));
      if (!target) return false;
      const id = target.getAttribute('for');
      const el = id ? document.getElementById(id) : target.querySelector('input, textarea');
      if (!el) return false;
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) setter.call(el, ${JSON.stringify(value)});
      else el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    assert.ok(ok, `Failed to locate accessible input labeled "${labelText}"`);
  }

  async selectByLabel(labelText: string, value: string): Promise<void> {
    const ok = await this.evaluate<boolean>(`(() => {
      const labels = Array.from(document.querySelectorAll('label'));
      const target = labels.find((l) => (l.textContent || '').toLowerCase().includes(${JSON.stringify(labelText.toLowerCase())}));
      if (!target) return false;
      const id = target.getAttribute('for');
      const el = id ? document.getElementById(id) : target.querySelector('select');
      if (!el || el.tagName !== 'SELECT') return false;
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
      if (setter) setter.call(el, ${JSON.stringify(value)});
      else el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`);
    assert.ok(ok, `Failed to select "${value}" on select labeled "${labelText}"`);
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

  async clickButtonText(textSubstring: string): Promise<void> {
    const started = Date.now();
    while (Date.now() - started < 12_000) {
      const clicked = await this.evaluate<boolean>(`(() => {
        const btns = Array.from(document.querySelectorAll('button, a, [role="tab"]'));
        const btn = btns.find((b) => !b.disabled && (b.textContent || '').toLowerCase().includes(${JSON.stringify(textSubstring.toLowerCase())}));
        if (!btn) return false;
        btn.scrollIntoView({ block: 'center' });
        btn.click();
        return true;
      })()`);
      if (clicked) return;
      await sleep(150);
    }
    throw new Error(`Timed out waiting for clickable "${textSubstring}" on ${await this.getUrl()}`);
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

  async hasHorizontalOverflow(): Promise<{ overflow: boolean; scrollWidth: number; clientWidth: number }> {
    return this.evaluate(`(() => {
      const de = document.documentElement;
      return {
        overflow: de.scrollWidth > de.clientWidth + 2,
        scrollWidth: de.scrollWidth,
        clientWidth: de.clientWidth,
      };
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
      `Uncaught runtime page errors (${context}): ${this.pageErrors.join(" | ")}`,
    );
    assert.deepEqual(
      this.serverErrors,
      [],
      `Unexpected 5xx HTTP responses (${context}): ${JSON.stringify(this.serverErrors)}`,
    );
  }

  close(): void {
    this.ws.close();
  }
}

export async function launchBrowserSession(): Promise<{
  page: CdpPage;
  close: () => Promise<void>;
}> {
  if (!fs.existsSync(CHROME_EXECUTABLE)) {
    throw new Error(`Chrome executable not found at ${CHROME_EXECUTABLE}`);
  }
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "arclivo-sales-e2e-"));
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
      reject(new Error(`Chrome exited prematurely with code ${code}`));
    });
  });

  const baseHttp = wsUrl.replace(/^ws:/, "http:").replace(/\/devtools\/browser\/.*$/, "");
  const targets = (await (await fetch(`${baseHttp}/json/list`)).json()) as Array<{
    type: string;
    webSocketDebuggerUrl: string;
  }>;
  const pageTarget = targets.find((t) => t.type === "page");
  assert.ok(pageTarget?.webSocketDebuggerUrl, "No page target found in headless Chrome");

  const page = await CdpPage.create(pageTarget.webSocketDebuggerUrl);

  return {
    page,
    close: async () => {
      page.close();
      proc.kill();
      await sleep(300);
      fs.rmSync(userDataDir, { recursive: true, force: true });
    },
  };
}

export async function loginAsSalesExecutive(
  page: CdpPage,
  email: string,
  password: string,
): Promise<void> {
  await page.clearCookies();
  await page.goto("/login");
  await page.waitForSelector('input[type="radio"][value="platform"]');

  // Retry platform radio toggle until React hydration removes the School code input
  const started = Date.now();
  while (Date.now() - started < 15_000) {
    await page.click('input[type="radio"][value="platform"]');
    await sleep(150);
    const hasSchoolCode = await page.evaluate<boolean>("Boolean(document.getElementById('schoolCode'))");
    if (!hasSchoolCode) break;
  }

  await page.waitForSelector('input[type="password"]');
  await page.fill('input[name="identifier"], input[type="email"], input[id="identifier"], input[id="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForUrlIncludes("/admin/sales", 45_000);
  await page.waitForText("Total Assigned Leads", 35_000);
}

export async function ensureLoggedInAsExecA(page: CdpPage): Promise<void> {
  const creds = loadSalesDemoCredentials();
  const current = await page.getUrl();
  if (current.startsWith(BASE_URL)) {
    const body = await page.getBodyText();
    if (body.includes("Aarav Mehta")) {
      const check = await page.apiJson("/api/v1/platform/sales/dashboard");
      if (check.status === 200) return;
    }
  }
  await loginAsSalesExecutive(page, creds.execAEmail, creds.execAPassword);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
