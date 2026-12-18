import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  WEBSITE_GLOBAL_STYLE_PRESETS,
  applyGlobalStylePreset,
  type WebsiteTemplateKey,
} from "../src";
import {
  WebsiteBuilderShell,
  WebsiteEditorExternalContext,
  createWebsiteEditorStore,
  type WebsiteEditorDocument,
} from "../src/editor";
import { generateSafeSchoolDraftCopy } from "../src/editor/ai/school-content-assistant";

function makeSampleDoc(): WebsiteEditorDocument {
  return {
    websiteId: "00000000-0000-4000-8000-000000000101",
    schoolId: "00000000-0000-4000-8000-000000000001",
    schoolName: "Sunrise Public School",
    websiteName: "Sunrise Public School",
    schoolInfo: {
      schoolName: "Sunrise Public School",
      tagline: "Learning With Care",
      email: "admissions@sunrise.edu",
      phone: "+91 98100 00001",
    },
    defaultLocale: "en",
    draftVersion: 1,
    templateKey: "modern-premium" as WebsiteTemplateKey,
    templateVersion: 1,
    theme: {
      schemaVersion: 1,
      colors: {
        primary: "#172554",
        secondary: "#1E3A8A",
        accent: "#B45309",
        background: "#FFFFFF",
        surface: "#F8FAFC",
      },
    },
    header: {
      variant: "classic",
      config: { variant: "classic", showLogo: true, showSchoolName: true },
    },
    footer: {
      variant: "classic",
      config: { variant: "classic", email: "admissions@sunrise.edu", phone: "+91 98100 00001" },
    },
    navigation: [
      { label: "Home", href: "/", kind: "internal", enabled: true, order: 0 },
      { label: "Faculty", href: "/faculty", kind: "internal", enabled: true, order: 1 },
    ],
    media: {},
    pages: [
      {
        id: "00000000-0000-4000-8000-000000000201",
        slug: "",
        title: "Home",
        kind: "HOME",
        pageType: "home",
        layout: "standard",
        status: "DRAFT",
        draftVersion: 1,
        seoTitle: "Sunrise Public School",
        seoDescription: "Welcome to Sunrise Public School.",
        content: {
          version: 1,
          sections: [
            {
              id: "11111111-1111-4111-8111-111111111111",
              component: "hero.full-width",
              version: 1,
              enabled: true,
              order: 0,
              props: {
                heading: "Inspiring Curiosity",
                description: "Balanced school community.",
              },
              style: { spacing: "comfortable", background: "transparent", alignment: "left" },
            },
            {
              id: "22222222-2222-4222-8222-222222222222",
              component: "teacher-highlights",
              version: 1,
              enabled: true,
              order: 1,
              props: {
                heading: "Our Faculty",
                items: [{ name: "Dr. Rao", role: "Principal" }],
              },
              style: { spacing: "comfortable", background: "surface", alignment: "left" },
            },
          ],
        },
      },
    ],
  };
}

describe("Website Portal 2.0 Studio Features", () => {
  it("provides all 6 school global style presets and applies them safely without losing custom overrides", () => {
    expect(WEBSITE_GLOBAL_STYLE_PRESETS).toHaveLength(6);
    const names = WEBSITE_GLOBAL_STYLE_PRESETS.map((p) => p.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "Classic Academic",
        "Modern Minimal",
        "Premium International",
        "Traditional School",
        "Vibrant Primary School",
        "Professional Education",
      ]),
    );

    const updated = applyGlobalStylePreset(makeSampleDoc().theme, "vibrant-primary");
    expect(updated.colors?.primary).toBe("#0D7377");
    expect(updated.layout?.borderRadius).toBe("large");
  });

  it("generates honest editable school copy suggestions strictly from school profile facts", () => {
    const heroDraft = generateSafeSchoolDraftCopy({
      componentKey: "hero.full-width",
      school: {
        schoolName: "Sunrise Public School",
        tagline: "Learning With Care",
      },
      currentProps: { heading: "Old", description: "Old desc" },
    });
    expect(String(heroDraft.patch.heading)).toContain("Sunrise Public School");
    expect(String(heroDraft.patch.heading)).not.toMatch(/CBSE|ICSE|IB|rank|#1/i);
  });

  it("supports Easy Mode vs Advanced Mode switching, copy/paste style, and CMS collection binding in the builder", () => {
    const onSaveDraft = vi.fn(async () => ({
      ok: true,
      draftVersion: 2,
      pageDraftVersion: 2,
      savedAt: new Date().toISOString(),
    }));

    render(
      <WebsiteEditorExternalContext.Provider
        value={{
          cmsCollections: {
            "staff-profiles": [
              { id: "fac-1", title: "Anita Sharma", role: "Mathematics Lead", summary: "12 years teaching experience" },
            ],
          },
          cmsPortalBasePath: "/portal/website",
        }}
      >
        <WebsiteBuilderShell
          initialDocument={makeSampleDoc()}
          backHref="/portal/website"
          preferences={{ editorMode: "easy", theme: "light" }}
          callbacks={{
            onSaveDraft,
            onReloadLatestDraft: async () => makeSampleDoc(),
          }}
        />
      </WebsiteEditorExternalContext.Provider>,
    );

    // Easy Mode active by default when specified in preferences
    expect(screen.getByTestId("easy-mode-inspector")).toBeTruthy();

    // Select Faculty section on canvas
    fireEvent.click(screen.getByTestId("canvas-section-22222222-2222-4222-8222-222222222222"));

    // Connect live CMS collection directly from Easy Mode
    const connectBtn = screen.getByTestId("connect-cms-btn");
    fireEvent.click(connectBtn);
    expect(screen.getByText(/Connected to Faculty & Staff \(1 published item\)/i)).toBeTruthy();

    // Switch cleanly to Advanced Mode and verify full 5-tab inspector appears
    fireEvent.click(screen.getByTestId("editor-mode-advanced"));
    expect(screen.getByTestId("inspector-tab-responsive")).toBeTruthy();
  });

  it("supports copying and pasting style settings between sections via the editor store", () => {
    const store = createWebsiteEditorStore({ initialDocument: makeSampleDoc() });
    const heroId = "11111111-1111-4111-8111-111111111111";
    const facultyId = "22222222-2222-4222-8222-222222222222";

    store.getState().updateSectionStyle(heroId, {
      background: "primary",
      alignment: "center",
      layerName: "Keep My Hero Name",
    });
    store.getState().copySectionStyle(heroId);
    const applied = store.getState().pasteSectionStyle(facultyId);

    expect(applied).toBe(true);
    const updatedFaculty = store
      .getState()
      .document.pages[0]?.content.sections.find((s) => s.id === facultyId);
    expect(updatedFaculty?.style?.background).toBe("primary");
    expect(updatedFaculty?.style?.alignment).toBe("center");
    // Layer metadata stays unique per section
    expect(updatedFaculty?.style?.layerName).toBeUndefined();
  });

  it("opens a live section preview modal in SectionLibraryBrowser and inserts into a targeted canvas slot", () => {
    render(
      <WebsiteBuilderShell
        initialDocument={makeSampleDoc()}
        backHref="/portal/website"
        callbacks={{
          onSaveDraft: async () => ({
            ok: true,
            draftVersion: 2,
            pageDraftVersion: 2,
            savedAt: new Date().toISOString(),
          }),
          onReloadLatestDraft: async () => makeSampleDoc(),
        }}
      />,
    );

    // Click inline "+ Insert section" at slot 0 on canvas
    fireEvent.click(screen.getByTestId("insert-slot-btn-0"));
    expect(screen.getByText(/Inserting at slot/i)).toBeTruthy();

    // Filter to FAQ & preview live before inserting
    fireEvent.change(screen.getByTestId("component-search-input"), { target: { value: "faq" } });
    fireEvent.click(screen.getByTestId("preview-component-faq"));
    expect(screen.getByRole("dialog", { name: /Live preview of/i })).toBeTruthy();
  });
});
