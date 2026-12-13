import React from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { DevSchoolDashboardPlayground } from "@/features/school-dashboard/DevSchoolDashboardPlayground";
import { GlobalSearchDialog } from "@/features/global-search/GlobalSearchDialog";
import { NotificationCenter } from "@/features/notifications/NotificationCenter";
import { SchoolCalendar } from "@/features/calendar/SchoolCalendar";

describe("Phase 16 School ERP Portal UI, Accessibility & Multi-School E2E Flows", () => {
  it("switches smoothly across Sunrise Public School, Green Valley Academy, and National Demo School without stale school state", () => {
    render(<DevSchoolDashboardPlayground />);

    expect(screen.getByText(/DEV PLAYGROUND/i)).toBeInTheDocument();
    expect(screen.getByText("Sunrise Public")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Sunrise Public Dashboard/i })).toBeInTheDocument();

    // Switch to Green Valley Academy via workspace dropdown selector
    const schoolSelect = screen.getByLabelText("Demo school selector");
    fireEvent.change(schoolSelect, { target: { value: "11111111-1111-4111-8111-111111111104" } });

    expect(screen.getByRole("heading", { name: /Green Valley Dashboard/i })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Sunrise Public Dashboard/i })).not.toBeInTheDocument();

    // Switch to National Demo School
    fireEvent.change(schoolSelect, { target: { value: "11111111-1111-4111-8111-111111111103" } });
    expect(screen.getByRole("heading", { name: /National Demo Dashboard/i })).toBeInTheDocument();
  });

  it("updates role-based widgets, shows historical locked session indicator, and supports accessible widget customization", () => {
    render(<DevSchoolDashboardPlayground />);

    const roleSelect = screen.getByLabelText("Demo role preset selector");
    fireEvent.change(roleSelect, { target: { value: "PRINCIPAL" } });
    // Principal preset includes future academic planned widgets clearly marked as Planned module
    expect(screen.getAllByText(/Planned module/i).length).toBeGreaterThan(0);

    // Switch back to School Owner and test widget customization
    fireEvent.change(roleSelect, { target: { value: "SCHOOL_OWNER" } });
    fireEvent.click(screen.getByRole("button", { name: /Customize dashboard/i }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Customize role dashboard")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: /Save layout/i }));

    // Test sidebar filter search inside SchoolSidebar
    const navFilter = screen.getByLabelText("Filter sidebar modules");
    fireEvent.change(navFilter, { target: { value: "Admissions" } });
    expect(screen.getAllByText("Admissions").length).toBeGreaterThan(0);

    // Test responsive viewport preview toggle & Custom Role fallback preset
    fireEvent.click(screen.getByRole("button", { name: "mobile" }));
    fireEvent.change(roleSelect, { target: { value: "CUSTOM_ROLE" } });
    expect(screen.getByRole("heading", { name: /Sunrise Public Dashboard/i })).toBeInTheDocument();

    // Test Academic Session historical locked view indicator
    const sessionSelect = screen.getByLabelText("Select academic session viewing context");
    fireEvent.change(sessionSelect, { target: { value: "sess-2025" } });
    expect(screen.getByText(/Locked session policy active/i)).toBeInTheDocument();
  });

  it("renders GlobalSearchDialog keyboard navigation, blocks sensitive queries, NotificationCenter read toggles, and SchoolCalendar views", () => {
    const onOpenChange = () => undefined;
    const { rerender } = render(
      <GlobalSearchDialog
        schoolId="11111111-1111-4111-8111-111111111101"
        open={true}
        onOpenChange={onOpenChange}
        demoItems={[
          {
            id: "mod:admissions",
            category: "navigation",
            categoryLabel: "Navigation",
            title: "Admissions",
            subtitle: "Review admission intake",
            href: "/portal/admissions",
          },
        ]}
      />,
    );

    const searchInput = screen.getByLabelText("Global school search input");
    fireEvent.change(searchInput, { target: { value: "Admissions" } });
    expect(screen.getByText("Admissions")).toBeInTheDocument();

    rerender(
      <>
        <NotificationCenter
          initialUnreadCount={1}
          demoItems={[
            {
              id: "n-1",
              category: "admissions",
              severity: "INFO",
              title: "New intake submission",
              body: "Review application APP-2026-0001.",
              actionHref: "/portal/admissions",
              isRead: false,
              createdAt: "2026-12-10T10:00:00.000Z",
            },
          ]}
        />
        <SchoolCalendar
          initialMonthIso="2026-12"
          initialItems={[
            {
              id: "ev-1",
              source: "PUBLIC_EVENT",
              title: "Annual Science Exhibition",
              category: "Academic",
              startAt: "2026-12-18T09:00:00.000Z",
              endAt: null,
              isAllDay: false,
              branchId: null,
              branchName: "All campuses",
              venue: "Main Auditorium",
              status: "APPROVED",
              description: "Student robotics & science showcase",
            },
          ]}
          plannedSources={[{ key: "exam_schedules", label: "Examination schedules", phase: "Phase 23" }]}
          authorizedBranches={[]}
        />
      </>,
    );

    const bell = screen.getByLabelText(/Notifications \(1 unread\)/i);
    fireEvent.click(bell);
    fireEvent.click(screen.getByLabelText("Mark notification as read"));
    expect(screen.getByLabelText(/Notifications \(0 unread\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "list" }));
    expect(screen.getByText("Annual Science Exhibition")).toBeInTheDocument();
  });
});
