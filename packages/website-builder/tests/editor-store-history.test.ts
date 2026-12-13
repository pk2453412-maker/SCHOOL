import { describe, expect, it } from "vitest";
import {
  EDITOR_LIMITS,
  assertDraftComplexityWithinLimits,
  buildDemoSchoolSnapshot,
  validateSectionNestingDepth,
} from "../src";
import {
  createWebsiteEditorStore,
  parseVerifiedPreviewBridgeMessage,
  type WebsiteEditorDocument,
} from "../src/editor";

function makeDemoDoc(slug = "sunrise-public-school"): WebsiteEditorDocument {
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

describe("Visual Editor Store, Bounded History, Complexity Limits & Preview Bridge Security", () => {
  it("supports insert, reorder, duplicate, lock guard, remove, undo, redo, and invalidates redo on branch edit", () => {
    const doc = makeDemoDoc();
    const store = createWebsiteEditorStore({ initialDocument: doc });
    const homePage = () => store.getState().document.pages[0]!;
    const initialCount = homePage().content.sections.length;

    // Unknown component rejected cleanly
    const badInsert = store.getState().insertComponent("evil.arbitrary-script" as string);
    expect(badInsert.ok).toBe(false);
    expect(homePage().content.sections).toHaveLength(initialCount);

    // Valid insertion creates UUID, selects section, marks dirty
    const inserted = store.getState().insertComponent("about", 1);
    expect(inserted.ok).toBe(true);
    expect(inserted.sectionId).toBeTruthy();
    expect(store.getState().selectedSectionId).toBe(inserted.sectionId);
    expect(store.getState().isDirty).toBe(true);
    expect(homePage().content.sections).toHaveLength(initialCount + 1);
    expect(homePage().content.sections[1]?.component).toBe("about");

    // Sequential ordering preserved on reorder
    expect(store.getState().reorderSections(1, 0)).toBe(true);
    expect(homePage().content.sections[0]?.id).toBe(inserted.sectionId);
    expect(homePage().content.sections.map((s) => s.order)).toEqual(
      homePage().content.sections.map((_, idx) => idx),
    );

    // Duplicate creates fresh ID and places clone immediately after
    const dup = store.getState().duplicateSection(inserted.sectionId!);
    expect(dup.ok).toBe(true);
    expect(dup.sectionId).not.toBe(inserted.sectionId);
    expect(homePage().content.sections[1]?.id).toBe(dup.sectionId);

    // Lock prevents removal until unlocked
    store.getState().toggleSectionLock(dup.sectionId!);
    expect(store.getState().removeSection(dup.sectionId!)).toBe(false);
    store.getState().toggleSectionLock(dup.sectionId!);
    expect(store.getState().removeSection(dup.sectionId!)).toBe(true);

    // Undo restores duplicated section, undo again restores reorder, redo moves forward
    expect(store.getState().undo()).toBe(true); // undo remove
    expect(homePage().content.sections.some((s) => s.id === dup.sectionId)).toBe(true);
    expect(store.getState().undo()).toBe(true); // undo unlock
    expect(store.getState().undo()).toBe(true); // undo lock
    expect(store.getState().undo()).toBe(true); // undo duplicate
    expect(homePage().content.sections.some((s) => s.id === dup.sectionId)).toBe(false);
    expect(store.getState().redo()).toBe(true); // redo duplicate

    // New mutation truncates redo branch
    store.getState().undo();
    expect(store.getState().history.future.length).toBeGreaterThan(0);
    store.getState().insertComponent("faq");
    expect(store.getState().history.future).toHaveLength(0);
  });

  it("caps undo history strictly at EDITOR_LIMITS.MAX_UNDO_HISTORY and keeps transient UI changes out of dirty tracking", () => {
    const doc = makeDemoDoc();
    const store = createWebsiteEditorStore({ initialDocument: doc });

    // Transient UI operations must never mark dirty or record history
    store.getState().setActiveDevice("mobile");
    store.getState().setZoom(0.75);
    store.getState().setEditorTheme("dark");
    store.getState().toggleLeftPanel();
    expect(store.getState().isDirty).toBe(false);
    expect(store.getState().history.past).toHaveLength(0);

    // Push more mutations than MAX_UNDO_HISTORY
    for (let i = 0; i < EDITOR_LIMITS.MAX_UNDO_HISTORY + 15; i += 1) {
      store.getState().updateTheme({ colors: { primary: `#${(100000 + i).toString(16).slice(0, 6)}` } });
    }
    expect(store.getState().history.past).toHaveLength(EDITOR_LIMITS.MAX_UNDO_HISTORY);
  });

  it("enforces complexity bounds, duplicate ID checks, nesting depth, entitlements, and independent responsive overrides", () => {
    const doc = makeDemoDoc();
    const store = createWebsiteEditorStore({
      initialDocument: doc,
      entitlements: { allowPremiumComponents: false },
    });

    // Premium component blocked when unentitled
    const premiumAttempt = store.getState().insertComponent("hero.slider");
    expect(premiumAttempt.ok).toBe(false);
    expect(premiumAttempt.error).toContain("subscription");

    // Breakpoint overrides isolate mobile settings from desktop base style
    const firstId = store.getState().document.pages[0]!.content.sections[0]!.id;
    store.getState().updateSectionStyle(firstId, { alignment: "left" });
    store.getState().updateSectionStyle(firstId, { alignment: "center" }, { breakpoint: "mobile" });
    const updatedSection = store.getState().document.pages[0]!.content.sections[0]!;
    expect(updatedSection.style?.alignment).toBe("left");
    expect(updatedSection.style?.responsiveOverrides?.mobile?.alignment).toBe("center");

    // Complexity validator catches duplicate IDs, too many sections, and deep recursion
    expect(
      assertDraftComplexityWithinLimits([
        { id: "11111111-1111-4111-8111-111111111111", component: "about", props: { heading: "A" } },
        { id: "11111111-1111-4111-8111-111111111111", component: "about", props: { heading: "B" } },
      ]).valid,
    ).toBe(false);

    expect(
      validateSectionNestingDepth({
        children: [{ children: [{ children: [{ children: [{}] }] }] }],
      }),
    ).toBe(false);

    const tooMany = Array.from({ length: EDITOR_LIMITS.MAX_SECTIONS_PER_PAGE + 1 }, (_, i) => ({
      id: `11111111-1111-4111-8111-${String(i).padStart(12, "0")}`,
      component: "rich-text",
      props: { body: "x" },
    }));
    expect(assertDraftComplexityWithinLimits(tooMany).valid).toBe(false);
  });

  it("rejects wildcard/cross-origin iframe preview messages and bad handshake nonces", () => {
    const valid = parseVerifiedPreviewBridgeMessage({
      event: {
        origin: "https://preview.arclivo.local",
        source: null,
        data: {
          type: "WB_PREVIEW_SELECT_SECTION",
          handshakeNonce: "secure-nonce-1234",
          sectionId: "11111111-1111-4111-8111-111111111111",
        },
      },
      expectedOrigin: "https://preview.arclivo.local",
      expectedNonce: "secure-nonce-1234",
    });
    expect(valid?.type).toBe("WB_PREVIEW_SELECT_SECTION");

    // Reject wildcard expectedOrigin
    expect(
      parseVerifiedPreviewBridgeMessage({
        event: { origin: "https://evil.test", source: null, data: valid },
        expectedOrigin: "*",
        expectedNonce: "secure-nonce-1234",
      }),
    ).toBeNull();

    // Reject mismatched origin
    expect(
      parseVerifiedPreviewBridgeMessage({
        event: { origin: "https://attacker.test", source: null, data: valid },
        expectedOrigin: "https://preview.arclivo.local",
        expectedNonce: "secure-nonce-1234",
      }),
    ).toBeNull();

    // Reject bad nonce
    expect(
      parseVerifiedPreviewBridgeMessage({
        event: {
          origin: "https://preview.arclivo.local",
          source: null,
          data: {
            type: "WB_PREVIEW_SELECT_SECTION",
            handshakeNonce: "wrong-nonce-999",
            sectionId: "11111111-1111-4111-8111-111111111111",
          },
        },
        expectedOrigin: "https://preview.arclivo.local",
        expectedNonce: "secure-nonce-1234",
      }),
    ).toBeNull();
  });
});
