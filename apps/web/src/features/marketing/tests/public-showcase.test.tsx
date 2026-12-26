import { createElement } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { Directory, directoryGroups } from "../showcase/Directory";
import { pages, pageAt, type PageKey } from "../showcase/pages";
import { editorialPhotos } from "../content/editorial-photos";
import { TeachersSolutionPage } from "../solutions/TeachersSolutionPage";
import { AdmissionsManagementPage } from "../products/admissions/AdmissionsManagementPage";

afterEach(cleanup);
describe("Public products and solutions", () => {
  it("groups every public detail page once and uses local editorial assets", () => {
    const listed = Object.values(directoryGroups).flatMap((groups) =>
      groups.flatMap((g) => g.items),
    );
    const expected = Object.keys(pages).filter(
      (k) => !["overview", "Solutions", "catalog"].includes(k),
    );
    expect(listed.sort()).toEqual(expected.sort());
    for (const key of Object.keys(pages) as PageKey[]) {
      const page = pages[key];
      expect(pageAt(page.href)).toBe(page);
      expect(
        existsSync(resolve("apps/web/src/app/(marketing)", page.href.slice(1), "page.tsx")),
      ).toBe(true);
      expect(existsSync(resolve("apps/web/public", editorialPhotos[page.photo].src.slice(1)))).toBe(
        true,
      );
    }
    expect(pageAt("/products/mobile-apps")).toBe(pages["mobile-apps"]);
    expect(pageAt("/product")).toBe(pages.overview);
  });
  it.each(["products", "solutions"] as const)(
    "opens all %s groups and searches across them",
    (kind) => {
      render(createElement(Directory, { kind }));
      const tabs = screen.getAllByRole("tab");
      directoryGroups[kind].forEach((group, i) => {
        fireEvent.click(tabs[i]!);
        const list = within(screen.getByRole("tabpanel"));
        expect(list.getAllByRole("link").map((el) => el.getAttribute("href"))).toEqual(
          group.items.map((key) => pages[key].href),
        );
      });
      const input = screen.getByRole("searchbox");
      const key = kind === "products" ? "erp" : "Principals";
      fireEvent.change(input, { target: { value: pages[key].label } });
      expect(
        within(screen.getByRole("tabpanel"))
          .getAllByRole("link")
          .some((a) => a.getAttribute("href") === pages[key].href),
      ).toBe(true);
      fireEvent.change(input, { target: { value: "does-not-exist-123" } });
      expect(screen.getByText(/no matches/i)).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
      expect(screen.getByRole("tabpanel")).toBeTruthy();
    },
  );
  it("ranks exact role names above mentions in descriptions across languages", () => {
    render(createElement(Directory, { kind: "solutions" }));
    for (const value of ["शिक्षक", "Teachers"]) {
      fireEvent.change(screen.getByRole("searchbox"), { target: { value } });
      expect(
        within(screen.getByRole("tabpanel")).getAllByRole("link")[0]?.getAttribute("href"),
      ).toBe("/solutions/teachers");
    }
  });
  it("keeps product and solution examples public and usable", () => {
    for (const Page of [AdmissionsManagementPage, TeachersSolutionPage]) {
      const { container } = render(createElement(Page));
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(container.querySelector('a[href="#explore"]')).toBeTruthy();
      expect(container.querySelector("#explore")).toBeTruthy();
      expect(container.querySelector('a[href^="/portal"]')).toBeNull();
      const second = screen.getAllByRole("tab")[1]!;
      fireEvent.click(second);
      expect(second.getAttribute("aria-selected")).toBe("true");
      const question = container.querySelector('button[aria-expanded="false"]')!;
      fireEvent.click(question);
      expect(question.getAttribute("aria-expanded")).toBe("true");
      cleanup();
    }
  });
});
