import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SchoolProvisioningWizard } from "./school-provisioning-wizard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

afterEach(() => vi.restoreAllMocks());

describe("platform school provisioning wizard", () => {
  it("submits entered school details and presents the created school result", async () => {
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
    fireEvent.change(screen.getByLabelText("School name"), { target: { value: "Sunrise Community Academy" } });
    fireEvent.change(screen.getByLabelText("School code"), { target: { value: "SCA-001" } });
    fireEvent.change(screen.getByLabelText("Tenant slug"), { target: { value: "sunrise-community" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Patna" } });
    fireEvent.change(screen.getByLabelText("State or province"), { target: { value: "Bihar" } });
    for (let index = 0; index < 3; index += 1) fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.change(screen.getByLabelText("Academic session"), { target: { value: "2026–27" } });
    fireEvent.change(screen.getByLabelText("Academic session code"), { target: { value: "2026-27" } });
    fireEvent.change(screen.getByLabelText("Session start"), { target: { value: "2026-04-01" } });
    fireEvent.change(screen.getByLabelText("Session end"), { target: { value: "2027-03-31" } });
    for (let index = 0; index < 5; index += 1) fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "Review" })).toBeTruthy();
    expect(screen.getByText("Sunrise Community Academy")).toBeTruthy();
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
        name: "Sunrise Community Academy",
        schoolCode: "SCA-001",
        slug: "sunrise-community",
        city: "Patna",
        stateProvince: "Bihar",
        currency: "INR",
        timezone: "Asia/Kolkata",
        additionalBranches: [],
        brandColors: { primary: "#172554", secondary: "#2563EB", accent: "#D4A853" },
      },
      academicSession: { name: "2026–27", code: "2026-27", startDate: "2026-04-01", endDate: "2027-03-31" },
    });
    expect(screen.getByRole("link", { name: /continue onboarding/i }).getAttribute("href")).toBe(
      "/admin/schools/11111111-1111-4111-8111-111111111111/onboarding",
    );
  });

  it("does not advance when the academic dates are invalid", () => {
    render(<SchoolProvisioningWizard />);
    fireEvent.change(screen.getByLabelText("School name"), { target: { value: "Sunrise Community Academy" } });
    for (let index = 0; index < 4; index += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Next" }));
    }
    fireEvent.change(screen.getByLabelText("Academic session"), { target: { value: "2026–27" } });
    fireEvent.change(screen.getByLabelText("Academic session code"), { target: { value: "2026-27" } });
    fireEvent.change(screen.getByLabelText("Session start"), { target: { value: "2026-04-01" } });
    fireEvent.change(screen.getByLabelText("Session end"), { target: { value: "2026-03-31" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("alert").textContent).toMatch(/end date after the start date/i);
    expect(screen.getByRole("heading", { name: "Branches and academics" })).toBeTruthy();
  });
});
