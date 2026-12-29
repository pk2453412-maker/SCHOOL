import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  StudentProfileView,
  type StudentProfileViewData,
} from "../student-portal/views/StudentProfileView";
import { PortalLocaleProvider } from "./PortalLocaleProvider";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@arclivo/api-client", () => ({ portalApi: { get, post } }));

const profile: StudentProfileViewData = {
  studentId: "student",
  name: "Asha",
  email: null,
  className: "Grade 8",
  sectionName: "B",
  rollNumber: "01",
  studentStatus: "ACTIVE",
  enrollmentStatus: "ACTIVE",
  admissionNumber: "A-01",
  schoolName: "School",
  branchName: null,
  academicSession: "2026",
  academicSessionId: "current",
  admissionDate: "2025-04-01",
  isArchivedSession: false,
  guardians: [],
  bloodGroup: null,
  photoUrl: null,
  availableSessions: [
    { id: "current", name: "2026", isArchived: false, isLocked: false, isCurrent: true },
    { id: "past", name: "2025", isArchived: true, isLocked: true, isCurrent: false },
  ],
};

function showProfile() {
  render(createElement(PortalLocaleProvider, null, createElement(StudentProfileView, { profile })));
}

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("Student profile", () => {
  it("links to the correct documents tabs and keeps the archived record read-only", async () => {
    get.mockResolvedValueOnce({
      profile: {
        ...profile,
        academicSessionId: "past",
        academicSession: "2025",
        isArchivedSession: true,
        rollNumber: "05",
      },
    });
    showProfile();
    expect(screen.getByRole("link", { name: "Digital ID" }).getAttribute("href")).toBe(
      "/portal/student/documents?tab=id-card",
    );
    expect(screen.getByRole("link", { name: "Certificates" }).getAttribute("href")).toBe(
      "/portal/student/documents?tab=certificates",
    );
    expect(screen.queryByText("Fee Information")).toBeNull();
    fireEvent.change(screen.getByLabelText("Academic session"), { target: { value: "past" } });
    expect(await screen.findByText("05")).toBeTruthy();
    expect(get).toHaveBeenCalledWith(
      "/api/v1/school/self-service/student/profile?academicSessionId=past",
    );
    expect(screen.queryByText("Request correction")).toBeNull();
    expect(screen.queryByText("Digital ID")).toBeNull();
  });

  it("retains the selected record on a mismatched session response", async () => {
    get.mockResolvedValueOnce({
      profile: { ...profile, studentId: "other", academicSessionId: "past", name: "Other record" },
    });
    showProfile();
    fireEvent.change(screen.getByLabelText("Academic session"), { target: { value: "past" } });
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText("Asha")).toBeTruthy();
    expect(screen.queryByText("Other record")).toBeNull();
    expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
  });

  it("keeps a rejected correction editable and submits the selected field on retry", async () => {
    post.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ id: "new" });
    showProfile();
    fireEvent.click(screen.getByRole("button", { name: "Request correction" }));
    fireEvent.change(screen.getByLabelText("Correct value"), { target: { value: " Aasha " } });
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: " Spelling " } });
    fireEvent.click(screen.getByRole("button", { name: "Submit request" }));
    expect(
      await screen.findByText("Could not submit your request. Please try again."),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Submit request" }));
    expect(await screen.findByText("Profile correction request submitted.")).toBeTruthy();
    expect(post).toHaveBeenLastCalledWith("/api/v1/school/self-service/requests", {
      type: "profile_correction",
      entityType: "STUDENT",
      entityId: "student",
      reason: "Spelling",
      currentValues: { name: "Asha" },
      requestedValues: { name: "Aasha" },
    });
  });
});
