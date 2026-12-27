import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { brandAssets, brandColors, brandIcons } from "../brand/identity";
import { BrandCenterPage } from "../brand-center/BrandCenterPage";
import { MarketingLocaleProvider } from "../localization";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function luminance(hex: string) {
  const channels = [1, 3, 5].map((index) => {
    const c = parseInt(hex.slice(index, index + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return channels[0]! * 0.2126 + channels[1]! * 0.7152 + channels[2]! * 0.0722;
}

describe("Public brand system", () => {
  it("uses the admin gate artwork on the browser icon's navy background", () => {
    const publicRoot = join(process.cwd(), "apps/web/public");
    const icon = readFileSync(join(publicRoot, brandIcons.browser.split("?")[0]!), "utf8");
    const symbol = readFileSync(join(publicRoot, brandAssets.darkSymbol), "utf8");
    const artwork = symbol.match(/<g>[\s\S]+<\/g>/)?.[0];
    expect(artwork).toBeTruthy();
    expect(icon).toContain(artwork);
    expect(icon).toContain(brandColors.navy);
  });

  it("maintains text contrast on light, navy and gold surfaces", () => {
    const { navy, gold, ivory, paper, cobalt, slate } = brandColors;
    for (const [dark, light] of [
      [navy, paper],
      [navy, ivory],
      [navy, gold],
      [slate, paper],
      [slate, ivory],
      [cobalt, paper],
      [cobalt, ivory],
    ] as const) {
      const ratio = (luminance(light) + 0.05) / (luminance(dark) + 0.05);
      expect(ratio, `${dark} on ${light}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("ships self-contained vector artwork with the same colours as the site", () => {
    for (const [variant, url] of Object.entries(brandAssets)) {
      const svg = readFileSync(join(process.cwd(), "apps/web/public", url), "utf8");
      const reversed = variant === "dark-bg" || variant === "darkSymbol";
      expect(svg).toContain(reversed ? brandColors.paper : brandColors.navy);
      expect(svg.includes(brandColors.gold)).toBe(!variant.startsWith("mono"));
      expect(svg).not.toMatch(/<text|<script|<image|href=/);
    }
  });

  it("downloads the same artwork that each preview displays", () => {
    const downloads: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe(this.pathname.split("/").pop());
      downloads.push(this.pathname);
    });
    render(<BrandCenterPage />);
    const samples = screen.getAllByRole("article");
    for (const sample of samples) {
      const preview = within(sample).getByRole("img").getAttribute("src");
      fireEvent.click(within(sample).getByRole("button", { name: /SVG/ }));
      expect(downloads.at(-1)).toBe(preview);
    }
    expect(new Set(downloads).size).toBe(4);
  });

  it("offers the guide in Hindi and shows a manual copy fallback when clipboard access fails", async () => {
    vi.stubGlobal("navigator", {
      ...navigator,
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    render(
      <MarketingLocaleProvider initialLocale="hi">
        <BrandCenterPage />
      </MarketingLocaleProvider>,
    );
    expect(screen.getByRole("button", { name: /ब्रांड गाइड/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Midnight navy/ }));
    expect(await screen.findByText(/कोड खुद कॉपी करें/)).toBeTruthy();
  });
});
