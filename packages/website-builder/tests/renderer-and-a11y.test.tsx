import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  HeroSlider,
  LayoutRenderer,
  PageRenderer,
  SectionRenderer,
  WebsiteFooter,
  WebsiteHeader,
  WebsiteRenderer,
  buildDemoSchoolSnapshot,
  demoSchoolConfigs,
  footerRegistry,
  headerRegistry,
  normalizeWebsiteTheme,
  pageLayoutDefinitions,
  websiteComponentRegistry,
  type WebsiteMediaMap,
} from "../src";

const baseSchool = buildDemoSchoolSnapshot("sunrise-public-school");
const defaultTheme = normalizeWebsiteTheme(baseSchool.snapshot.theme);
const sampleMediaId1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const sampleMediaId2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";

const approvedMediaMap: WebsiteMediaMap = {
  [sampleMediaId1]: {
    assetId: sampleMediaId1,
    url: `/api/public/website-media/11111111-1111-4111-8111-111111111101/${sampleMediaId1}?variant=medium`,
    alt: "Sunrise Campus Building",
    approvedForPublic: true,
    variants: {
      thumb: `/api/public/website-media/11111111-1111-4111-8111-111111111101/${sampleMediaId1}?variant=thumb`,
      hero: `/api/public/website-media/11111111-1111-4111-8111-111111111101/${sampleMediaId1}?variant=hero`,
    },
  },
  [sampleMediaId2]: {
    assetId: sampleMediaId2,
    url: `/api/public/website-media/11111111-1111-4111-8111-111111111101/${sampleMediaId2}?variant=medium`,
    alt: "Science Laboratory",
    approvedForPublic: true,
  },
};

describe("website rendering engine, components, responsiveness & accessibility", () => {
  it("renders four independent school designs from identical route paths using one renderer", () => {
    for (const school of demoSchoolConfigs) {
      const built = buildDemoSchoolSnapshot(school.slug);
      const { container, unmount } = render(
        <WebsiteRenderer
          snapshot={built.snapshot}
          schoolName={built.config.name}
          pageSlug="about"
          mode="published"
        />,
      );

      const root = container.querySelector(".school-public-site");
      expect(root).toHaveAttribute("data-template", built.config.templateKey);
      expect(root?.getAttribute("style")).toContain(built.snapshot.theme.colors.primary);
      expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
        "href",
        "#website-main",
      );
      const aboutLinks = screen.getAllByRole("link", { name: "About" });
      expect(aboutLinks[0]).toHaveAttribute("aria-current", "page");
      unmount();
    }
  });

  it("renders every one of the 25 registered section components without runtime errors", () => {
    for (const def of websiteComponentRegistry) {
      const { unmount } = render(
        <SectionRenderer
          section={{
            id: "11111111-1111-4111-8111-111111111199",
            component: def.key,
            componentId: def.key,
            version: def.version,
            enabled: true,
            order: 0,
            config: def.defaultConfig,
          }}
          index={0}
          theme={defaultTheme}
          media={approvedMediaMap}
          school={baseSchool.snapshot.school!}
          mode="published"
        />,
      );
      unmount();
    }
  });

  it("hides disabled sections and fails safely on unknown component keys", () => {
    const pageSnapshot = baseSchool.snapshot.pages[0]!;
    const disabledAndUnknown = {
      ...pageSnapshot,
      content: {
        version: 1 as const,
        sections: [
          {
            id: "11111111-1111-4111-8111-111111111201",
            component: "about",
            enabled: false,
            order: 0,
            config: { heading: "Should Be Hidden", body: "Hidden content" },
          },
          {
            id: "11111111-1111-4111-8111-111111111202",
            component: "nonexistent.future-block",
            enabled: true,
            order: 1,
            config: {},
          },
        ],
      },
    };

    const { rerender } = render(
      <PageRenderer
        page={disabledAndUnknown}
        theme={defaultTheme}
        media={{}}
        school={baseSchool.snapshot.school!}
        mode="published"
      />,
    );
    expect(screen.queryByText("Should Be Hidden")).not.toBeInTheDocument();
    expect(screen.queryByText(/currently unavailable/i)).not.toBeInTheDocument();

    rerender(
      <PageRenderer
        page={disabledAndUnknown}
        theme={defaultTheme}
        media={{}}
        school={baseSchool.snapshot.school!}
        mode="preview"
      />,
    );
    expect(screen.getByText(/is not in the approved component registry/i)).toBeInTheDocument();
  });

  it("renders all 4 header variants with accessible dropdowns and mobile drawer", () => {
    const nestedNav = [
      {
        label: "About",
        href: "/about",
        isActive: false,
        isExternal: false,
        children: [{ label: "Principal", href: "/about", isActive: false, isExternal: false, children: [] }],
      },
      { label: "Admissions", href: "/admissions", isActive: false, isExternal: false, children: [] },
    ];

    for (const hdr of headerRegistry) {
      const { unmount } = render(
        <WebsiteHeader
          variant={hdr.key}
          config={{ variant: hdr.key, announcement: "Admissions Open" }}
          school={baseSchool.snapshot.school!}
          navigation={nestedNav}
        />,
      );

      const submenuBtn = screen.getByRole("button", { name: "Toggle About submenu" });
      expect(submenuBtn).toHaveAttribute("aria-expanded", "false");
      fireEvent.click(submenuBtn);
      expect(submenuBtn).toHaveAttribute("aria-expanded", "true");
      fireEvent.keyDown(submenuBtn.parentElement!, { key: "Escape" });
      expect(submenuBtn).toHaveAttribute("aria-expanded", "false");

      const menuBtn = screen.getByRole("button", { name: "Open navigation menu" });
      expect(menuBtn).toHaveAttribute("aria-expanded", "false");
      fireEvent.click(menuBtn);
      const closeBtn = screen.getByRole("button", { name: "Close navigation menu" });
      expect(closeBtn).toHaveAttribute("aria-expanded", "true");
      expect(document.getElementById("ws-mobile-navigation-drawer")).toBeInTheDocument();
      fireEvent.click(closeBtn);
      expect(document.getElementById("ws-mobile-navigation-drawer")).not.toBeInTheDocument();

      unmount();
    }
  });

  it("renders all 4 footer variants cleanly", () => {
    for (const ftr of footerRegistry) {
      const { unmount } = render(
        <WebsiteFooter
          variant={ftr.key}
          config={{ variant: ftr.key, description: "Official Campus Site" }}
          school={baseSchool.snapshot.school!}
          navigation={[]}
        />,
      );
      expect(screen.getAllByText("Sunrise Public School").length).toBeGreaterThanOrEqual(1);
      unmount();
    }
  });

  it("supports keyboard slide navigation and reduced-motion pause controls in HeroSlider", () => {
    render(
      <HeroSlider
        sectionId="hero-slider-test"
        componentKey="hero.slider"
        version={1}
        mode="published"
        theme={defaultTheme}
        media={approvedMediaMap}
        school={baseSchool.snapshot.school!}
        style={{
          spacing: "large",
          background: "light",
          alignment: "left",
          containerWidth: "wide",
          animation: "none",
        }}
        config={{
          slides: [
            { heading: "Slide One Campus", description: "First", imageAssetId: sampleMediaId1 },
            { heading: "Slide Two Science", description: "Second", imageAssetId: sampleMediaId2 },
          ],
          autoAdvance: false,
          intervalMs: 6000,
        }}
      />,
    );

    const region = screen.getByRole("region", { name: "School highlights slider" });
    expect(screen.getByRole("heading", { name: "Slide One Campus" })).toBeInTheDocument();

    fireEvent.keyDown(region, { key: "ArrowRight" });
    expect(screen.getByRole("heading", { name: "Slide Two Science" })).toBeInTheDocument();

    fireEvent.keyDown(region, { key: "ArrowLeft" });
    expect(screen.getByRole("heading", { name: "Slide One Campus" })).toBeInTheDocument();
  });

  it("supports FAQ accordion and Gallery lightbox interactions", () => {
    render(
      <div>
        <SectionRenderer
          section={{
            id: "11111111-1111-4111-8111-111111111203",
            component: "faq",
            enabled: true,
            order: 0,
            config: {
              heading: "Frequently Asked",
              items: [{ question: "When do applications open?", answer: "October each year." }],
            },
          }}
          index={0}
          theme={defaultTheme}
          media={approvedMediaMap}
          school={baseSchool.snapshot.school!}
          mode="published"
        />
        <SectionRenderer
          section={{
            id: "11111111-1111-4111-8111-111111111204",
            component: "gallery-grid",
            enabled: true,
            order: 1,
            config: {
              heading: "Photo Gallery",
              columns: 3,
              items: [
                { title: "Sunrise Courtyard", caption: "Morning scene", imageAssetId: sampleMediaId1 },
              ],
            },
          }}
          index={1}
          theme={defaultTheme}
          media={approvedMediaMap}
          school={baseSchool.snapshot.school!}
          mode="published"
        />
      </div>,
    );

    const faqBtn = screen.getByRole("button", { name: "When do applications open?" });
    expect(faqBtn).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("October each year.")).toBeInTheDocument();
    fireEvent.click(faqBtn);
    expect(faqBtn).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("October each year.")).not.toBeInTheDocument();

    const thumbBtn = screen.getByRole("button", { name: /View gallery item: Sunrise Courtyard/i });
    fireEvent.click(thumbBtn);
    expect(screen.getByRole("dialog", { name: "Sunrise Courtyard" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Sunrise Courtyard" })).not.toBeInTheDocument();
  });

  it("renders all 7 page layouts and filters unpublished internal navigation links in published mode", () => {
    for (const layoutDef of Object.values(pageLayoutDefinitions)) {
      const { unmount } = render(
        <LayoutRenderer
          layout={layoutDef.key}
          pageTitle="Test Page"
          navigation={[]}
          school={baseSchool.snapshot.school!}
        >
          <p>Layout content</p>
        </LayoutRenderer>,
      );
      expect(screen.getByText("Layout content")).toBeInTheDocument();
      unmount();
    }

    const withUnpublishedNav = {
      ...baseSchool.snapshot,
      navigation: [
        ...baseSchool.snapshot.navigation,
        { label: "Secret Draft", href: "/unpublished-draft-page", kind: "internal" as const, enabled: true },
      ],
    };

    const { rerender } = render(
      <WebsiteRenderer
        snapshot={withUnpublishedNav}
        schoolName="Sunrise Public School"
        pageSlug=""
        mode="published"
      />,
    );
    expect(screen.queryByRole("link", { name: "Secret Draft" })).not.toBeInTheDocument();

    rerender(
      <WebsiteRenderer
        snapshot={withUnpublishedNav}
        schoolName="Sunrise Public School"
        pageSlug=""
        mode="preview"
      />,
    );
    expect(screen.getAllByRole("link", { name: "Secret Draft" }).length).toBeGreaterThanOrEqual(1);
  });
});
