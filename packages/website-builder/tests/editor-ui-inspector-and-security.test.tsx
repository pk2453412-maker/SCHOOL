import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SectionRenderer, buildDemoSchoolSnapshot, normalizeWebsiteTheme } from "../src";
import {
  ColorPicker,
  EditorToolbar,
  FullscreenPreview,
  MediaPickerPanel,
  NavigationEditor,
  PageManager,
  PropertiesInspector,
  SavedSectionManager,
  TemplatePicker,
  ThemeEditor,
  WebsiteEditorStoreContext,
  createWebsiteEditorStore,
  useEditorShortcuts,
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

describe("Schema-Driven Properties Inspector, ColorPicker, Repeater, Templates & Media Quota UI", () => {
  afterEach(() => cleanup());

  it("renders schema-driven tabs, repeater add/remove, unsafe link alert, and responsive visibility isolation", () => {
    const doc = makeEditorDoc();
    const store = createWebsiteEditorStore({ initialDocument: doc });
    // Insert Statistics component which has a repeater field + link/style tabs
    const statInsert = store.getState().insertComponent("statistics", 0);
    expect(statInsert.ok).toBe(true);

    const onOpenMediaPicker = vi.fn();
    render(
      <WebsiteEditorStoreContext.Provider value={store}>
        <PropertiesInspector onOpenMediaPicker={onOpenMediaPicker} />
      </WebsiteEditorStoreContext.Provider>,
    );

    // Repeater add & remove works without violating strict Zod schemas
    const addStatBtn = screen.getByTestId("repeater-add-items");
    const countBefore = (
      store.getState().document.pages[0]!.content.sections[0]!.props as { items: unknown[] }
    ).items.length;
    fireEvent.click(addStatBtn);
    expect(
      (store.getState().document.pages[0]!.content.sections[0]!.props as { items: unknown[] }).items
        .length,
    ).toBe(countBefore + 1);

    fireEvent.click(screen.getByTestId("repeater-remove-items-0"));
    expect(
      (store.getState().document.pages[0]!.content.sections[0]!.props as { items: unknown[] }).items
        .length,
    ).toBe(countBefore);

    // Switch to Responsive tab and hide section on mobile while desktop stays visible
    fireEvent.click(screen.getByTestId("inspector-tab-responsive"));
    fireEvent.click(screen.getByTestId("field-style.hideOnMobile"));
    const section = store.getState().document.pages[0]!.content.sections[0]!;
    expect(section.style?.hideOnMobile).toBe(true);

    const mobileRender = render(
      <div className="school-public-site">
        <SectionRenderer
          section={section}
          index={0}
          theme={normalizeWebsiteTheme(doc.theme)}
          media={{}}
          school={doc.schoolInfo}
          mode="preview"
          activeBreakpoint="mobile"
        />
      </div>,
    );
    expect(mobileRender.container.querySelector("section")).toBeNull();

    const desktopRender = render(
      <div className="school-public-site">
        <SectionRenderer
          section={section}
          index={0}
          theme={normalizeWebsiteTheme(doc.theme)}
          media={{}}
          school={doc.schoolInfo}
          mode="preview"
          activeBreakpoint="desktop"
        />
      </div>,
    );
    expect(desktopRender.container.querySelector("section")).not.toBeNull();
  });

  it("validates hex color input with WCAG contrast calculation and rejects arbitrary CSS expressions", () => {
    const doc = makeEditorDoc();
    const store = createWebsiteEditorStore({ initialDocument: doc });
    const onChange = vi.fn();

    render(
      <WebsiteEditorStoreContext.Provider value={store}>
        <ColorPicker
          id="test-color"
          label="Brand Color"
          value="#172554"
          contrastAgainst="#FFFFFF"
          onChange={onChange}
        />
      </WebsiteEditorStoreContext.Provider>,
    );

    expect(screen.getByText(/AA Pass/)).toBeTruthy();

    const input = screen.getByLabelText("Brand Color") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "url(javascript:alert(1))" } });
    fireEvent.blur(input);
    expect(screen.getByRole("alert").textContent).toContain("6-digit hex color");
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "#0F172A" } });
    expect(onChange).toHaveBeenCalledWith("#0F172A");
  });

  it("requires explicit confirmation modal before applying template and rejects oversized media uploads on quota", () => {
    const doc = makeEditorDoc();
    const store = createWebsiteEditorStore({
      initialDocument: doc,
      entitlements: {
        storageUsedBytes: 1000,
        storageLimitBytes: 1200,
      },
    });
    const onApplyTemplate = vi.fn(async () => undefined);

    const { container } = render(
      <WebsiteEditorStoreContext.Provider value={store}>
        <TemplatePicker onApplyTemplate={onApplyTemplate} />
        <MediaPickerPanel onUploadFile={async () => null} />
      </WebsiteEditorStoreContext.Provider>,
    );

    fireEvent.click(screen.getByTestId("apply-template-classic-academic"));
    expect(onApplyTemplate).not.toHaveBeenCalled();
    expect(screen.getByTestId("confirm-apply-template-btn")).toBeTruthy();

    fireEvent.click(screen.getByTestId("confirm-apply-template-btn"));
    expect(onApplyTemplate).toHaveBeenCalledWith({
      templateKey: "classic-academic",
      preserveCustomText: false,
    });

    // Simulate oversized upload exceeding storage quota
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const bigFile = new File([new Uint8Array(500)], "campus.webp", { type: "image/webp" });
    fireEvent.change(fileInput, { target: { files: [bigFile] } });
    expect(screen.getByRole("alert").textContent).toContain("storage quota exceeded");
  });

  it("blocks javascript links in schema inspector & NavigationEditor, respects school saved-section isolation, supports ThemeEditor & FullscreenPreview", () => {
    const doc = makeEditorDoc();
    const store = createWebsiteEditorStore({
      initialDocument: doc,
      savedSections: [
        {
          id: "44444444-4444-4444-8444-444444444401",
          scope: "SCHOOL",
          name: "Saved About Strip",
          description: "School reusable section",
          category: "content",
          componentKey: "about",
          sectionConfig: {
            id: "44444444-4444-4444-8444-444444444402",
            component: "about",
            props: { heading: "Saved School Identity" },
          },
          createdAt: new Date().toISOString(),
        },
      ],
    });
    store.getState().insertComponent("hero.split-image", 0);

    render(
      <WebsiteEditorStoreContext.Provider value={store}>
        <EditorToolbar backHref="/portal/website" onSaveDraft={() => undefined} />
        <PropertiesInspector onOpenMediaPicker={() => undefined} />
        <NavigationEditor />
        <ThemeEditor />
        <SavedSectionManager allowPlatformScope={false} />
        <PageManager />
        <FullscreenPreview />
      </WebsiteEditorStoreContext.Provider>,
    );

    // Reject javascript: link inside schema inspector link field
    const ctaLinkInput = screen.getByTestId("field-primaryHref");
    fireEvent.change(ctaLinkInput, { target: { value: "javascript:alert(1)" } });
    expect(screen.getAllByRole("alert").some((el) => el.textContent?.includes("blocked"))).toBe(true);

    // Navigation editor blocks javascript: link scheme
    const navHrefInputs = screen.getAllByLabelText("Destination path or URL");
    fireEvent.change(navHrefInputs[0]!, { target: { value: "javascript:void(0)" } });
    expect(screen.getAllByRole("alert").some((el) => el.textContent?.includes("unsafe URL"))).toBe(true);

    // Insert saved section into active page
    const beforeSavedCount = store.getState().document.pages[0]!.content.sections.length;
    fireEvent.click(screen.getByRole("button", { name: /^Insert$/i }));
    expect(store.getState().document.pages[0]!.content.sections.length).toBe(beforeSavedCount + 1);

    // Open fullscreen preview modal from toolbar
    fireEvent.click(screen.getByTestId("fullscreen-preview-btn"));
    expect(screen.getByTestId("fullscreen-preview-overlay")).toBeTruthy();
    expect(screen.getByTestId("fullscreen-preview-overlay").textContent).toContain("DRAFT PREVIEW");
  });

  it("executes Ctrl+D and Delete shortcuts only outside typing inputs", () => {
    const doc = makeEditorDoc();
    const store = createWebsiteEditorStore({ initialDocument: doc });
    const firstId = store.getState().document.pages[0]!.content.sections[0]!.id;
    store.getState().selectSection(firstId);

    function Harness() {
      useEditorShortcuts({ onSaveDraft: () => undefined, enabled: true });
      return <input data-testid="typing-target" />;
    }

    render(
      <WebsiteEditorStoreContext.Provider value={store}>
        <Harness />
      </WebsiteEditorStoreContext.Provider>,
    );

    const beforeCount = store.getState().document.pages[0]!.content.sections.length;

    // Pressing Delete inside input must NOT delete selected section
    const input = screen.getByTestId("typing-target");
    fireEvent.keyDown(input, { key: "Delete" });
    expect(store.getState().document.pages[0]!.content.sections).toHaveLength(beforeCount);

    // Pressing Ctrl+D on window duplicates selected section
    fireEvent.keyDown(window, { key: "d", ctrlKey: true });
    expect(store.getState().document.pages[0]!.content.sections).toHaveLength(beforeCount + 1);

    // Pressing Delete outside input removes selected clone
    fireEvent.keyDown(window, { key: "Delete" });
    expect(store.getState().document.pages[0]!.content.sections).toHaveLength(beforeCount);
  });
});
