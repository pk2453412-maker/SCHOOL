// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ClassroomManager } from "@/features/academics/components/AcademicFacultyAndFacilities";

describe("Phase 21 Sports Facility Web Filter & Badge", () => {
  afterEach(() => {
    cleanup();
  });

  it("displays SPORTS_FACILITY badge, sports count, and Sports Facilities filter", () => {
    render(
      <ClassroomManager
        rooms={[
          { id: "r1", code: "R-101", name: "Room 101", roomType: "STANDARD_CLASSROOM", capacity: 40, isShared: true },
          { id: "l1", code: "SCI-1", name: "Chemistry Lab", roomType: "SCIENCE_LAB", capacity: 32, isShared: true },
          { id: "s1", code: "GND-1", name: "Main Sports Ground", roomType: "SPORTS_FACILITY", capacity: 80, isShared: true },
        ]}
      />,
    );

    expect(screen.getByText(/3 total · 1 labs · 1 sports/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sports Facilities" }));
    expect(screen.getByText("Main Sports Ground (GND-1)")).toBeTruthy();
    expect(screen.getByText("SPORTS")).toBeTruthy();
    expect(screen.queryByText("Room 101 (R-101)")).toBeNull();
  });
});
