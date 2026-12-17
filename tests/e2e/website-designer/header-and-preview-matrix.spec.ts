import assert from "node:assert/strict";
import { ensureLoggedInAsDesigner, sleep, type DesignerCdpPage } from "./cdp-harness";

interface HeaderLayoutAudit {
  siteOverflowX: boolean;
  siteScrollWidth: number;
  siteClientWidth: number;
  navVisible: boolean;
  toggleVisible: boolean;
  brandVisible: boolean;
  brandTextWidth: number;
  brandOverlapsActions: boolean;
  ctaVisible: boolean;
  clippedButtons: number;
}

async function auditRenderedHeader(page: DesignerCdpPage, targetWidthPx: number): Promise<HeaderLayoutAudit> {
  return page.evaluate<HeaderLayoutAudit>(`(() => {
    const frame = document.querySelector('[data-testid="component-preview-frame"], .school-public-site');
    const site = frame?.classList.contains('school-public-site')
      ? frame
      : frame?.querySelector('.school-public-site');
    if (!site) throw new Error('Missing .school-public-site element');

    const siteRect = site.getBoundingClientRect();
    const header = site.querySelector('.ws-header');
    if (!header) throw new Error('Missing .ws-header element');

    const nav = header.querySelector('.ws-header-nav-desktop');
    const toggle = header.querySelector('.ws-mobile-toggle');
    const brand = header.querySelector('.ws-brand');
    const brandText = header.querySelector('.ws-brand-text') || brand;
    const actions = header.querySelector('.ws-header-actions');

    const navVisible = nav ? getComputedStyle(nav).display !== 'none' && nav.getBoundingClientRect().width > 10 : false;
    const toggleVisible = toggle ? getComputedStyle(toggle).display !== 'none' && toggle.getBoundingClientRect().width > 20 : false;
    const brandRect = brand?.getBoundingClientRect();
    const brandTextRect = brandText?.getBoundingClientRect();
    const actionsRect = actions?.getBoundingClientRect();

    const brandOverlapsActions = Boolean(
      brandRect && actionsRect && brandRect.width > 0 && actionsRect.width > 0 && brandRect.right > actionsRect.left + 2
    );

    const buttons = Array.from(header.querySelectorAll('.ws-btn')).filter((b) => {
      const r = b.getBoundingClientRect();
      return b.getClientRects().length > 0 && r.width > 0 && r.height > 0 && getComputedStyle(b).display !== 'none';
    });
    const ctaVisible = buttons.length > 0;
    const clippedButtons = buttons.filter((b) => {
      const r = b.getBoundingClientRect();
      return r.right > siteRect.right + 2 || r.left < siteRect.left - 2;
    }).length;

    return {
      siteOverflowX: site.scrollWidth > site.clientWidth + 2,
      siteScrollWidth: site.scrollWidth,
      siteClientWidth: site.clientWidth,
      navVisible,
      toggleVisible,
      brandVisible: Boolean(brandRect && brandRect.width > 20 && brandRect.height > 10),
      brandTextWidth: Math.round(brandTextRect?.width ?? 0),
      brandOverlapsActions,
      ctaVisible,
      clippedButtons,
    };
  })()`);
}

export async function runHeaderAndPreviewMatrixSpec(page: DesignerCdpPage): Promise<void> {
  await ensureLoggedInAsDesigner(page);
  await page.setViewport(1440, 900);

  // 1. Inspect Header 01 (header.classic) across Desktop, Tablet, Mobile, Small Mobile (320px), and Stress Tests
  await page.goto("/admin/websites/components/header.classic");
  await page.waitForText("Header 01 — Classic Logo & Navigation");
  await sleep(300);

  // Desktop (1440px)
  await page.click('[data-testid="component-viewport-desktop"]');
  await sleep(250);
  const desktopH1 = await auditRenderedHeader(page, 1440);
  assert.equal(desktopH1.siteOverflowX, false, `Header 01 desktop overflow: ${JSON.stringify(desktopH1)}`);
  assert.equal(desktopH1.navVisible, true, "Header 01 desktop nav must be visible");
  assert.equal(desktopH1.toggleVisible, false, "Header 01 mobile toggle must be hidden on desktop");
  assert.equal(desktopH1.brandOverlapsActions, false, "Header 01 brand overlaps actions on desktop");
  await page.screenshot("header-01-desktop.png");

  // Tablet (768px)
  await page.click('[data-testid="component-viewport-tablet"]');
  await sleep(250);
  const tabletH1 = await auditRenderedHeader(page, 768);
  assert.equal(tabletH1.siteOverflowX, false, `Header 01 tablet overflow: ${JSON.stringify(tabletH1)}`);
  assert.equal(tabletH1.navVisible, false, "Header 01 desktop nav must collapse before tablet 768px");
  assert.equal(tabletH1.toggleVisible, true, "Header 01 tablet hamburger toggle must be visible");
  assert.equal(tabletH1.brandVisible, true, "Header 01 school identity must remain visible at 768px");
  assert.equal(tabletH1.brandOverlapsActions, false, "Header 01 brand must NOT overlap tablet CTA or toggle");
  assert.equal(tabletH1.clippedButtons, 0, "Header 01 CTA buttons must NOT clip at 768px");
  await page.screenshot("header-01-tablet.png");

  // Mobile (390px)
  await page.click('[data-testid="component-viewport-mobile"]');
  await sleep(250);
  const mobileH1 = await auditRenderedHeader(page, 390);
  assert.equal(mobileH1.siteOverflowX, false, `Header 01 mobile overflow: ${JSON.stringify(mobileH1)}`);
  assert.equal(mobileH1.navVisible, false, "Header 01 desktop nav must stay hidden on mobile 390px");
  assert.equal(mobileH1.toggleVisible, true, "Header 01 hamburger menu must appear on mobile 390px");
  assert.equal(mobileH1.brandVisible, true, "Header 01 logo & name must remain visible on mobile");
  assert.equal(mobileH1.brandOverlapsActions, false, "Header 01 brand must NOT overlap hamburger on mobile");
  await page.screenshot("header-01-mobile.png");

  // Interactive mobile drawer test on 390px preview!
  await page.click('.school-public-site .ws-mobile-toggle');
  await sleep(200);
  const drawerOpenMetrics = await page.evaluate<{ visible: boolean; height: number; width: number }>(`(() => {
    const d = document.getElementById('ws-mobile-navigation-drawer');
    if (!d) return { visible: false, height: 0, width: 0 };
    const r = d.getBoundingClientRect();
    return { visible: getComputedStyle(d).display !== 'none' && r.height > 40, height: r.height, width: r.width };
  })()`);
  assert.equal(drawerOpenMetrics.visible, true, `Mobile drawer must remain visible in 390px preview: ${JSON.stringify(drawerOpenMetrics)}`);
  await page.screenshot("header-01-mobile-drawer-open.png");

  // Close drawer with second click & switch to 320px Small Mobile + Long Text Stress Test
  await page.click('.school-public-site .ws-mobile-toggle');
  await page.click('[data-testid="component-viewport-xs-mobile"]');
  await page.selectValue('select[aria-label="Content stress scenario"]', "long-text");
  await sleep(250);
  const xsLongH1 = await auditRenderedHeader(page, 320);
  assert.equal(xsLongH1.siteOverflowX, false, `Header 01 320px long-name overflow: ${JSON.stringify(xsLongH1)}`);
  assert.equal(xsLongH1.toggleVisible, true, "Header 01 toggle visible at 320px");
  assert.ok(xsLongH1.brandTextWidth > 30, "Long school name should remain legible at 320px");

  // Also check Isolated Iframe toggle on Header 01
  await page.click('[data-testid="component-preview-mode-toggle"]');
  await sleep(400);
  const hasIframe = await page.evaluate<boolean>("Boolean(document.querySelector('[data-testid=\"component-preview-frame\"] iframe'))");
  assert.equal(hasIframe, true, "Isolated iframe preview should mount cleanly");

  // 2. Audit ALL 10 Header variants at 320px, 390px, 768px, 1440px
  const headerKeys = [
    "header.classic",
    "header.modern",
    "header.academic",
    "header.minimal",
    "header.transparent",
    "header.admission-focused",
    "header.top-contact",
    "header.split-nav",
    "header.kindergarten",
    "header.mega-menu",
  ];
  for (const key of headerKeys) {
    await page.goto(`/admin/websites/components/${key}`);
    await page.waitForSelector('[data-testid="component-viewport-tablet"]');
    for (const vp of ["desktop", "tablet", "mobile", "xs-mobile"] as const) {
      await page.click(`[data-testid="component-viewport-${vp}"]`);
      await sleep(160);
      const res = await auditRenderedHeader(page, vp === "desktop" ? 1440 : vp === "tablet" ? 768 : vp === "mobile" ? 390 : 320);
      assert.equal(res.siteOverflowX, false, `${key} overflowed at ${vp}: ${JSON.stringify(res)}`);
      assert.equal(res.brandOverlapsActions, false, `${key} brand overlapped actions at ${vp}`);
      assert.equal(res.clippedButtons, 0, `${key} clipped CTA button at ${vp}`);
      if (vp === "desktop") {
        assert.equal(res.navVisible, true, `${key} desktop nav hidden at 1440px`);
      } else {
        assert.equal(res.navVisible, false, `${key} desktop nav still visible at ${vp}`);
        assert.equal(res.toggleVisible, true, `${key} mobile toggle missing at ${vp}`);
      }
    }
    if (key === "header.transparent") {
      await page.click('[data-testid="component-viewport-tablet"]');
      await sleep(150);
      await page.screenshot("header-transparent-tablet.png");
    } else if (key === "header.split-nav") {
      await page.click('[data-testid="component-viewport-mobile"]');
      await sleep(150);
      await page.screenshot("header-split-nav-mobile.png");
    }
  }

  // 3. Audit representative Hero & Footer components across viewports
  await page.goto("/admin/websites/components/hero.split-image");
  await page.waitForSelector('[data-testid="component-viewport-mobile"]');
  await page.click('[data-testid="component-viewport-mobile"]');
  await sleep(250);
  await page.screenshot("hero-split-mobile.png");

  await page.goto("/admin/websites/components/footer.classic");
  await page.waitForSelector('[data-testid="component-viewport-mobile"]');
  await page.click('[data-testid="component-viewport-mobile"]');
  await sleep(250);
  await page.screenshot("footer-classic-mobile.png");

  await page.goto("/admin/websites/components");
  await page.waitForText("Component Library");
  await page.screenshot("section-library.png");

  page.assertZeroUnexpectedErrors("header-and-preview-matrix.spec.ts");
}
