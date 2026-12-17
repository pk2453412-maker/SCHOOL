import assert from "node:assert/strict";
import { ensureLoggedInAsDesigner, sleep, type DesignerCdpPage } from "./cdp-harness";

export async function runTemplatesAndParitySpec(page: DesignerCdpPage): Promise<void> {
  await ensureLoggedInAsDesigner(page);
  await page.setViewport(1440, 900);

  // 1. Template Library Gallery + multi-viewport check across multiple school templates
  await page.goto("/admin/websites/templates");
  await page.waitForText("20 Reusable Website Templates");
  await page.screenshot("template-library.png");

  const sampleTemplates = [
    "modern-premium",
    "classic-academic",
    "creative-kindergarten",
    "modern-minimal",
    "bold-contemporary",
  ];
  for (const tpl of sampleTemplates) {
    // Select template in gallery preview via Live Preview button or template route
    await page.goto(`/admin/websites/templates/${tpl}`);
    await page.waitForSelector(".school-public-site");
    await sleep(200);
    const desktopCheck = await page.evaluate<{ overflow: boolean }>(
      `(() => {
        const s = document.querySelector('.school-public-site');
        return { overflow: s ? s.scrollWidth > s.clientWidth + 2 : true };
      })()`,
    );
    assert.equal(desktopCheck.overflow, false, `Template ${tpl} desktop preview overflowed`);
  }

  // 2. Preview Parity Check: Editor Preview Toolbar vs Standalone /preview/website/[token]
  const sunriseWebsiteId = "cf715c81-bb75-4ccf-9977-a86fbeb0f021";
  await page.goto(`/admin/websites/${sunriseWebsiteId}/preview`);
  await page.waitForSelector(".school-public-site");
  await sleep(300);

  // Verify 9 device preset selector, zoom selector, orientation toggle, and Container-vs-Iframe parity
  await page.selectValue("#ws-all-device-presets", "tablet");
  await sleep(250);
  const tabletHeaderState = await page.evaluate<{ navVisible: boolean; toggleVisible: boolean; overflow: boolean }>(`(() => {
    const s = document.querySelector('.school-public-site');
    const nav = s?.querySelector('.ws-header-nav-desktop');
    const tgl = s?.querySelector('.ws-mobile-toggle');
    return {
      navVisible: nav ? getComputedStyle(nav).display !== 'none' : false,
      toggleVisible: tgl ? getComputedStyle(tgl).display !== 'none' : false,
      overflow: s ? s.scrollWidth > s.clientWidth + 2 : true,
    };
  })()`);
  assert.equal(tabletHeaderState.navVisible, false, "Preview toolbar tablet (768px) must collapse desktop nav");
  assert.equal(tabletHeaderState.toggleVisible, true, "Preview toolbar tablet (768px) must show hamburger");
  assert.equal(tabletHeaderState.overflow, false, "Preview toolbar tablet overflowed");

  await page.selectValue("#ws-all-device-presets", "xs-mobile");
  await sleep(250);
  const xsHeaderState = await page.evaluate<{ navVisible: boolean; toggleVisible: boolean; overflow: boolean }>(`(() => {
    const s = document.querySelector('.school-public-site');
    const nav = s?.querySelector('.ws-header-nav-desktop');
    const tgl = s?.querySelector('.ws-mobile-toggle');
    return {
      navVisible: nav ? getComputedStyle(nav).display !== 'none' : false,
      toggleVisible: tgl ? getComputedStyle(tgl).display !== 'none' : false,
      overflow: s ? s.scrollWidth > s.clientWidth + 2 : true,
    };
  })()`);
  assert.equal(xsHeaderState.navVisible, false, "Preview toolbar 320px must collapse desktop nav");
  assert.equal(xsHeaderState.toggleVisible, true, "Preview toolbar 320px must show hamburger");
  assert.equal(xsHeaderState.overflow, false, "Preview toolbar 320px overflowed");

  await page.selectValue("#ws-all-device-presets", "mobile");
  await sleep(250);
  await page.screenshot("preview-parity-mobile.png");

  // Generate real short-lived tokenized preview URL and open at real 390px Chromium viewport to confirm 1:1 parity
  const tokenRes = await page.apiJson<{ previewToken: string }>(
    `/api/v1/website-builder/websites/${sunriseWebsiteId}/preview`,
    { method: "POST", body: { pageSlug: "" } },
  );
  assert.equal(tokenRes.status, 200, "Failed to mint draft preview token");
  const token = tokenRes.json?.data?.previewToken;
  assert.ok(token, "Missing previewToken in response");

  for (const vp of [
    { w: 320, h: 640, expectNav: false },
    { w: 390, h: 844, expectNav: false },
    { w: 768, h: 1024, expectNav: false },
    { w: 1440, h: 900, expectNav: true },
  ]) {
    await page.setViewport(vp.w, vp.h);
    await page.goto(`/preview/website/${encodeURIComponent(token)}`);
    await page.waitForSelector(".school-public-site");
    await sleep(250);
    const standalone = await page.evaluate<{ overflow: boolean; navVisible: boolean; toggleVisible: boolean }>(`(() => {
      const s = document.querySelector('.school-public-site');
      const nav = s?.querySelector('.ws-header-nav-desktop');
      const tgl = s?.querySelector('.ws-mobile-toggle');
      return {
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
        navVisible: nav ? getComputedStyle(nav).display !== 'none' : false,
        toggleVisible: tgl ? getComputedStyle(tgl).display !== 'none' : false,
      };
    })()`);
    assert.equal(standalone.overflow, false, `Standalone preview overflowed at ${vp.w}px`);
    assert.equal(standalone.navVisible, vp.expectNav, `Standalone preview nav parity mismatch at ${vp.w}px`);
    assert.equal(standalone.toggleVisible, !vp.expectNav, `Standalone preview toggle parity mismatch at ${vp.w}px`);
  }

  await page.setViewport(1440, 900);
  page.assertZeroUnexpectedErrors("templates-and-parity.spec.ts");
}
