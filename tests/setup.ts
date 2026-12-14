import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);

if (typeof window !== "undefined") {
  const localStorageValues = new Map<string, string>();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      get length() {
        return localStorageValues.size;
      },
      clear: () => localStorageValues.clear(),
      getItem: (key: string) => localStorageValues.get(key) ?? null,
      key: (index: number) => Array.from(localStorageValues.keys())[index] ?? null,
      removeItem: (key: string) => localStorageValues.delete(key),
      setItem: (key: string, value: string) => localStorageValues.set(key, String(value)),
    } satisfies Storage,
  });

  if (!window.matchMedia) {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }),
    });
  }

  if (!window.ResizeObserver) {
    Object.defineProperty(window, "ResizeObserver", {
      configurable: true,
      value: class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    });
  }

  if (!window.IntersectionObserver) {
    Object.defineProperty(window, "IntersectionObserver", {
      configurable: true,
      value: class implements IntersectionObserver {
        readonly root: Element | Document | null = null;
        readonly rootMargin = "0px";
        readonly thresholds: ReadonlyArray<number> = [];

        constructor(_callback: IntersectionObserverCallback, _options?: IntersectionObserverInit) {}

        disconnect() {}
        observe(_target: Element) {}
        takeRecords(): IntersectionObserverEntry[] {
          return [];
        }
        unobserve(_target: Element) {}
      },
    });
  }
}

if (typeof HTMLElement !== "undefined" && !HTMLElement.prototype.scrollIntoView) {
  HTMLElement.prototype.scrollIntoView = () => undefined;
}

for (const method of ["setPointerCapture", "releasePointerCapture", "hasPointerCapture"] as const) {
  if (typeof HTMLElement !== "undefined" && !(method in HTMLElement.prototype)) {
    Object.defineProperty(HTMLElement.prototype, method, {
      configurable: true,
      value: () => false,
    });
  }
}
