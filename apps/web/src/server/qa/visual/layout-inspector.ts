import type {
  LayoutElementSnapshot,
  LayoutFinding,
  LayoutFindingRule,
  LayoutRect,
  LayoutSnapshot,
} from "./types";

export interface LayoutScenarioContext {
  featureId: string;
  route: string;
  screenshotReference?: string | null;
}

function overlaps(a: LayoutRect, b: LayoutRect): number {
  const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return width * height;
}

function stableKey(value: string): string {
  return (
    value
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "unknown"
  );
}

function makeFinding(
  snapshot: LayoutSnapshot,
  context: LayoutScenarioContext,
  input: {
    rule: LayoutFindingRule;
    element: LayoutElementSnapshot | null;
    other?: LayoutElementSnapshot;
    severity: LayoutFinding["severity"];
    expected: string;
    observed: LayoutFinding["observed"];
  },
): LayoutFinding {
  const identity = input.element?.id ?? "document";
  const pairedIdentity = input.other ? `-${input.other.id}` : "";
  const component = input.element?.component ?? null;
  return {
    schemaVersion: 1,
    findingId: `${input.rule.toLowerCase()}-${stableKey(context.route)}-${stableKey(identity + pairedIdentity)}-${snapshot.viewport.width}`,
    detectionRule: input.rule,
    featureId: context.featureId,
    route: context.route,
    component,
    elementIdentifier: identity + pairedIdentity,
    viewport: snapshot.viewport,
    severity: input.severity,
    expectedBehavior: input.expected,
    observed: input.observed,
    screenshotReference: context.screenshotReference ?? null,
    reviewStatus: "OPEN",
  };
}

function isVisible(element: LayoutElementSnapshot): boolean {
  return element.visible && element.rect.width > 0 && element.rect.height > 0;
}

function isClippingOverflow(value: string): boolean {
  return value === "hidden" || value === "clip";
}

export function analyzeLayoutSnapshot(
  snapshot: LayoutSnapshot,
  context: LayoutScenarioContext,
): LayoutFinding[] {
  const findings: LayoutFinding[] = [];
  const width = snapshot.viewport.width;

  if (snapshot.document.scrollWidth > width + 1) {
    findings.push(
      makeFinding(snapshot, context, {
        rule: "DOCUMENT_HORIZONTAL_OVERFLOW",
        element: null,
        severity: "medium",
        expected:
          "The page should fit the viewport or expose intentional scrolling inside a named content region.",
        observed: { viewportWidth: width, documentScrollWidth: snapshot.document.scrollWidth },
      }),
    );
  }

  for (const element of snapshot.elements) {
    if (!isVisible(element) || element.intentionallyOverlaid) continue;

    if (element.parentRect && !element.intentionallyScrollable) {
      const right = element.rect.x + element.rect.width;
      const parentRight = element.parentRect.x + element.parentRect.width;
      const parentBottom = element.parentRect.y + element.parentRect.height;
      const outside = element.rect.x < element.parentRect.x - 1 || right > parentRight + 1;
      const verticalOutside =
        element.rect.y < element.parentRect.y - 1 ||
        element.rect.y + element.rect.height > parentBottom + 1;
      if (
        (outside && isClippingOverflow(element.parentOverflowX)) ||
        (verticalOutside && isClippingOverflow(element.parentOverflowY))
      ) {
        findings.push(
          makeFinding(snapshot, context, {
            rule: "ELEMENT_OUTSIDE_CONTAINER",
            element,
            severity: element.interactive ? "high" : "medium",
            expected:
              "Visible content should remain inside its containing layout region unless the region is explicitly scrollable.",
            observed: {
              elementRight: right,
              parentRight,
              elementBottom: element.rect.y + element.rect.height,
              parentBottom,
            },
          }),
        );
      }
    }

    const horizontalOutside =
      element.rect.x < -1 || element.rect.x + element.rect.width > width + 1;
    const fixedOrOverlayOutsideVertically =
      (element.position === "fixed" || element.position === "sticky" || element.inOverlay) &&
      (element.rect.y < -1 || element.rect.y + element.rect.height > snapshot.viewport.height + 1);
    if (element.interactive && (horizontalOutside || fixedOrOverlayOutsideVertically)) {
      findings.push(
        makeFinding(snapshot, context, {
          rule: "INTERACTIVE_ELEMENT_OUTSIDE_VIEWPORT",
          element,
          severity: "high",
          expected:
            "Important controls should remain visible or be reachable by scrolling within the viewport.",
          observed: {
            x: element.rect.x,
            y: element.rect.y,
            right: element.rect.x + element.rect.width,
            bottom: element.rect.y + element.rect.height,
          },
        }),
      );
    }

    const hasClippedText =
      element.text.trim().length > 0 &&
      !element.hasAccessibleAlternative &&
      ((isClippingOverflow(element.overflowX) && element.scrollWidth > element.clientWidth + 1) ||
        (isClippingOverflow(element.overflowY) && element.scrollHeight > element.clientHeight + 1));
    if (hasClippedText) {
      findings.push(
        makeFinding(snapshot, context, {
          rule: "TEXT_CLIPPED",
          element,
          severity: element.interactive ? "high" : "medium",
          expected:
            "Important text must remain readable; intentional truncation must have a deliberate accessible alternative.",
          observed: {
            clientWidth: element.clientWidth,
            scrollWidth: element.scrollWidth,
            clientHeight: element.clientHeight,
            scrollHeight: element.scrollHeight,
            textLength: element.text.trim().length,
          },
        }),
      );
    }

    if (element.tagName === "IMG") {
      if (!element.naturalWidth || !element.naturalHeight) {
        findings.push(
          makeFinding(snapshot, context, {
            rule: "IMAGE_NOT_LOADED",
            element,
            severity: "medium",
            expected: "A referenced image should load or display an intentional fallback.",
            observed: {
              naturalWidth: element.naturalWidth ?? 0,
              naturalHeight: element.naturalHeight ?? 0,
            },
          }),
        );
      } else if (element.objectFit === "fill") {
        const sourceRatio = element.naturalWidth / element.naturalHeight;
        const renderedRatio = element.rect.width / element.rect.height;
        if (Math.abs(sourceRatio - renderedRatio) / sourceRatio > 0.08) {
          findings.push(
            makeFinding(snapshot, context, {
              rule: "IMAGE_DISTORTED",
              element,
              severity: "medium",
              expected:
                "Images should preserve their intrinsic proportions or use an intentional crop mode.",
              observed: { sourceAspectRatio: sourceRatio, renderedAspectRatio: renderedRatio },
            }),
          );
        }
      }
    }
  }

  const controls = snapshot.elements.filter(
    (element) => isVisible(element) && element.interactive && !element.intentionallyOverlaid,
  );
  for (let i = 0; i < controls.length; i += 1) {
    for (let j = i + 1; j < controls.length; j += 1) {
      const a = controls[i]!;
      const b = controls[j]!;
      if (!a.parentId || a.parentId !== b.parentId || a.id === b.parentId || b.id === a.parentId)
        continue;
      const intersection = overlaps(a.rect, b.rect);
      const smallerArea = Math.min(a.rect.width * a.rect.height, b.rect.width * b.rect.height);
      if (smallerArea > 0 && intersection / smallerArea >= 0.15) {
        findings.push(
          makeFinding(snapshot, context, {
            rule: "INTERACTIVE_ELEMENTS_OVERLAP",
            element: a,
            other: b,
            severity: "high",
            expected: "Separate actionable controls should have distinct, reachable hit areas.",
            observed: { overlapArea: intersection, smallerControlArea: smallerArea },
          }),
        );
      }
    }
  }

  return findings;
}

export interface LayoutInspectablePage {
  evaluate<T>(fn: () => T): Promise<T>;
}

export async function inspectPageLayout(
  page: LayoutInspectablePage,
  context: LayoutScenarioContext,
): Promise<LayoutFinding[]> {
  const snapshot = await page.evaluate(() => {
    const elements = Array.from(
      document.querySelectorAll<HTMLElement>(
        "body *:not(script):not(style):not(svg):not(path):not(option)",
      ),
    );
    const ids = new WeakMap<Element, string>();
    elements.forEach((element, index) => {
      const explicit =
        element.getAttribute("data-qa-id") || element.id || element.getAttribute("data-testid");
      ids.set(element, explicit || `${element.tagName.toLowerCase()}-${index}`);
    });
    const visible = (element: HTMLElement, style: CSSStyleDeclaration) =>
      style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0;
    const data = elements.map((element) => {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const parent = element.parentElement;
      const parentRect = parent?.getBoundingClientRect();
      const parentStyle = parent ? getComputedStyle(parent) : null;
      const text = (element.innerText || element.textContent || "").trim().slice(0, 300);
      const tagName = element.tagName;
      const role = element.getAttribute("role");
      const interactive =
        ["BUTTON", "A", "INPUT", "SELECT", "TEXTAREA"].includes(tagName) ||
        role === "button" ||
        role === "link" ||
        element.hasAttribute("tabindex");
      const image = element instanceof HTMLImageElement ? element : null;
      return {
        id: ids.get(element) ?? `${tagName.toLowerCase()}-unknown`,
        tagName,
        component:
          element.getAttribute("data-component") ||
          element.closest("[data-component]")?.getAttribute("data-component") ||
          null,
        text,
        role,
        visible: visible(element, style),
        interactive,
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        parentId: parent ? ids.get(parent) || null : null,
        parentRect: parentRect
          ? { x: parentRect.x, y: parentRect.y, width: parentRect.width, height: parentRect.height }
          : null,
        parentOverflowX: parentStyle?.overflowX ?? "visible",
        parentOverflowY: parentStyle?.overflowY ?? "visible",
        clientWidth: element.clientWidth,
        clientHeight: element.clientHeight,
        scrollWidth: element.scrollWidth,
        scrollHeight: element.scrollHeight,
        overflowX: style.overflowX,
        overflowY: style.overflowY,
        position: style.position,
        intentionallyScrollable:
          ["auto", "scroll"].includes(style.overflowX) ||
          ["auto", "scroll"].includes(style.overflowY) ||
          element.hasAttribute("data-qa-allow-overflow"),
        intentionallyOverlaid:
          element.hasAttribute("data-qa-overlay") || Boolean(element.closest("[data-qa-overlay]")),
        inOverlay: Boolean(element.closest("[role=dialog],dialog,[data-qa-overlay]")),
        hasAccessibleAlternative: Boolean(
          element.getAttribute("aria-label") || element.getAttribute("title"),
        ),
        ...(image
          ? {
              naturalWidth: image.naturalWidth,
              naturalHeight: image.naturalHeight,
              objectFit: style.objectFit,
            }
          : {}),
      };
    });
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      document: {
        scrollWidth: Math.max(
          document.documentElement.scrollWidth,
          document.body?.scrollWidth ?? 0,
        ),
        scrollHeight: Math.max(
          document.documentElement.scrollHeight,
          document.body?.scrollHeight ?? 0,
        ),
      },
      elements: data,
    };
  });
  return analyzeLayoutSnapshot(snapshot, context);
}
