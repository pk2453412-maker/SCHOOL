// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudentProfile } from "@/features/students/components/StudentProfile";

function makeBaseProfileData(withHealth: boolean) {
  return {
    student: {
      id: "stu-h1",
      admission_number: "ADM-901",
      first_name: "Aarav",
      middle_name: null,
      last_name: "Singh",
      preferred_display_name: "Aarav Singh",
      date_of_birth: "2014-05-12",
      gender: "MALE",
      photo_asset_id: null,
      admission_date: "2024-04-01",
      status: "ACTIVE",
      branch_name: "Main Campus",
    },
    profile: withHealth
      ? {
          nationality: "Indian",
          mother_tongue: "Hindi",
          blood_group: "O+",
          medical_alert_summary: "Asthma inhaler kept with student",
          allergies_summary: "Peanuts",
          dietary_notes: "Nut-free lunchbox",
        }
      : {
          nationality: "Indian",
          mother_tongue: "Hindi",
          blood_group: null,
          medical_alert_summary: null,
          allergies_summary: null,
          dietary_notes: null,
        },
    addresses: [],
    previousEducation: [],
    admissions: [],
    enrollments: [],
    guardians: [],
    siblings: [],
    emergencyContacts: withHealth
      ? [{ id: "ec-1", contact_name: "Meera Singh", relationship: "Mother", phone: "+910000000001", priority: 1, is_authorized_pickup: true }]
      : [],
    documents: [],
    certificates: [],
    idCards: [],
    statusHistory: [],
    enrollmentHistory: [],
    accountLink: null,
    customFields: [],
    auditLogs: [],
    futureModuleTabs: {},
  };
}

describe("Phase 19 Web Student Health Profile RBAC & Edit Workflow", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("hides sensitive health alerts and blood group when user lacks students.view_sensitive", () => {
    render(
      <StudentProfile
        schoolName="Sunrise School"
        profileData={makeBaseProfileData(false)}
        branches={[]}
        sessions={[]}
        permissions={["students.view", "students.update"]}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Personal Information" }));
    expect(screen.getByText(/students\.view_sensitive required/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save Health Summary" })).toBeNull();
  });

  it("displays and saves medical alerts & allergies when students.view_sensitive and students.update are granted", async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () => Response.json({ data: { studentId: "stu-h1" } }));
    vi.stubGlobal("fetch", fetchSpy);

    render(
      <StudentProfile
        schoolName="Sunrise School"
        profileData={makeBaseProfileData(true)}
        branches={[]}
        sessions={[]}
        permissions={["students.view", "students.view_sensitive", "students.update", "guardians.view"]}
        onReload={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Personal Information" }));
    expect(screen.getByText(/Asthma inhaler kept with student/)).toBeTruthy();
    expect(screen.getByText(/Peanuts/)).toBeTruthy();
    expect(screen.getByText(/Priority 1: Meera Singh/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Allergies Summary"), { target: { value: "Peanuts, shellfish" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Health Summary" }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const [url, init] = fetchSpy.mock.calls[0]!;
      expect(String(url)).toContain("/api/v1/school/students/stu-h1");
      expect(init?.method).toBe("PATCH");
      expect(String(init?.body)).toContain("Peanuts, shellfish");
    });
  });
});
