import assert from "node:assert/strict";
import { ensureLoggedInAsDesigner, sleep, type DesignerCdpPage } from "./cdp-harness";

export async function runVisualBuilderWorkflowSpec(page: DesignerCdpPage): Promise<void> {
  await ensureLoggedInAsDesigner(page);
  await page.setViewport(1440, 900);

  const sunriseWebsiteId = "cf715c81-bb75-4ccf-9977-a86fbeb0f021";

  // 1. Check Project Overview Quality Audit panel
  await page.goto(`/admin/websites/${sunriseWebsiteId}`);
  await page.waitForText("Draft Quality, Accessibility & Responsive Audit");
  await page.screenshot("website-overview-quality.png");

  // 2. Open 3-Panel Visual Builder
  await page.goto(`/admin/websites/${sunriseWebsiteId}/builder`, 60_000);
  try {
    await page.waitForSelector('[data-testid="canvas-viewport-frame"]', 40_000);
  } catch (err) {
    const snippet = (await page.getBodyText()).slice(0, 500);
    throw new Error(`${(err as Error).message} | consoleErrors=${JSON.stringify(page.consoleErrors)} | pageErrors=${JSON.stringify(page.pageErrors)} | snippet=${snippet}`);
  }
  await sleep(500);
  await page.screenshot("visual-editor-3panel.png");

  // Test Device Switcher & Container-Query responsiveness inside Builder Canvas
  await page.click('[data-testid="device-tablet"]');
  await sleep(250);
  const tabletWidth = await page.evaluate<string>(
    `document.querySelector('[data-testid="canvas-viewport-frame"]')?.getAttribute('data-viewport-width') ?? ''`,
  );
  assert.equal(tabletWidth, "768");
  const tabletNavHidden = await page.evaluate<boolean>(`(() => {
    const nav = document.querySelector('[data-testid="canvas-viewport-frame"] .ws-header-nav-desktop');
    return nav ? getComputedStyle(nav).display === 'none' : false;
  })()`);
  assert.equal(tabletNavHidden, true, "Visual editor 768px preview must collapse desktop navigation");

  await page.click('[data-testid="device-mobile"]');
  await sleep(300);
  await page.click('[data-testid="canvas-viewport-frame"] .ws-mobile-toggle');
  await sleep(250);
  const mobileDrawerWorks = await page.evaluate<boolean>(`(() => {
    const drawer = document.getElementById('ws-mobile-navigation-drawer');
    return Boolean(drawer && getComputedStyle(drawer).display !== 'none' && drawer.getBoundingClientRect().height > 30);
  })()`);
  assert.equal(mobileDrawerWorks, true, "Mobile drawer inside Visual Editor canvas must toggle cleanly");
  await page.click('[data-testid="canvas-viewport-frame"] .ws-mobile-toggle');
  await sleep(200);
  await page.screenshot("visual-editor-mobile-canvas.png");

  // Test Zoom 25% & Fit & Desktop 1440px
  await page.click('[data-testid="device-desktop"]');
  await page.selectValue('[data-testid="zoom-selector"]', "0.25");
  await sleep(200);
  const scaledAttr = await page.evaluate<string>(
    `document.querySelector('[data-testid="canvas-viewport-frame"]')?.getAttribute('data-preview-scale') ?? ''`,
  );
  assert.equal(scaledAttr, "0.25", "Zoom 25% must scale desktop frame cleanly without altering 1440px container width");
  await page.selectValue('[data-testid="zoom-selector"]', "fit");
  await sleep(200);

  // Test Focus Mode & Quality Audit Modal inside Visual Editor
  await page.click('[data-testid="open-quality-audit-btn"]');
  await page.waitForSelector('[data-testid="quality-check-modal"]');
  await sleep(200);
  await page.screenshot("quality-checker-modal.png");
  await page.click('[data-testid="quality-check-modal"] button[aria-label="Close quality audit"]');

  // Test Fullscreen Preview Modal (verify isolated iframe renders fully styled!)
  await page.click('[data-testid="fullscreen-preview-btn"]');
  await page.waitForSelector('[data-testid="fullscreen-preview-overlay"]');
  await sleep(450);
  const iframeStyled = await page.evaluate<boolean>(`(() => {
    const iframe = document.querySelector('[data-testid="fullscreen-viewport-frame"] iframe');
    const doc = iframe?.contentDocument;
    if (!doc) return false;
    const hdrInner = doc.querySelector('.ws-header-inner');
    return Boolean(hdrInner && getComputedStyle(hdrInner).display === 'flex');
  })()`);
  assert.equal(iframeStyled, true, "Fullscreen isolated iframe preview must apply synced website stylesheets");
  await page.screenshot("fullscreen-preview.png");
  await page.click('[data-testid="fullscreen-preview-overlay"] button');
  await sleep(200);

  // Edit header sticky setting -> Save Draft -> Wait for autosave "Draft saved" -> Reload -> Verify persistence
  const originalSticky = await page.evaluate<boolean>(`(() => {
    const hdr = document.querySelector('[data-testid="canvas-viewport-frame"] .ws-header');
    return hdr?.getAttribute('data-sticky') === 'true';
  })()`);
  const themeBtn = await page.evaluate<boolean>(`(() => {
    const rail = Array.from(document.querySelectorAll('.wb-nav-rail button'));
    const t = rail.find((b) => (b.textContent || '').includes('Theme'));
    if (!t) return false;
    t.click();
    return true;
  })()`);
  assert.equal(themeBtn, true, "Theme rail button must open Theme settings");
  await sleep(250);

  const stickyBeforeClick = await page.evaluate<{ found: boolean; checked: boolean }>(`(() => {
    const chk = Array.from(document.querySelectorAll('label')).find((l) => l.textContent?.includes('Sticky Header'))?.querySelector('input');
    if (!chk) return { found: false, checked: false };
    const before = chk.checked;
    chk.click();
    return { found: true, checked: before };
  })()`);
  assert.equal(stickyBeforeClick.found, true, "Sticky Header checkbox must exist in Theme panel");
  await sleep(300);
  const afterToggleSticky = await page.evaluate<boolean>(`(() => {
    const hdr = document.querySelector('[data-testid="canvas-viewport-frame"] .ws-header');
    return hdr?.getAttribute('data-sticky') === 'true';
  })()`);
  assert.equal(afterToggleSticky, !originalSticky, `Clicking Sticky Header must update canvas preview (${JSON.stringify({ originalSticky, stickyBeforeClick })})`);

  await page.click('[data-testid="save-draft-button"]');
  const saveStarted = Date.now();
  let lastSaveInfo = "";
  while (Date.now() - saveStarted < 60_000) {
    const info = await page.evaluate<{ done: boolean; disabled: boolean; statusText: string; title: string; elapsedMs: number }>(`(() => {
      const btn = document.querySelector('[data-testid="save-draft-button"]');
      const el = document.querySelector('[data-testid="autosave-status"]');
      const st = el?.textContent || '';
      const title = el?.getAttribute('title') || '';
      const disabled = Boolean(btn && btn.disabled);
      return { done: disabled && st.includes('Draft saved'), disabled, statusText: st, title, elapsedMs: ${Date.now() - saveStarted} };
    })()`);
    lastSaveInfo = JSON.stringify(info);
    if (info.done || info.statusText.includes("failed") || info.statusText.includes("conflict")) break;
    await sleep(250);
  }
  assert.ok(lastSaveInfo.includes('"done":true'), `Draft save did not finish cleanly: ${lastSaveInfo}`);

  // Reload to confirm persisted DB state
  await page.goto(`/admin/websites/${sunriseWebsiteId}/builder`);
  await page.waitForSelector('[data-testid="canvas-viewport-frame"]');
  await sleep(450);
  const afterReloadSticky = await page.evaluate<boolean>(`(() => {
    const hdr = document.querySelector('[data-testid="canvas-viewport-frame"] .ws-header');
    return hdr?.getAttribute('data-sticky') === 'true';
  })()`);
  assert.equal(afterReloadSticky, !originalSticky, "Saved sticky header edit must persist across full browser reload");

  // Restore original sticky state so local demo DB stays clean
  await page.evaluate<void>(`(() => {
    const rail = Array.from(document.querySelectorAll('.wb-nav-rail button'));
    const t = rail.find((b) => (b.textContent || '').includes('Theme'));
    t?.click();
  })()`);
  await sleep(200);
  await page.evaluate<void>(`(() => {
    const chk = Array.from(document.querySelectorAll('label')).find((l) => l.textContent?.includes('Sticky Header'))?.querySelector('input');
    if (chk) chk.click();
  })()`);
  await sleep(300);
  await page.click('[data-testid="save-draft-button"]');
  const restoreStarted = Date.now();
  while (Date.now() - restoreStarted < 25_000) {
    const done = await page.evaluate<boolean>(`(() => {
      const btn = document.querySelector('[data-testid="save-draft-button"]');
      const st = document.querySelector('[data-testid="autosave-status"]')?.textContent || '';
      return Boolean(btn && btn.disabled && st.includes('Draft saved'));
    })()`);
    if (done) break;
    await sleep(200);
  }

  page.assertZeroUnexpectedErrors("visual-builder-workflow.spec.ts");
}
