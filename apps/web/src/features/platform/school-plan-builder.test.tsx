import "@testing-library/jest-dom/vitest";
import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SchoolPlanBuilder } from "./school-plan-builder";
import { preset, type Catalog } from "./school-plan";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(() => {
  refresh.mockClear();
  vi.unstubAllGlobals();
});

it("reviews a storage-only change, validates expiry and saves it separately from billing", async () => {
  const catalog = {
    staff: [],
    teachers: [],
    permissions: [],
    customRoleLimit: null,
    features: [],
    roles: [{ key: "SCHOOL_OWNER", name: "School Owner", accounts: 1 }],
  } satisfies Catalog;
  const selection = preset(1, catalog);
  const data = {
    schoolId: "example",
    name: "Test School",
    version: 2,
    initial: selection,
    selection,
    catalog,
    counts: { staff: 0, parents: 0, students: 0 },
    editable: true,
    storage: {
      canManage: false,
      usage: {
        planBytes: "10737418240",
        limitBytes: "10737418240",
        eligible: true,
        today: "2026-07-01",
        terms: { baseGiB: null, bonusGiB: 0, bonusUntil: null },
        usedBytes: "8589934592",
        reservedBytes: "0",
        remainingBytes: "2147483648",
        percent: 80,
        warning: null,
        categories: [],
      },
    },
  };
  const save = vi
    .fn()
    .mockResolvedValue({ ok: true, json: async () => ({ data: { version: 3 } }) });
  vi.stubGlobal("fetch", save);
  const { rerender } = render(<SchoolPlanBuilder data={data} />);
  fireEvent.click(screen.getByText("School storage"));
  const base = screen.getByLabelText(/Custom base/);
  expect(base).toBeDisabled();
  rerender(<SchoolPlanBuilder data={{ ...data, storage: { ...data.storage, canManage: true } }} />);
  fireEvent.change(base, { target: { value: "5" } });
  expect(screen.getByText(/3 GiB over the limit/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Bonus storage/), { target: { value: "7" } });
  expect(screen.getAllByText(/future end date/).length).toBeGreaterThan(0);
  fireEvent.change(screen.getByLabelText(/Bonus through/), { target: { value: "2027-12-31" } });
  fireEvent.click(screen.getByRole("button", { name: /Next · Staff duties/ }));
  fireEvent.click(screen.getByRole("button", { name: /Next · Review/ }));
  expect(screen.getByText("10 GiB → 12 GiB")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Reason for change/), {
    target: { value: "School agreement" },
  });
  const review = screen.getByRole("checkbox", { name: /I reviewed/ });
  fireEvent.click(review);
  fireEvent.change(base, { target: { value: "6" } });
  expect(review).not.toBeChecked();
  fireEvent.click(review);
  fireEvent.click(screen.getByRole("button", { name: "Save custom plan" }));
  expect(await screen.findByText(/Plan saved/)).toBeInTheDocument();
  const body = JSON.parse(save.mock.calls[0]![1].body);
  expect(body.storage).toEqual({ baseGiB: 6, bonusGiB: 7, bonusUntil: "2027-12-31" });
  expect(body.selection.storage).toBeUndefined();
  expect(body.billing).toBeUndefined();
});

it("saves negotiated pricing with the selected access and requires review after rate changes", async () => {
  const catalog = {
    staff: [],
    teachers: [],
    permissions: [],
    customRoleLimit: null,
    features: [{ key: "library", name: "Library", eligible: false }],
    roles: [
      { key: "SCHOOL_OWNER", name: "School Owner", accounts: 1 },
      { key: "LIBRARIAN", name: "Librarian", accounts: 0 },
    ],
  } satisfies Catalog;
  const selection = preset(1, catalog);
  const save = vi.fn().mockResolvedValue({
    ok: false,
    json: async () => ({ error: { message: "Quote changed. Reload the school." } }),
  });
  vi.stubGlobal("fetch", save);
  render(
    <SchoolPlanBuilder
      data={{
        schoolId: "school-one",
        name: "Test School",
        editable: true,
        version: 0,
        catalog,
        selection,
        initial: selection,
        counts: { staff: 1, students: 0, parents: 0 },
        billing: {
          current: null,
          demo: false,
          canNegotiate: true,
          offers: [
            {
              id: "plus",
              name: "School Plus",
              currency: "INR",
              model: "FIXED",
              features: ["library"],
              trialDays: 14,
              customRoleLimit: 4,
              cycles: [{ key: "MONTHLY", minor: "450000" }],
            },
          ],
        },
      }}
    />,
  );
  const change = (label: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByText(/Pricing & subscription/));
  change(/Published plan/, "plus");
  change(/Starting set/, "26");
  change(/Start as/, "trial");
  change(/Custom price per cycle/, "3250.501");
  fireEvent.click(screen.getByRole("button", { name: /Next · Staff duties/ }));
  fireEvent.click(screen.getByRole("button", { name: /Next · Review/ }));
  change(/Reason for change/, "School quotation");
  const review = screen.getByRole("checkbox", { name: /I reviewed/ });
  fireEvent.click(review);
  const confirm = screen.getByRole("button", { name: "Save custom plan" });
  expect(confirm).toBeDisabled();
  change(/Custom price per cycle/, "3250.50");
  expect(review).not.toBeChecked();
  fireEvent.click(review);
  fireEvent.click(confirm);
  expect(await screen.findByText(/Quote changed/)).toBeInTheDocument();
  expect(JSON.parse(save.mock.calls[0]![1].body)).toMatchObject({
    schoolId: "school-one",
    version: 0,
    selection: { features: ["library"], roles: ["SCHOOL_OWNER", "LIBRARIAN"] },
    billing: {
      kind: "start",
      planVersionId: "plus",
      cycle: "MONTHLY",
      expectedMinor: "450000",
      priceMinor: "325050",
      trial: true,
      trialDays: 14,
    },
  });
  expect(screen.getByLabelText(/Custom price per cycle/)).toHaveValue("3250.50");
});

it("reviews real school changes and keeps the draft on a save conflict", async () => {
  const catalog = {
    staff: [],
    permissions: [],
    customRoleLimit: null,
    features: [
      { key: "library", name: "Library", eligible: true },
      { key: "teacher-management", name: "Teacher records", eligible: true },
    ],
    roles: [
      { key: "SCHOOL_OWNER", name: "School Owner", accounts: 1 },
      { key: "TEACHER", name: "Teacher", accounts: 1 },
      { key: "LIBRARIAN", name: "Librarian", accounts: 1 },
    ],
    teachers: [{ name: "Teacher A", branch: "East", assignmentId: "a", branchId: "b" }],
  } satisfies Catalog;
  const selection = preset(26, catalog);
  const save = vi
    .fn()
    .mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: { message: "Plan changed. Reload before saving." } }),
    })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { version: 3 } }) });
  vi.stubGlobal("fetch", save);
  render(
    <SchoolPlanBuilder
      data={{
        schoolId: "school-one",
        version: 2,
        name: "Test School",
        initial: selection,
        selection,
        catalog,
        counts: { staff: 2, parents: 0, students: 0 },
        editable: true,
      }}
    />,
  );
  const click = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
  const box = (name: RegExp) => screen.getByRole("checkbox", { name });
  expect(box(/School Owner/)).toBeDisabled();
  fireEvent.click(box(/Librarian/));
  click(/Next · Staff duties/);
  fireEvent.click(box(/Issue books/));
  expect(box(/View catalog/)).toBeChecked();
  click(/Next · Review/);
  expect(screen.getByText(/Assignments losing role access/)).toHaveTextContent("Librarian (1)");
  expect(screen.getByRole("button", { name: "Save custom plan" })).toBeDisabled();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "School request" } });
  fireEvent.click(box(/I reviewed/));
  click(/Save custom plan/);
  expect(await screen.findByRole("alert")).toHaveTextContent("Plan changed");
  expect(refresh).not.toHaveBeenCalled();
  expect(save.mock.calls[0]?.[0]).toBe("/api/platform/schools/school-one/control/custom-plan");
  expect(JSON.parse(save.mock.calls[0]?.[1].body)).toMatchObject({
    schoolId: "school-one",
    version: 2,
    selection: {
      roles: ["SCHOOL_OWNER", "TEACHER"],
      duties: [{ assignmentId: "a", branchId: "b", actions: ["library.view", "library.issue"] }],
    },
  });
  click(/Save custom plan/);
  expect(await screen.findByRole("status")).toHaveTextContent("Version 3");
  expect(refresh).toHaveBeenCalledOnce();
});

it("builds a school role, counts one seat and blocks an additional login until capacity increases", async () => {
  const catalog = {
    features: [{ key: "library", name: "Library", eligible: true }],
    teachers: [],
    customRoleLimit: 1,
    roles: [{ key: "SCHOOL_OWNER", name: "School Owner", accounts: 1 }],
    permissions: [
      { key: "library.view", name: "Library View", feature: "library" },
      { key: "library.issue", name: "Library Issue", feature: "library" },
    ],
    staff: ["Alice", "Ben"].map((name) => ({
      name,
      membershipId: name,
      branchId: "main",
      branch: "Main",
      existing: [],
      hasTwoFactor: false,
    })),
  };
  const selection = preset(26, catalog);
  render(
    <SchoolPlanBuilder
      data={{
        schoolId: "school",
        version: 1,
        name: "Test School",
        initial: selection,
        selection,
        catalog,
        counts: { staff: 2, students: 0, parents: 0 },
        editable: true,
      }}
    />,
  );
  const click = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
  const box = (name: RegExp) => screen.getByRole("checkbox", { name });
  click(/Custom role/);
  fireEvent.change(screen.getByLabelText("Role name"), { target: { value: "Library Assistant" } });
  fireEvent.click(box(/Library Issue/));
  expect(box(/Library View/)).toBeChecked();
  click(/Add role to draft/);
  click(/User limits/);
  fireEvent.change(screen.getByLabelText("Library Assistant user limit"), {
    target: { value: "1" },
  });
  click(/Next · Staff duties/);
  fireEvent.click(box(/Library Assistant/));
  fireEvent.change(screen.getByLabelText("Staff member and branch"), {
    target: { value: "Ben/main" },
  });
  expect(box(/Library Assistant/)).toBeDisabled();
  expect(screen.getByText("User limit reached")).toBeInTheDocument();
  click(/Next · Review/);
  expect(screen.getByText(/Add · Alice · Main · Library Assistant/)).toBeInTheDocument();
  expect(screen.getByText(/Library Assistant · Unlimited → 1/)).toBeInTheDocument();
});
