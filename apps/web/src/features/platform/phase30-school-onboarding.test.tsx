// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SchoolProvisioningWizard } from "@/features/platform/school-provisioning-wizard";
import { SchoolSetupView } from "@/features/school-dashboard/SchoolSetupView";
import { InviteSchoolUserForm } from "@/features/school-dashboard/SchoolSettingsClients";
import { BulkImportWizard } from "@/features/students/components/BulkImportWizard";

vi.mock("next/navigation", () => ({
  usePathname: () => "/portal/setup",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) =>
    React.createElement("a", { href, ...props }, children),
}));

describe("Phase 30 — New School Onboarding, Resumable Drafts & Validation", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("validates required stage fields in SchoolProvisioningWizard and resumes draft across remount", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ data: { saved: true } })),
    );

    const first = render(<SchoolProvisioningWizard />);
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    expect(screen.getByRole("alert").textContent).toContain("School name");

    fireEvent.change(screen.getByLabelText("School name"), {
      target: { value: "Horizon Test Academy" },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    });
    expect(screen.getByRole("button", { name: /Contact and location/i, current: "step" })).toBeTruthy();

    first.unmount();

    render(<SchoolProvisioningWizard />);
    expect(screen.getByRole("button", { name: /Contact and location/i, current: "step" })).toBeTruthy();
  });

  it("renders remaining setup progress, invitations, calendar, bulk import & mobile links without stale Phase 16 copy", () => {
    render(
      <SchoolSetupView
        completionPercent={75}
        requiredDone={6}
        requiredTotal={8}
        currentSteps={[
          {
            key: "school_profile",
            label: "Complete school profile",
            description: "Legal details & contacts",
            completed: true,
            required: true,
            href: "/portal/settings/school",
          },
          {
            key: "branding",
            label: "Upload school logo branding",
            description: "Portal header branding",
            completed: false,
            required: true,
            href: "/portal/settings/branding",
          },
          {
            key: "team_invitations",
            label: "Invite staff & assign branch roles",
            description: "Invite staff with branch scope",
            completed: false,
            required: false,
            href: "/portal/settings/users/invite",
          },
          {
            key: "student_onboarding",
            label: "Enroll or bulk-import students",
            description: "CSV/Excel roster import",
            completed: false,
            required: false,
            href: "/portal/students/import",
          },
          {
            key: "mobile_pwa_access",
            label: "Configure PWA & mobile app access",
            description: "PWA & APK settings",
            completed: false,
            required: false,
            href: "/portal/settings/mobile",
          },
        ]}
        futureSteps={[
          { key: "attendance_daily", label: "Daily student & staff attendance", phase: "Ready to configure" },
        ]}
      />,
    );

    expect(screen.getByText(/6 of 8 required onboarding steps complete · 2 required steps remaining/i)).toBeTruthy();
    expect(document.body.textContent).not.toContain("Phase 01–16");
    expect(document.body.textContent).not.toContain("Non-blocking in Phase 16");
    expect(document.querySelector('a[href="/portal/settings/users/invite"]')).toBeTruthy();
    expect(document.querySelector('a[href="/portal/students/import"]')).toBeTruthy();
    expect(document.querySelector('a[href="/portal/settings/mobile"]')).toBeTruthy();
  });

  it("validates branch selection and recovers cleanly on network failure in InviteSchoolUserForm", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Network disconnected");
      }),
    );

    render(
      <InviteSchoolUserForm
        roles={[{ id: "r1", key: "TEACHER", displayName: "Teacher", scopeType: "SCHOOL" }]}
        branches={[{ id: "b1", name: "Main Campus", code: "MAIN" }]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Main Campus" }));
    fireEvent.change(screen.getByLabelText("First name"), { target: { value: "Asha" } });
    fireEvent.change(screen.getByLabelText("Last name"), { target: { value: "Rao" } });
    fireEvent.change(screen.getByLabelText("Work email"), { target: { value: "asha@test.local" } });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Create invitation/i }));
    });
    expect(screen.getByRole("alert").textContent).toContain("Select at least one authorized branch");

    fireEvent.click(screen.getByRole("button", { name: "Main Campus" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Create invitation/i }));
    });
    expect(screen.getByRole("alert").textContent).toContain("Unable to reach the server");
  });

  it("renders CSV and Excel import template downloads in BulkImportWizard", () => {
    render(
      <BulkImportWizard
        branches={[{ id: "b1", name: "Main Campus", code: "MAIN" }]}
        sessions={[{ id: "s1", name: "2026-27", is_locked: false }]}
      />,
    );

    expect(document.querySelector('a[href="/api/v1/school/students/import?template=csv"]')).toBeTruthy();
    expect(document.querySelector('a[href="/api/v1/school/students/import?template=xlsx"]')).toBeTruthy();
  });
});
