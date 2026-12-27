import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { overallHealth, systemDestinations } from "./system-destinations";
import { PlatformAccountSettingsClient } from "./platform-account-settings";
import { RestorePlanWorkspace } from "./system-control-workspaces";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("limits system destinations to granted permissions", () => {
  expect(systemDestinations(new Set())).toEqual([]);
  expect(systemDestinations(new Set(["platform.operations.view_backups"])).map(item => item.href))
    .toEqual(["/admin/system/backups", "/admin/system/restore"]);
  expect(systemDestinations(new Set(["platform.activity.view"])).map(item => item.href))
    .toEqual(["/admin/system/audit"]);
});

it("keeps collector gaps distinct from failed checks", () => {
  expect(overallHealth([])).toBe("UNKNOWN");
  expect(overallHealth(["HEALTHY", "UNKNOWN"])).toBe("UNKNOWN");
  expect(overallHealth(["UNKNOWN", "UNAVAILABLE"])).toBe("DEGRADED");
  expect(overallHealth(["DEGRADED", "HEALTHY"])).toBe("DEGRADED");
  expect(overallHealth(["HEALTHY"])).toBe("HEALTHY");
});

it("withholds restore controls from viewers and excludes ineligible records", () => {
  const props = { requests: [], note: "Demo", backups: [
    { id: "demo", status: "VERIFIED", eligible: true, backupType: "FULL" },
  ] };
  const view = render(<RestorePlanWorkspace {...props} canEdit={false} />);
  expect(screen.queryByRole("button")).toBeNull();
  view.rerender(<RestorePlanWorkspace {...props} canEdit backups={[{ ...props.backups[0]!, eligible: false }]} />);
  expect(screen.queryByRole("button")).toBeNull();
  view.rerender(<RestorePlanWorkspace {...props} canEdit />);
  expect(screen.getByRole("button")).toBeTruthy();
});

it("cancels sign-out, keeps the current device and retains failed revocations", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
  const request = vi.fn().mockResolvedValueOnce(Response.json({data:{revoked:true}}))
    .mockResolvedValueOnce(Response.json({data:{revoked:false}}));
  vi.stubGlobal("fetch", request);
  const devices = ["current", "other", "retry"].map(id => ({
    id, deviceName:id, deviceType:"WEB", ipAddress:null, authenticationLevel:"MFA",
    current:id==="current", lastActivityAt:new Date(), expiresAt:new Date(),
  }));
  render(<PlatformAccountSettingsClient initialSessions={devices} />);
  const all = screen.getByRole("button", {name:"Sign out other devices"});
  fireEvent.click(all);
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(all);
  await waitFor(() => expect(screen.queryByText("other")).toBeNull());
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(request.mock.calls.map(call => JSON.parse(call[1].body).sessionId)).toEqual(["other","retry"]);
  expect(screen.getByText("current")).toBeTruthy();
  expect(screen.getByText("retry")).toBeTruthy();
});
