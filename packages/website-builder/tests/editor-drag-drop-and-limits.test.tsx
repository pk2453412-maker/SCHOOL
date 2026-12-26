import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildDemoSchoolSnapshot } from "../src";
import {
  WebsiteBuilderShell,
  computeTargetIndexAfterReorder,
  parseSlotDropIndex,
  validateComponentDrop,
  type DraftSaveResult,
  type WebsiteEditorDocument,
} from "../src/editor";

function makeEditorDoc(slug = "sunrise-public-school"): WebsiteEditorDocument {
  const { config, snapshot } = buildDemoSchoolSnapshot(slug);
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

describe("Drag-and-Drop, Canvas Rendering, Shortcuts, Autosave & Conflict Recovery", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("computes valid drop slots and rejects invalid component drops cleanly", () => {
    expect(parseSlotDropIndex("slot:3")).toBe(3);
    expect(parseSlotDropIndex("invalid-id")).toBeNull();

    const doc = makeEditorDoc();
    const sections = doc.pages[0]!.content.sections;

    expect(
      validateComponentDrop({
        componentKey: "hero.slider",
        currentSections: sections,
        entitlements: {
          planCode: "FREE",
          maxPages: 5,
          allowPremiumComponents: false,
          allowedTemplateKeys: null,
          storageUsedBytes: 0,
          storageLimitBytes: 1000,
        },
      }).valid,
    ).toBe(false);

    const moved = computeTargetIndexAfterReorder({
      sections,
      activeSectionId: sections[0]!.id,
      overId: `slot:${sections.length}`,
    });
    expect(moved).toEqual({ fromIndex: 0, toIndex: sections.length - 1 });
  });

  it("supports searching components, inserting, reordering, device switching, inline safe text editing, undo/redo, and isolated multi-school rendering", async () => {
    const onSaveDraft = vi.fn<() => Promise<DraftSaveResult>>(async () => ({
      ok: true,
      draftVersion: 2,
      pageDraftVersion: 2,
      savedAt: new Date().toISOString(),
    }));

    const sunriseDoc = makeEditorDoc("sunrise-public-school");
    const { container, unmount } = render(
      <WebsiteBuilderShell
        initialDocument={sunriseDoc}
        backHref="/admin/websites/sunrise"
        callbacks={{
          onSaveDraft,
          onReloadLatestDraft: async () => sunriseDoc,
        }}
      />,
    );

    // Search component library and insert Testimonials
    const searchInput = screen.getByTestId("component-search-input");
    fireEvent.change(searchInput, { target: { value: "Testimonials" } });
    const insertBtn = screen.getByTestId("insert-component-testimonials");
    fireEvent.click(insertBtn);

    // Inserted heading renders live inside public renderer canvas
    expect(container.querySelector(".school-public-site")?.textContent).toContain("Community Voices");
    expect(screen.getByTestId("autosave-status").textContent).toContain("Unsaved changes");

    // Keyboard Move Up / Move Down via Action Toolbar
    const moveUp = screen.getByTestId("section-move-up");
    fireEvent.click(moveUp);

    // Duplicate & Undo via toolbar
    fireEvent.click(screen.getByTestId("section-duplicate"));
    expect(container.querySelectorAll('[data-testid^="canvas-section-"]').length).toBe(
      sunriseDoc.pages[0]!.content.sections.length + 2,
    );

    fireEvent.click(screen.getByTestId("undo-button"));
    expect(container.querySelectorAll('[data-testid^="canvas-section-"]').length).toBe(
      sunriseDoc.pages[0]!.content.sections.length + 1,
    );

    fireEvent.click(screen.getByTestId("redo-button"));
    expect(container.querySelectorAll('[data-testid^="canvas-section-"]').length).toBe(
      sunriseDoc.pages[0]!.content.sections.length + 2,
    );

    // Switch preview device viewport width
    fireEvent.click(screen.getByTestId("device-mobile"));
    expect(screen.getByTestId("canvas-viewport-frame").getAttribute("data-viewport-width")).toBe("390");
    fireEvent.click(screen.getByTestId("device-tablet"));
    expect(screen.getByTestId("canvas-viewport-frame").getAttribute("data-viewport-width")).toBe("768");

    // Inline safe text edit strips dangerous <script> HTML tags
    fireEvent.click(screen.getByLabelText("Quick inline edit"));
    const headingInput = screen.getByLabelText("Heading");
    fireEvent.change(headingInput, { target: { value: "Parent <script>xss()</script> Stories" } });
    fireEvent.click(screen.getByTestId("inline-edit-commit"));
    expect(container.querySelector(".school-public-site")?.textContent).toContain("Parent scriptxss()/script Stories");
    expect(container.querySelector("script")).toBeNull();

    // Manual Save button saves cleanly without publishing
    await act(async () => {
      fireEvent.click(screen.getByTestId("save-draft-button"));
    });
    expect(onSaveDraft).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("autosave-status").textContent).toContain("Draft saved");

    unmount();

    // Render completely different school (Little Stars Kindergarten) using the exact same shell
    const kindergartenDoc = makeEditorDoc("little-stars-kindergarten");
    const kindyRender = render(
      <WebsiteBuilderShell
        initialDocument={kindergartenDoc}
        backHref="/portal/website"
        callbacks={{
          onSaveDraft,
          onReloadLatestDraft: async () => kindergartenDoc,
        }}
      />,
    );
    expect(
      kindyRender.container.querySelector(".school-public-site")?.getAttribute("data-template"),
    ).toBe("creative-kindergarten");
  }, 15_000);

  it("handles debounced autosave errors and displays concurrent editing conflict dialog cleanly", async () => {
    vi.useFakeTimers();
    const doc = makeEditorDoc();

    const failingSave = vi.fn(async (): Promise<DraftSaveResult> => ({
      ok: false,
      conflict: {
        message: "Server is now at v9",
        serverDraftVersion: 9,
        serverPageDraftVersion: 9,
        serverDocument: { ...doc, draftVersion: 9 },
        detectedAt: new Date().toISOString(),
      },
    }));

    render(
      <WebsiteBuilderShell
        initialDocument={doc}
        backHref="/admin/websites/1"
        callbacks={{
          onSaveDraft: failingSave,
          onReloadLatestDraft: async () => ({ ...doc, draftVersion: 9 }),
        }}
      />,
    );

    // No redundant write before mutations occur
    await act(async () => {
      vi.advanceTimersByTime(2500);
    });
    expect(failingSave).not.toHaveBeenCalled();

    // Insert a section, wait past debounce delay (1400ms)
    fireEvent.click(screen.getByTestId("insert-component-faq"));
    await act(async () => {
      vi.advanceTimersByTime(1600);
    });

    expect(failingSave).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("draft-conflict-dialog")).toBeTruthy();

    // Clicking Reload clears conflict without silent overwrite
    await act(async () => {
      fireEvent.click(screen.getByTestId("conflict-reload-btn"));
    });
    expect(screen.queryByTestId("draft-conflict-dialog")).toBeNull();
    expect(screen.getByTestId("autosave-status").textContent).toContain("Draft saved");
  });
});
