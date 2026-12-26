import { createElement } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MarketingHeader } from "../navigation/MarketingHeader";
import { MarketingFooter } from "../navigation/MarketingFooter";
import { MarketingLocaleProvider } from "../localization";

afterEach(() => {
  cleanup();
  localStorage.removeItem("arclivo.marketing.locale.v1");
  document.documentElement.lang = "en";
});

describe("Public website navigation", () => {
  it.each(["Products", "Solutions", "Resources", "Company"])(
    "offers the same %s links on a phone and desktop",
    (title) => {
      render(createElement(MarketingHeader));
      const trigger = screen.getByRole("button", { name: title });
      fireEvent.click(trigger);
      const urls = (node: HTMLElement) =>
        within(node)
          .getAllByRole("link")
          .map((a) => a.getAttribute("href"))
          .sort();
      const desktop = urls(screen.getByRole("region"));
      fireEvent.keyDown(window, { key: "Escape" });
      expect(document.activeElement).toBe(trigger);
      const mobile = screen.getByRole("button", { name: "Open navigation menu" });
      fireEvent.click(mobile);
      const dialog = within(screen.getByRole("dialog"));
      fireEvent.click(dialog.getByRole("button", { name: title }));
      expect(urls(dialog.getByRole("navigation"))).toEqual(desktop);
      fireEvent.click(dialog.getByRole("button", { name: "Main menu" }));
      expect(dialog.getByRole("button", { name: title })).toBeTruthy();
      fireEvent.keyDown(window, { key: "Escape" });
      expect(document.activeElement).toBe(mobile);
    },
  );

  it("keeps focus inside search, selects a result and restores scrolling on close", () => {
    render(createElement(MarketingHeader));
    const before = document.body.style.overflow;
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    const input = screen.getByRole("searchbox");
    expect(document.activeElement).toBe(input);
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.change(input, { target: { value: "attendance" } });
    const options = screen.getAllByRole("option");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(options.at(-1)?.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(options[0]?.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(input, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(options.at(-1));
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(input);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.queryByRole("option")).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(document.body.style.overflow).toBe(before);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("restores Hindi after a reload and keeps footer policies accessible", async () => {
    localStorage.setItem("arclivo.marketing.locale.v1", "hi");
    render(createElement(MarketingLocaleProvider, null, createElement(MarketingFooter)));
    const group = await screen.findByRole("button", { name: "उत्पाद के लिंक" });
    expect(group.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(group);
    expect(group.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("link", { name: "गोपनीयता नीति" }).getAttribute("href")).toBe(
      "/privacy",
    );
    expect(localStorage.getItem("arclivo.marketing.locale.v1")).toBe("hi");
  });
});
