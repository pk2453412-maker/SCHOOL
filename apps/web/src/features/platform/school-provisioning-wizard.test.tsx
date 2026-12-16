import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SchoolProvisioningWizard } from "./school-provisioning-wizard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

describe("platform school provisioning wizard", () => {
  it("submits the reviewed Sunrise details and presents the created school result", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          schoolId: "11111111-1111-4111-8111-111111111111",
          schoolCode: "SPS-DEMO-001",
          slug: "sunrise-demo",
          hostname: "sunrise-demo.localhost",
        },
        error: null,
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("crypto", { randomUUID: () => "test-school-idempotency-key" });

    render(<SchoolProvisioningWizard />);
    for (let index = 0; index < 5; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    }
    expect(
      screen.getByText(/Confirm the values that will be saved in one transaction/i),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /create school/i }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "School created" })).toBeTruthy(),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/platform/schools",
      expect.objectContaining({ method: "POST" }),
    );
    const submitted = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(submitted).toMatchObject({
      idempotencyKey: "test-school-idempotency-key",
      school: {
        name: "Sunrise Public School",
        schoolCode: "SPS-DEMO-001",
        slug: "sunrise-demo",
        city: "Patna",
        stateProvince: "Bihar",
        currency: "INR",
        timezone: "Asia/Kolkata",
        additionalBranches: [{ name: "East Campus", code: "EAST" }],
        brandColors: { primary: "#172554", secondary: "#3156D8", accent: "#D4A853" },
      },
      academicSession: { code: "2026-27", startDate: "2026-04-01", endDate: "2027-03-31" },
    });
    expect(screen.getByRole("link", { name: /open school record/i }).getAttribute("href")).toBe(
      "/admin/schools/11111111-1111-4111-8111-111111111111",
    );
  });

  it("stops at review when the academic dates are invalid", () => {
    render(<SchoolProvisioningWizard />);
    for (let index = 0; index < 4; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    }
    fireEvent.change(screen.getByLabelText(/End date/), { target: { value: "2026-03-31" } });
    fireEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByRole("alert").textContent).toMatch(/valid academic session/i);
    expect(screen.queryByText(/Confirm the values that will be saved/i)).toBeNull();
  });
});
