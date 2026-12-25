import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HostelWardenWorkspace } from "./HostelWardenWorkspace";
import { HostelPortalView } from "./HostelPortalSections";
import type { HostelWorkspaceData } from "@arclivo/operations/hostel";

const hostelId = "c6588a7c-3dc5-4a8b-919f-fa7be16b44b6";
const alternateId = "14bc4254-90ec-4060-be5b-355ab15e6341";
const allocationId = "8673dce4-e63a-4745-9ddb-7bb2f32f25cf";
const roomId = "ddca48f6-e715-425d-be3a-7ee08eb61c55";
const studentId = "91e35178-677b-4864-9fe1-80a10cd93a25";
const room = {
  id: roomId,
  hostelId,
  buildingId: "building-1",
  floorId: null,
  roomNumber: "101",
  buildingName: "Main Hall",
  floorName: null,
  approvedOccupancy: 2,
  status: "ACTIVE",
};
const fixture: HostelWorkspaceData = {
  hostels: [
    { id: hostelId, name: "North Hall", code: "NORTH", branchId: null },
    { id: alternateId, name: "South Hall", code: "SOUTH", branchId: null },
  ],
  buildings: [],
  floors: [],
  rooms: [room],
  beds: [],
  allocations: [
    {
      id: allocationId,
      studentId,
      roomId,
      hostelId,
      academicSessionId: "year",
      bedId: "bed-1",
      effectiveFrom: "2026-04-01",
      effectiveUntil: null,
      checkedIn: true,
      student: { id: studentId, firstName: "Test", lastName: "Resident", admissionNumber: "QA-01" },
    },
  ],
  leaves: [],
  passes: [],
  observations: [],
  records: [],
  events: [],
  assignments: [],
  guardians: [],
  permissions: ["hostel.view", "hostel.mark_attendance", "hostel.manage_residents"],
  occupancy: {
    total: 2,
    occupied: 1,
    available: 1,
    reserved: 0,
    unavailable: 0,
    inactive: 0,
    percentage: 50,
  },
  totalRecords: 0,
  nextCursor: null,
  asOf: "2026-12-22T16:00:00Z",
};

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

function stubWorkspace(data: HostelWorkspaceData) {
  const request = vi.fn(
    async (_path: string, _init?: RequestInit) => new Response(JSON.stringify({ data })),
  );
  vi.stubGlobal("fetch", request);
  return request;
}

describe("Hostel Warden responsive portal workflows", () => {
  it("keeps both authorized hostel options when switching the selected hostel", async () => {
    const request = stubWorkspace(fixture);
    render(<HostelWardenWorkspace />);
    const select = await screen.findByLabelText("Assigned hostel");
    fireEvent.change(select, { target: { value: alternateId } });
    await waitFor(() =>
      expect(request.mock.calls.some(([path]) => path.includes("hostelId=" + alternateId))).toBe(
        true,
      ),
    );
    expect(screen.getByRole("option", { name: "North Hall" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "South Hall" })).toBeTruthy();
  });

  it("asks for confirmation and submits the selected night attendance observation", async () => {
    const request = stubWorkspace(fixture);
    render(<HostelWardenWorkspace />);
    await screen.findByText("50%");
    fireEvent.click(screen.getByRole("button", { name: /^Attendance$/ }));
    fireEvent.change(screen.getByLabelText("Record observation"), { target: { value: "PRESENT" } });
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(request.mock.calls.some(([, options]) => options?.method === "POST")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: /^Confirm$/ }));
    await waitFor(() => {
      const submission = request.mock.calls.find(
        ([path, options]) => path.endsWith("/workspace/attendance") && options?.method === "POST",
      );
      expect(submission).toBeDefined();
      expect(JSON.parse(String(submission?.[1]?.body))).toMatchObject({
        hostelId,
        session: "NIGHT",
        observations: [{ allocationId, status: "PRESENT", expectedVersion: 0 }],
      });
    });
  });

  it("does not offer an attendance mutation in a view-only session", async () => {
    stubWorkspace({ ...fixture, permissions: ["hostel.view"] });
    render(<HostelWardenWorkspace />);
    await screen.findByText("50%");
    fireEvent.click(screen.getByRole("button", { name: /^Attendance$/ }));
    expect(screen.getByText(/Test Resident/)).toBeTruthy();
    expect(screen.queryByLabelText("Record observation")).toBeNull();
  });

  it("routes EMERGENCY_ACTIVE dashboard alert into Emergency records view instead of an invalid route string", async () => {
    stubWorkspace({
      ...fixture,
      importantAlerts: [
        {
          id: "al-emerg-1",
          code: "EMERGENCY_ACTIVE",
          severity: "CRITICAL",
          titleEn: "Medical emergency reported",
          titleHi: "चिकित्सा आपातकाल",
          detailEn: "1 active emergency alert",
          detailHi: "1 सक्रिय अलर्ट",
          targetTab: "more",
          targetScreen: "safety",
          count: 1,
        },
      ],
    });
    render(<HostelWardenWorkspace />);
    const alertBtn = await screen.findByText(/Medical emergency reported/);
    fireEvent.click(alertBtn);
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Emergency center|आपातकाल केंद्र/ })).toBeTruthy();
    });
  });

  it("keeps HostelPortalView operational for /rooms when leave-requests returns 403 Forbidden", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/leave-requests") || url.includes("/gate-passes")) {
          return new Response(JSON.stringify({ error: { message: "Forbidden" } }), { status: 403 });
        }
        if (url.includes("/hostels")) {
          return new Response(
            JSON.stringify({
              data: {
                hostels: [
                  {
                    id: hostelId,
                    code: "NORTH",
                    name: "North Hall",
                    branchId: null,
                    approvedCapacity: 40,
                    status: "ACTIVE",
                    genderPolicy: "MALE",
                  },
                ],
              },
            }),
          );
        }
        if (url.includes("/rooms")) {
          return new Response(
            JSON.stringify({
              data: {
                rooms: [
                  {
                    id: roomId,
                    hostelId,
                    buildingName: "Main Hall",
                    floorName: "Floor 1",
                    roomNumber: "101",
                    approvedOccupancy: 2,
                    beds: [{ id: "b1", code: "B1", status: "AVAILABLE" }],
                  },
                ],
              },
            }),
          );
        }
        return new Response(JSON.stringify({ data: { allocations: [] } }));
      }),
    );

    render(<HostelPortalView section="rooms" />);
    await waitFor(() => {
      expect(screen.getByText("101")).toBeTruthy();
      expect(screen.getByText("Main Hall")).toBeTruthy();
    });
    expect(screen.queryByText(/Forbidden/)).toBeNull();
  });
});
