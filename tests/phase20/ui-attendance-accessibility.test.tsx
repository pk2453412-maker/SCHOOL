import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  AttendanceDashboard,
  AttendanceDeviceManager,
  AttendanceMarkingTable,
  AttendanceStatus,
  DevAttendancePlayground,
  EmployeeCheckInCard,
  LeaveApprovalInbox,
  LeaveDashboard,
} from "@/features/attendance";

describe("Phase 20 Attendance & Leave Accessible UI Components", () => {
  it("renders non-color text+symbol badges, provisional student attendance metrics, and interactive marking search/bulk controls", () => {
    render(
      <div>
        <AttendanceStatus status="NOT_MARKED" />
        <AttendanceStatus status="ABSENT" />
        <AttendanceDashboard
          summary={{
            targetDate: "2026-05-05",
            studentAttendance: {
              totalRecords: 10,
              presentCount: 7,
              absentCount: 1,
              percentage: {
                status: "AVAILABLE",
                percentage: 87.5,
                completenessPercent: 80,
                unmarkedDays: 2,
                isProvisional: true,
              },
            },
            staffAttendance: { totalRecords: 5, presentCount: 4, incompleteCheckoutCount: 1, onLeaveCount: 0 },
            exceptions: { pendingCorrections: 1, pendingLeaveApprovals: 2, alertsQueuedToday: 1 },
            lockPeriods: [],
          }}
        />
        <AttendanceMarkingTable
          rows={[
            {
              studentId: "s1",
              studentEnrollmentId: "e1",
              admissionNumber: "ADM-01",
              studentName: "Aarav Sharma",
              rollNumber: "1",
              status: "NOT_MARKED",
              isLate: false,
              lateMinutes: 0,
              remarks: null,
              hasApprovedLeave: false,
            },
          ]}
          isLocked={false}
        />
      </div>,
    );

    expect(screen.getAllByText("[--]").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("[A]")).toBeInTheDocument();
    expect(screen.getByText("Incomplete Check-Outs Detected:")).toBeInTheDocument();
    expect(screen.getByText(/Provisional \(2 unmarked\)/)).toBeInTheDocument();

    const searchInput = screen.getByLabelText("Filter student register");
    fireEvent.change(searchInput, { target: { value: "NonExistent" } });
    expect(screen.queryByText("Aarav Sharma")).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "Aarav" } });
    expect(screen.getByText("Aarav Sharma")).toBeInTheDocument();
  });

  it("renders EmployeeCheckInCard, Dev Device Simulator notice, LeaveDashboard, LeaveApprovalInbox, and 3-school DevAttendancePlayground", () => {
    const onDecide = vi.fn(async () => undefined);
    render(
      <div>
        <EmployeeCheckInCard employeeName="Priya Nair" currentStatus="INCOMPLETE_CHECK_OUT" isIncompleteCheckout={true} />
        <AttendanceDeviceManager
          devices={[{ id: "d1", deviceCode: "DEV-01", name: "Gate Dev", isSimulated: true, isActive: true }]}
        />
        <LeaveDashboard
          balances={[
            {
              id: "b1",
              leaveType: { code: "CL", name: "Casual Leave", isPaid: true },
              availableHundredths: 750,
              usedHundredths: 150,
              pendingReservedHundredths: 100,
              accruedHundredths: 1000,
            },
          ]}
          pendingCount={1}
        />
        <LeaveApprovalInbox
          applications={[
            {
              id: "app-1",
              applicantName: "Meera Krishnan",
              leaveTypeName: "Casual Leave",
              startDate: "2026-05-12",
              endDate: "2026-05-14",
              calculatedDaysHundredths: 200,
              holidaysExcludedCount: 1,
              generalReason: "Medical appointment",
              status: "PENDING_APPROVAL",
            },
          ]}
          onDecide={onDecide}
        />
        <DevAttendancePlayground />
      </div>,
    );

    expect(screen.getByText("Missing (Flagged)")).toBeInTheDocument();
    expect(screen.getByText(/Simulated device adapters run strictly for local\/staging verification/)).toBeInTheDocument();
    expect(screen.getByText("7.5d available")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Approve"));
    expect(onDecide).toHaveBeenCalledWith("app-1", "APPROVE");

    const selector = screen.getByLabelText("Select fictional school");
    fireEvent.change(selector, { target: { value: "pinecrest" } });
    expect(screen.getByText(/58\.33%/).tagName).toBeDefined();
  });
});
