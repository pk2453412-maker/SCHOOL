import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { GlobalReleasesPanel, SchoolDownloadLinksPanel } from "@/features/mobile-admin/Phase2AdminPanels";

vi.mock("@arclivo/app-generator/artifacts", () => ({}));
vi.mock("@/features/mobile-app-management/components", () => ({}));
vi.mock("@/features/mobile-app-management/DownloadAnalyticsDashboard", () => ({}));
vi.mock("@/features/mobile-admin/WhiteLabelWorkspacePanels", () => ({
  useSchoolAppDetail: () => {
    const domain = { id: "1", normalizedHostname: "school.test", verificationStatus: "VERIFIED",
      lifecycleStatus: "ACTIVE", routingStatus: "ACTIVE", certificateStatus: "ACTIVE" };
    return { detail: { school: { slug: "sunrise", status: "TRIAL", domains: [
      domain, { ...domain, id: "2", normalizedHostname: "pending.test", verificationStatus: "PENDING" },
      { ...domain, id: "3", normalizedHostname: "expired.test", certificateStatus: "EXPIRED" },
    ] } } };
  },
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("offers installation addresses only for routable verified domains with usable HTTPS", () => {
  render(<SchoolDownloadLinksPanel applicationId="school" />);
  const links = screen.getAllByRole("link").map(link => link.getAttribute("href"));
  expect(links).toEqual(["https://school.test/download-app", "https://school.test/download-app/android",
    "https://school.test/download-app/iphone", "https://school.test/app/sunrise/"]);
});

it("recovers after a failed load and resets pagination when the platform changes", async () => {
  const fetchList = vi.fn().mockRejectedValueOnce(new Error("Offline")).mockImplementation(async () =>
    Response.json({ data: [{ id: "1", applicationName: "Sunrise", platform: "ANDROID", status: "FAILED",
      createdAt: "2026-12-01T00:00:00Z" }] }, { headers: { "X-Has-More": "true" } }));
  vi.stubGlobal("fetch", fetchList);
  render(<GlobalReleasesPanel canCreate={false} />);
  fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
  fireEvent.click(await screen.findByRole("button", { name: "Next" }));
  await screen.findByText("Page 2");
  fireEvent.change(screen.getByLabelText("Platform"), { target: { value: "ANDROID" } });
  await screen.findByText("Page 1");
  expect(fetchList.mock.calls.at(-1)?.[0]).toContain("platform=ANDROID&page=1");
  expect(screen.queryByText("Create release")).toBeNull();
});
