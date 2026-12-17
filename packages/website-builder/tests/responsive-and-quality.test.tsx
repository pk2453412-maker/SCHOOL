import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  PREVIEW_ZOOM_PRESETS,
  ResponsivePreviewViewport,
  WebsiteHeader,
  auditWebsiteDocumentQuality,
  buildDemoSchoolSnapshot,
  computeFitZoomScale,
  headerRegistry,
  previewViewportPresets,
  resolvePreviewDimensions,
  resolvePublicNavigation,
} from "../src";
import {
  EditorCanvas,
  EditorToolbar,
  WebsiteEditorStoreContext,
  createWebsiteEditorStore,
  type WebsiteEditorDocument,
} from "../src/editor";

function makeEditorDoc(): WebsiteEditorDocument {
  const { config, snapshot } = buildDemoSchoolSnapshot("sunrise-public-school");
  return {
    websiteId: snapshot.website.id,
    schoolId: config.schoolId,
    schoolName: config.name,
    websiteName: snapshot.website.name,
    defaultLocale: "en",
    draftVersion: 1,
    templateKey: config.templateKey,
    templateVersion: snapshot.website.templateVersion,
    theme: snapshot.theme,
    header: snapshot.header,
    footer: snapshot.footer,
    navigation: snapshot.navigation,
    pages: snapshot.pages.map((p) => ({
      ...p,
      draftVersion: 1,
      status: "DRAFT",
    })),
    media: {},
    schoolInfo: snapshot.school ?? { schoolName: config.name, portalLoginHref: "/login" },
  };
}

describe("Responsive preview engine, CSS container queries, all 10 headers, and quality audit", () => {
  afterEach(() => cleanup());

  it("renders ResponsivePreviewViewport with accurate dimensions and scale attributes", () => {
    render(
      <ResponsivePreviewViewport
        viewportWidthPx={390}
        viewportHeightPx={844}
        zoom={0.75}
        mode="container"
        frameTestId="test-preview-frame"
      >
        <div>Mobile preview child</div>
      </ResponsivePreviewViewport>,
    );

    const frame = screen.getByTestId("test-preview-frame");
    expect(frame.getAttribute("data-viewport-width")).toBe("390");
    expect(frame.getAttribute("data-viewport-height")).toBe("844");
    expect(screen.getByTestId("responsive-preview-viewport").getAttribute("data-preview-scale")).toBe("0.75");
  });

  it("covers all 9 required preview widths, orientation swap, custom bounds, and zoom presets", () => {
    const widths = previewViewportPresets.map((p) => p.widthPx).sort((a, b) => a - b);
    expect(widths).toEqual([320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]);

    expect(PREVIEW_ZOOM_PRESETS.map((z) => z.value)).toEqual(["fit", 0.25, 0.5, 0.75, 1, 1.25]);

    const portraitMobile = resolvePreviewDimensions({ presetKey: "mobile", orientation: "portrait" });
    expect(portraitMobile).toEqual({ widthPx: 390, heightPx: 844, breakpoint: "mobile" });

    const landscapeMobile = resolvePreviewDimensions({ presetKey: "mobile", orientation: "landscape" });
    expect(landscapeMobile).toEqual({ widthPx: 844, heightPx: 390, breakpoint: "tablet" });

    const customSmall = resolvePreviewDimensions({
      presetKey: "desktop",
      customWidthPx: 320,
      customHeightPx: 640,
    });
    expect(customSmall).toEqual({ widthPx: 320, heightPx: 640, breakpoint: "mobile" });

    const fitScale = computeFitZoomScale({ availableStageWidthPx: 720, viewportWidthPx: 1440 });
    expect(fitScale).toBe(0.5);
  });

  it("supports DeviceSwitcher 9-preset selector, orientation, custom dimensions, zoom 25%, focus mode, and QualityCheckModal", () => {
    const doc = makeEditorDoc();
    const store = createWebsiteEditorStore({ initialDocument: doc });

    render(
      <WebsiteEditorStoreContext.Provider value={store}>
        <EditorToolbar backHref="/admin/websites" onSaveDraft={() => {}} />
        <EditorCanvas />
      </WebsiteEditorStoreContext.Provider>,
    );

    fireEvent.change(screen.getByTestId("device-preset-select"), { target: { value: "xs-mobile" } });
    expect(screen.getByTestId("canvas-viewport-frame").getAttribute("data-viewport-width")).toBe("320");

    fireEvent.click(screen.getByTestId("device-orientation-toggle"));
    expect(screen.getByTestId("canvas-viewport-frame").getAttribute("data-viewport-width")).toBe("640");

    fireEvent.change(screen.getByTestId("zoom-selector"), { target: { value: "0.25" } });
    expect(store.getState().zoom).toBe(0.25);

    fireEvent.click(screen.getByTestId("toggle-focus-mode-btn"));
    expect(store.getState().leftCollapsed).toBe(true);
    expect(store.getState().rightCollapsed).toBe(true);

    fireEvent.click(screen.getByTestId("open-quality-audit-btn"));
    expect(screen.getByTestId("quality-check-modal")).toBeInTheDocument();
  });

  it("renders interactive expandable nested mobile drawer menus across all 10 header variants", () => {
    const { snapshot } = buildDemoSchoolSnapshot("sunrise-public-school");
    const longSchool = {
      ...snapshot.school!,
      schoolName: "Sunrise International Residential Senior Secondary Academy",
    };
    const nav = resolvePublicNavigation(
      [
        { label: "Home", href: "/", openInNewTab: false, order: 0 },
        {
          label: "Academics",
          href: "/academics",
          openInNewTab: false,
          order: 1,
          children: [
            { label: "Curriculum", href: "/curriculum", openInNewTab: false, order: 0 },
            { label: "Faculty", href: "/faculty", openInNewTab: false, order: 1 },
          ],
        },
        { label: "Contact", href: "/contact", openInNewTab: false, order: 2 },
      ],
      { currentPageSlug: "" },
    );

    expect(headerRegistry.length).toBe(10);
    for (const hdr of headerRegistry) {
      const { unmount } = render(
        <div className="school-public-site">
          <WebsiteHeader
            variant={hdr.key}
            config={{
              variant: hdr.key,
              announcement: "Admissions Open 2027-28 for Nursery to Class XII",
              topBarPhone: "+91-00000-00000",
              topBarEmail: "admissions@sunrise.example.edu",
            }}
            school={longSchool}
            navigation={nav}
          />
        </div>,
      );

      expect(screen.getAllByText(longSchool.schoolName).length).toBeGreaterThanOrEqual(1);
      const toggle = screen.getByRole("button", { name: "Open navigation menu" });
      fireEvent.click(toggle);

      const drawer = document.getElementById("ws-mobile-navigation-drawer");
      expect(drawer).toBeInTheDocument();

      const expandBtn = screen.getByRole("button", { name: "Expand Academics submenu" });
      expect(expandBtn).toHaveAttribute("aria-expanded", "false");
      fireEvent.click(expandBtn);
      expect(screen.getByRole("button", { name: "Collapse Academics submenu" })).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      expect(screen.getAllByRole("link", { name: "Curriculum" }).length).toBeGreaterThanOrEqual(1);

      fireEvent.keyDown(window, { key: "Escape" });
      expect(document.getElementById("ws-mobile-navigation-drawer")).not.toBeInTheDocument();
      unmount();
    }
  });

  it("audits draft snapshot quality factually for links, alt text, SEO, and WCAG contrast", () => {
    const { snapshot } = buildDemoSchoolSnapshot("sunrise-public-school");
    const dirtySnapshot = {
      ...snapshot,
      navigation: [
        ...snapshot.navigation,
        { label: "Nonexistent", href: "/nonexistent-route", openInNewTab: false, order: 99 },
      ],
    };

    const report = auditWebsiteDocumentQuality({ snapshot: dirtySnapshot });
    expect(report.totalChecksExecuted).toBeGreaterThan(0);
    expect(report.findings.some((f) => f.category === "links")).toBe(true);
    expect(report.contrastIssues.length).toBe(6);
  });
});
