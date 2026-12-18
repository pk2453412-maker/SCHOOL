"use client";

import { useEffect, useRef } from "react";
import { useWebsiteEditorExternalData, useWebsiteEditorStore } from "../store/editor-context";

/**
 * Coordinates deep-linking (?section=<id>) and smooth scrolling when a section
 * is selected from Layers, Quality Checker, or Overview navigation.
 */
export function CanvasSectionScrollSync() {
  const pages = useWebsiteEditorStore((s) => s.document.pages);
  const activePageId = useWebsiteEditorStore((s) => s.activePageId);
  const setActivePage = useWebsiteEditorStore((s) => s.setActivePage);
  const selectedSectionId = useWebsiteEditorStore((s) => s.selectedSectionId);
  const selectSection = useWebsiteEditorStore((s) => s.selectSection);
  const external = useWebsiteEditorExternalData();
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    const urlSection =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("section")
        : null;
    const targetSectionId = external.initialSectionId || urlSection;
    if (!targetSectionId) return;

    const ownerPage = pages.find((p) =>
      p.content.sections.some((s) => s.id === targetSectionId),
    );
    if (ownerPage) {
      if (ownerPage.id !== activePageId) {
        setActivePage(ownerPage.id);
      }
      selectSection(targetSectionId);
    }
  }, [activePageId, external.initialSectionId, pages, selectSection, setActivePage]);

  useEffect(() => {
    if (!selectedSectionId || typeof document === "undefined") return;
    const timer = window.setTimeout(() => {
      const el =
        document.querySelector(`[data-testid="canvas-section-${selectedSectionId}"]`) ??
        document.querySelector(`[data-section-id="${selectedSectionId}"]`);
      if (el instanceof HTMLElement && typeof el.scrollIntoView === "function") {
        el.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [selectedSectionId, activePageId]);

  return null;
}
