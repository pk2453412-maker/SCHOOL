import { EDITOR_LIMITS } from "../../policies/editor-limits";
import { getWebsiteComponentDefinition } from "../../registry/component-registry";
import type { WebsiteSectionConfig } from "../../types";
import type { EditorEntitlementContext } from "../store/editor-types";

export type DragItemPayload =
  | {
      kind: "new-component";
      componentKey: string;
    }
  | {
      kind: "reorder-section";
      sectionId: string;
      index: number;
    };

export function parseSlotDropIndex(overId: string | number | null | undefined): number | null {
  if (typeof overId !== "string") return null;
  if (!overId.startsWith("slot:")) return null;
  const parsed = Number(overId.slice(5));
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

export function validateComponentDrop(options: {
  componentKey: string;
  currentSections: readonly WebsiteSectionConfig[];
  entitlements: EditorEntitlementContext;
}): { valid: boolean; reason?: string } {
  const def = getWebsiteComponentDefinition(options.componentKey);
  if (!def) {
    return { valid: false, reason: `Component "${options.componentKey}" is not registered.` };
  }
  if (def.isPremium && !options.entitlements.allowPremiumComponents) {
    return {
      valid: false,
      reason: `"${def.displayName}" requires a higher subscription plan.`,
    };
  }
  if (options.currentSections.length >= EDITOR_LIMITS.MAX_SECTIONS_PER_PAGE) {
    return {
      valid: false,
      reason: `Maximum of ${EDITOR_LIMITS.MAX_SECTIONS_PER_PAGE} sections per page reached.`,
    };
  }
  return { valid: true };
}

export function computeTargetIndexAfterReorder(options: {
  sections: readonly WebsiteSectionConfig[];
  activeSectionId: string;
  overId: string;
}): { fromIndex: number; toIndex: number } | null {
  const fromIndex = options.sections.findIndex((s) => s.id === options.activeSectionId);
  if (fromIndex === -1) return null;

  const slotIndex = parseSlotDropIndex(options.overId);
  if (slotIndex !== null) {
    const adjusted = slotIndex > fromIndex ? slotIndex - 1 : slotIndex;
    return adjusted === fromIndex
      ? null
      : {
          fromIndex,
          toIndex: Math.max(0, Math.min(options.sections.length - 1, adjusted)),
        };
  }

  const overSectionIndex = options.sections.findIndex((s) => s.id === options.overId);
  if (overSectionIndex !== -1 && overSectionIndex !== fromIndex) {
    return { fromIndex, toIndex: overSectionIndex };
  }
  return null;
}
