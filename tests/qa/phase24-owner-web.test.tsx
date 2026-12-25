// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  forbidden: false,
}));

vi.mock("@/server/workspace/workspace.service", () => ({
  resolveSchoolWorkspaceContext: async () => ({
    status: "READY",
    context: { schoolId: "sch-1", permissions: ["school.activity.view"] },
  }),
}));

vi.mock("@/server/school/school-erp.service", () => {
  class SchoolErpError extends Error {
    constructor(message: string, readonly status: number, readonly code: string) {
      super(message);
    }
  }
  return {
    SchoolErpError,
    getSchoolActivityTimeline: async () => {
      if (state.forbidden) {
        throw new SchoolErpError("You are not authorized to view school activity.", 403, "FORBIDDEN");
      }
      return {
        total: 1,
        items: [
          {
            id: "act-1",
            action: "FEE_PAYMENT_RECORDED",
            summary: "Recorded fee payment",
            entityType: "fee_payments",
            actorName: "Anita Accountant",
            branchId: "br-1",
            branchName: "Main Campus",
            createdAt: "2026-12-25T10:00:00.000Z",
          },
        ],
      };
    },
  };
});

import SchoolActivityPage from "@/app/(portal)/portal/activity/page";

describe("Phase 24 Web School Owner Activity Timeline", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    state.forbidden = false;
  });

  it("renders branch-aware audit timeline for authorized School Owner and denies unauthorized access", async () => {
    const jsx = await SchoolActivityPage();
    render(jsx);
    expect(screen.getByText("School activity timeline")).toBeTruthy();
    expect(screen.getByText("Recorded fee payment")).toBeTruthy();

    state.forbidden = true;
    const deniedJsx = await SchoolActivityPage();
    cleanup();
    render(deniedJsx);
    expect(screen.queryByText("School activity timeline")).toBeNull();
  });
});
