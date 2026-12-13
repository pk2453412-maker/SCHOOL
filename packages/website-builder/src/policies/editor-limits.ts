import type { WebsiteSectionConfig } from "../types";

/**
 * Bounded complexity limits protecting PostgreSQL JSONB columns,
 * VPS Node rendering memory, and editor history state.
 */
export const EDITOR_LIMITS = {
  MAX_SECTIONS_PER_PAGE: 50,
  MAX_NESTING_DEPTH: 3,
  MAX_REPEATER_ITEMS: 24,
  MAX_TEXT_LENGTH: 4000,
  MAX_PAGE_PAYLOAD_BYTES: 512 * 1024, // 512 KB JSON per page draft
  MAX_NAVIGATION_ITEMS: 40,
  MAX_NAVIGATION_DEPTH: 2,
  MAX_IMAGE_WIDTH: 6000,
  MAX_IMAGE_HEIGHT: 6000,
  MAX_UPLOAD_BYTES: 10 * 1024 * 1024, // 10 MB per asset
  MAX_UNDO_HISTORY: 60,
  MAX_CHECKPOINTS_PER_WEBSITE: 30,
  MAX_SAVED_SECTIONS_PER_SCHOOL: 100,
} as const;

export interface ComplexityValidationResult {
  valid: boolean;
  reason?: string;
}

function measureValueDepthAndRepeaters(
  value: unknown,
  currentDepth: number,
  maxDepth: number,
  maxRepeaters: number,
): ComplexityValidationResult {
  if (currentDepth > maxDepth + 2) {
    return {
      valid: false,
      reason: `Configuration exceeds maximum nested complexity depth (${maxDepth}).`,
    };
  }
  if (typeof value === "string" && value.length > EDITOR_LIMITS.MAX_TEXT_LENGTH) {
    return {
      valid: false,
      reason: `Text field exceeds maximum length of ${EDITOR_LIMITS.MAX_TEXT_LENGTH} characters.`,
    };
  }
  if (Array.isArray(value)) {
    if (value.length > maxRepeaters) {
      return {
        valid: false,
        reason: `List/repeater exceeds maximum of ${maxRepeaters} items.`,
      };
    }
    for (const item of value) {
      const check = measureValueDepthAndRepeaters(item, currentDepth + 1, maxDepth, maxRepeaters);
      if (!check.valid) return check;
    }
    return { valid: true };
  }
  if (value && typeof value === "object") {
    for (const nested of Object.values(value as Record<string, unknown>)) {
      const check = measureValueDepthAndRepeaters(nested, currentDepth + 1, maxDepth, maxRepeaters);
      if (!check.valid) return check;
    }
  }
  return { valid: true };
}

export function assertDraftComplexityWithinLimits(
  sections: readonly WebsiteSectionConfig[],
  options: { maxSections?: number } = {},
): ComplexityValidationResult {
  const maxSections = options.maxSections ?? EDITOR_LIMITS.MAX_SECTIONS_PER_PAGE;
  if (sections.length > maxSections) {
    return {
      valid: false,
      reason: `A page may contain at most ${maxSections} sections (found ${sections.length}).`,
    };
  }

  let serializedBytes = 0;
  try {
    serializedBytes = new TextEncoder().encode(JSON.stringify(sections)).byteLength;
  } catch {
    return { valid: false, reason: "Page configuration is not serializable." };
  }

  if (serializedBytes > EDITOR_LIMITS.MAX_PAGE_PAYLOAD_BYTES) {
    return {
      valid: false,
      reason: `Page draft payload (${Math.round(serializedBytes / 1024)} KB) exceeds the ${Math.round(
        EDITOR_LIMITS.MAX_PAGE_PAYLOAD_BYTES / 1024,
      )} KB safety limit.`,
    };
  }

  const seenIds = new Set<string>();
  for (const section of sections) {
    if (seenIds.has(section.id)) {
      return {
        valid: false,
        reason: `Duplicate section identifier "${section.id}" is not allowed.`,
      };
    }
    seenIds.add(section.id);

    const payload = section.props ?? section.config ?? {};
    const propsCheck = measureValueDepthAndRepeaters(
      payload,
      0,
      EDITOR_LIMITS.MAX_NESTING_DEPTH,
      EDITOR_LIMITS.MAX_REPEATER_ITEMS,
    );
    if (!propsCheck.valid) {
      return propsCheck;
    }
  }

  return { valid: true };
}

/**
 * Computes hierarchical nesting depth validation (flat sections = depth 1).
 * Prevents unbounded nested trees.
 */
export function validateSectionNestingDepth(
  treeNode: { children?: unknown[] },
  depth = 1,
): boolean {
  if (depth > EDITOR_LIMITS.MAX_NESTING_DEPTH) {
    return false;
  }
  if (Array.isArray(treeNode.children)) {
    return treeNode.children.every((child) =>
      child && typeof child === "object"
        ? validateSectionNestingDepth(child as { children?: unknown[] }, depth + 1)
        : true,
    );
  }
  return true;
}
