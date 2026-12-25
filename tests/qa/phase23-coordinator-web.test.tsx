// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  permissions: ["academics.view"] as string[],
  timetables: [
    { id: "tt-1", lifecycle_status: "PUBLISHED", draft_hard_conflict_count: 0 },
    { id: "tt-2", lifecycle_status: "DRAFT", draft_hard_conflict_count: 4 },
  ],
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children?: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));
vi.mock("@/server/workspace/workspace.service", () => ({
  resolveSchoolWorkspaceContext: async () => ({
    status: "READY",
    context: {
      schoolId: "sch-1",
      branchId: "br-1",
      academicSessionId: "as-1",
      permissions: state.permissions,
    },
    availableSessions: [{ id: "as-1", name: "2026-27", isLocked: false }],
  }),
}));
vi.mock("@/server/academics/academics-structure.service", () => ({
  listAcademicClasses: async () => [{ id: "c1" }, { id: "c2" }],
  listClassSections: async () => [{ id: "s1" }],
  listSubjectsAndGroups: async () => ({ subjects: [{ id: "sub1" }], subjectGroups: [] }),
  listFacilityAndTimingConfig: async () => ({ classrooms: [{ id: "r1" }], shifts: [], workingDays: [], periodTemplates: [] }),
}));
vi.mock("@/server/academics/academics-timetable.service", () => ({
  listTimetables: async () => state.timetables,
}));

import AcademicsOverviewPage from "@/app/(portal)/portal/academics/page";

describe("Phase 23 Web Academic Coordinator Overview Page", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    state.permissions = ["academics.view"];
    state.timetables = [
      { id: "tt-1", lifecycle_status: "PUBLISHED", draft_hard_conflict_count: 0 },
      { id: "tt-2", lifecycle_status: "DRAFT", draft_hard_conflict_count: 4 },
    ];
  });

  it("displays computed draftHardConflicts (4) instead of hardcoded 0 for ACADEMIC_COORDINATOR", async () => {
    const jsx = await AcademicsOverviewPage();
    render(jsx);
    expect(screen.getByText("Academic Operations & Timetable Control Center")).toBeTruthy();
    expect(screen.getByText("Draft Hard Conflicts")).toBeTruthy();
    expect(screen.getByText("4")).toBeTruthy();
  });

  it("denies access when academics.view permission is absent", async () => {
    state.permissions = [];
    const jsx = await AcademicsOverviewPage();
    render(jsx);
    expect(screen.queryByText("Academic Operations & Timetable Control Center")).toBeNull();
  });
});
