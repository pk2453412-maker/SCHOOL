// @vitest-environment jsdom
import React, { act } from "react";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { AccessibilityInfo } from "react-native";
import { getQueriesForElement } from "@testing-library/dom";
import { SHARED_HINDI_DICTIONARY, translatePortalText } from "@arclivo/portal-core";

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
}));

vi.mock("expo-router", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), canGoBack: () => false }),
}));

import {
  AppThemeProvider,
  BaseButton,
  contrastRatio,
  DARK_BASELINE_PALETTE,
  EmptyState,
  FilterChip,
  LIGHT_BASELINE_PALETTE,
  ListRow,
  PrimaryButton,
  resolveAccessibleBrandAccent,
  SearchInput,
  SegmentedControl,
  SessionRecoveryState,
  touchTargetScale,
  useReducedMotion,
} from "@/design-system";
import { AppLocalizationProvider } from "@/localization/i18n";

function renderInTheme(
  scheme: "light" | "dark",
  language: "en" | "hi",
  node: React.ReactNode,
) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <AppThemeProvider preference={scheme}>
        <AppLocalizationProvider userLanguage={language}>{node}</AppLocalizationProvider>
      </AppThemeProvider>,
    );
  });
  return {
    container,
    queries: getQueriesForElement(container),
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

describe("Phase 2 mobile design system accessibility & layout contracts", () => {
  it("enforces WCAG AA contrast >= 4.5:1 for light and dark baseline text and semantic tokens", () => {
    expect(contrastRatio(LIGHT_BASELINE_PALETTE.textPrimary, LIGHT_BASELINE_PALETTE.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(LIGHT_BASELINE_PALETTE.textSecondary, LIGHT_BASELINE_PALETTE.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(LIGHT_BASELINE_PALETTE.textSecondary, LIGHT_BASELINE_PALETTE.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(LIGHT_BASELINE_PALETTE.accentForeground, LIGHT_BASELINE_PALETTE.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(LIGHT_BASELINE_PALETTE.warningText, LIGHT_BASELINE_PALETTE.warningSoft)).toBeGreaterThanOrEqual(4.5);

    expect(contrastRatio(DARK_BASELINE_PALETTE.textPrimary, DARK_BASELINE_PALETTE.background)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(DARK_BASELINE_PALETTE.textSecondary, DARK_BASELINE_PALETTE.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(DARK_BASELINE_PALETTE.accentForeground, DARK_BASELINE_PALETTE.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(DARK_BASELINE_PALETTE.warningText, DARK_BASELINE_PALETTE.warningSoft)).toBeGreaterThanOrEqual(4.5);
  });

  it("adapts arbitrary school brand colors to guarantee readable surfaces and button text", () => {
    // Low-contrast bright yellow on light or very dark navy on dark should be auto-adjusted
    const lightAdjusted = resolveAccessibleBrandAccent("#FDE047", "light");
    expect(contrastRatio(lightAdjusted.accent, LIGHT_BASELINE_PALETTE.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(lightAdjusted.accentForeground, lightAdjusted.accent)).toBeGreaterThanOrEqual(4.5);

    const darkAdjusted = resolveAccessibleBrandAccent("#1E1B4B", "dark");
    expect(contrastRatio(darkAdjusted.accent, DARK_BASELINE_PALETTE.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(darkAdjusted.accentForeground, darkAdjusted.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it("guarantees minimum 44pt/48dp touch target tokens and explicit DOM heights on controls", () => {
    expect(touchTargetScale.controlHeight).toBeGreaterThanOrEqual(48);
    expect(touchTargetScale.listRowMinHeight).toBeGreaterThanOrEqual(48);
    expect(touchTargetScale.compactControlHeight).toBeGreaterThanOrEqual(44);
    expect(touchTargetScale.iconButtonSize).toBeGreaterThanOrEqual(44);

    const view = renderInTheme(
      "light",
      "en",
      <div>
        <PrimaryButton label="Save changes" onPress={() => {}} />
        <BaseButton label="Compact action" compact onPress={() => {}} />
        <FilterChip label="Students" selected onPress={() => {}} />
        <ListRow title="Students" subtitle="428 enrolled" showChevron onPress={() => {}} />
        <SearchInput value="" onChangeText={() => {}} placeholder="Search directory" />
        <SegmentedControl
          value="A"
          onChange={() => {}}
          options={[
            { value: "A", label: "Day" },
            { value: "B", label: "Week" },
          ]}
        />
      </div>,
    );

    const buttons = view.container.querySelectorAll("button");
    expect(buttons.length).toBeGreaterThanOrEqual(4);
    buttons.forEach((btn) => {
      const minH = Number.parseFloat(btn.style.minHeight || "0");
      expect(minH).toBeGreaterThanOrEqual(44);
    });
    view.unmount();
  });

  it("provides natural Hindi translations for all redesigned core interface strings", () => {
    const requiredKeys = [
      "Find your school",
      "School code",
      "Continue",
      "Change school",
      "Sign in",
      "Password",
      "Home",
      "People",
      "Tasks",
      "Reports",
      "More",
      "Classes",
      "Profile",
      "Academics",
      "Fees",
      "Attendance",
      "Requests",
      "Notifications",
      "Settings",
      "Appearance",
      "Language",
      "System",
      "Light",
      "Dark",
      "Sign out",
      "Session expired. Sign in again.",
      "Couldn't connect. Try again.",
      "No internet connection.",
      "You don't have access.",
    ];

    for (const key of requiredKeys) {
      expect(SHARED_HINDI_DICTIONARY[key]).toBeTruthy();
      expect(translatePortalText("hi", key)).not.toBe(key);
    }

    const hiView = renderInTheme(
      "light",
      "hi",
      <div>
        <SessionRecoveryState onSignIn={() => {}} />
        <EmptyState title="No students found" />
      </div>,
    );
    expect(hiView.container.textContent).toContain("सत्र समाप्त");
    hiView.unmount();
  });

  it("respects reduced motion preferences from system accessibility services", async () => {
    const spy = vi
      .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
      .mockResolvedValueOnce(true);

    let captured = false;
    function Probe() {
      captured = useReducedMotion();
      return null;
    }

    const view = renderInTheme("light", "en", <Probe />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(captured).toBe(true);
    spy.mockRestore();
    view.unmount();
  });
});
