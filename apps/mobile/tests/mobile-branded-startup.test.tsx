// @vitest-environment jsdom
import React, { act } from "react";
import { createRequire } from "node:module";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getQueriesForElement } from "@testing-library/dom";
import { translatePortalText } from "@arclivo/portal-core";

const req = createRequire(import.meta.url);
const { createRoot } = req(
  path.resolve(
    __dirname,
    "../../../node_modules/.pnpm/react-dom@19.3.0_react@19.3.0/node_modules/react-dom/client.js",
  ),
) as typeof import("react-dom/client");

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: React.ReactNode }) =>
    React.createElement("div", null, children),
  useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }),
}));

vi.mock("expo-status-bar", () => ({
  StatusBar: () => null,
}));

vi.mock("expo-modules-core", () => ({}));

vi.mock("expo-router", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => false }),
}));

vi.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: vi.fn(async () => true),
  hideAsync: vi.fn(async () => true),
}));

vi.mock("expo-constants", () => ({
  default: { expoConfig: { version: "1.0.0", name: "Sunrise Public School", extra: {} } },
}));

vi.mock("expo-localization", () => ({
  getLocales: () => [{ languageCode: "en" }],
}));

vi.mock("../../../assets/build/icon.png", () => ({ default: 1 }));
vi.mock("../../../assets/build/splash.png", () => ({ default: 2 }));

import { BrandedLogoMark, getSchoolInitials } from "@/components/branding/BrandedLogoMark";
import { BrandedSplash } from "@/components/branding/BrandedSplash";
import { AppThemeProvider } from "@/design-system";

async function renderIntoDom(element: React.ReactElement) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(element);
  });
  return {
    container,
    queries: getQueriesForElement(container),
    cleanup: async () => {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    },
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("White-label branded startup & localization", () => {
  it("computes crisp initials for distinct school names", () => {
    expect(getSchoolInitials("Sunrise Public School")).toBe("SP");
    expect(getSchoolInitials("Green Valley Academy")).toBe("GV");
    expect(getSchoolInitials("Horizon International School")).toBe("HI");
    expect(getSchoolInitials("Apex")).toBe("AP");
  });

  it("renders school monogram crest without generic Arclivo branding when no remote logo is provided", async () => {
    const view = await renderIntoDom(
      <AppThemeProvider preference="light" schoolAccentHex="#B91C1C">
        <BrandedLogoMark schoolName="Sunrise Public School" size={68} />
      </AppThemeProvider>,
    );
    expect(view.queries.getByText("SP")).toBeTruthy();
    await view.cleanup();
  });

  it("renders BrandedSplash with school identity and offline recovery action", async () => {
    vi.stubEnv("EXPO_PUBLIC_SCHOOL_ID", "11111111-1111-4111-8111-111111111111");
    vi.stubEnv("EXPO_PUBLIC_SCHOOL_CODE", "GVA");
    vi.stubEnv("EXPO_PUBLIC_SCHOOL_NAME", "Green Valley Academy");
    vi.stubEnv("EXPO_PUBLIC_PRIMARY_COLOR", "#0F766E");
    vi.stubEnv("EXPO_PUBLIC_BRANDED_APP", "true");

    const view = await renderIntoDom(
      <AppThemeProvider preference="light" schoolAccentHex="#0F766E">
        <BrandedSplash
          schoolName="Green Valley Academy"
          bootError={{ message: "Connection unavailable." }}
          onRetry={() => undefined}
          onSignIn={() => undefined}
        />
      </AppThemeProvider>,
    );
    expect(view.queries.getByText("Green Valley Academy")).toBeTruthy();
    expect(view.queries.getByText("Official school application")).toBeTruthy();
    expect(view.queries.getByText("Connection unavailable.")).toBeTruthy();
    expect(view.queries.getByText("Retry")).toBeTruthy();
    await view.cleanup();
  });

  it("translates session-expired messages into Hindi cleanly (LIB-18)", () => {
    expect(
      translatePortalText(
        "hi",
        "Your mobile session has expired or was revoked. Please sign in again.",
      ),
    ).toBe("आपका मोबाइल सत्र समाप्त हो गया है या रद्द कर दिया गया है। कृपया फिर से साइन इन करें।");
    expect(translatePortalText("hi", "Official school application")).toBe("आधिकारिक विद्यालय ऐप");
  });
});
