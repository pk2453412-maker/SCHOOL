// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ClassroomManager } from "@/features/academics/components/AcademicFacultyAndFacilities";

describe("Phase 20 Specialized Laboratories Web View", () => {
  afterEach(() => {
    cleanup();
  });

  it("displays lab count badge and filters Laboratories cleanly from standard rooms", () => {
    render(
      <ClassroomManager
        rooms={[
          { id: "r1", code: "R-101", name: "Room 101", roomType: "STANDARD_CLASSROOM", capacity: 40, isShared: true },
          { id: "l1", code: "SCI-1", name: "Chemistry Lab", roomType: "SCIENCE_LAB", capacity: 32, isShared: true },
          { id: "l2", code: "CS-1", name: "Computer Lab", roomType: "COMPUTER_LAB", capacity: 36, isShared: true },
        ]}
      />,
    );

    expect(screen.getByText(/3 total · 2 labs/i)).toBeTruthy();
    expect(screen.getByText("Room 101 (R-101)")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Laboratories" }));
    expect(screen.getByText("Chemistry Lab (SCI-1)")).toBeTruthy();
    expect(screen.getByText("Computer Lab (CS-1)")).toBeTruthy();
    expect(screen.queryByText("Room 101 (R-101)")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Classrooms & Halls" }));
    expect(screen.getByText("Room 101 (R-101)")).toBeTruthy();
    expect(screen.queryByText("Chemistry Lab (SCI-1)")).toBeNull();
  });
});
