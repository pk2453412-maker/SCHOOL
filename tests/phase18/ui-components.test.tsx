import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  DevHrmsPlayground,
  EmployeeProfile,
  EmployeeRegistrationWizard,
  EmployeeTable,
  MaskedBankDetails,
  RecruitmentBoard,
} from "@/features/hrms";

describe("Phase 18 HRMS UI Components & Dev Playground", () => {
  it("renders EmployeeTable without exposing compensation or bank details", () => {
    render(
      <EmployeeTable
        items={[
          {
            id: "e1",
            employee_code: "TCH-2027-0001",
            display_name: "Meera Kulkarni",
            category_key: "TEACHING",
            is_teacher: true,
            employment_type: "PERMANENT",
            joining_date: "2026-06-15",
            status: "ACTIVE",
            branch_id: "b1",
            branch_name: "Main Campus",
            department_name: "Mathematics",
            designation_name: "Senior Teacher",
            erp_account_status: "ACTIVE",
          },
        ]}
        total={1}
        page={0}
        pageSize={25}
        branches={[{ id: "b1", name: "Main Campus" }]}
        departments={[{ id: "d1", name: "Mathematics" }]}
        designations={[{ id: "g1", name: "Senior Teacher" }]}
        permissions={["employees.view", "employees.create", "employees.export"]}
        onFilterChange={vi.fn()}
        onPageChange={vi.fn()}
      />,
    );

    expect(screen.getByText("Meera Kulkarni")).toBeInTheDocument();
    expect(screen.getByText("TCH-2027-0001")).toBeInTheDocument();
    expect(screen.queryByText(/Bank Account/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Basic Salary/i)).not.toBeInTheDocument();
  });

  it("gates compensation & account steps in Registration Wizard when unauthorized", () => {
    render(
      <EmployeeRegistrationWizard
        branches={[{ id: "b1", name: "Main Campus" }]}
        departments={[{ id: "d1", name: "Mathematics" }]}
        designations={[{ id: "g1", name: "Teacher" }]}
        categories={[{ key: "TEACHING", name: "Teaching Staff" }]}
        canManageCompensation={false}
        canManageAccounts={false}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "7. Compensation" }));
    expect(screen.getByText(/requires hr\.compensation\.manage/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "8. ERP Account" }));
    expect(screen.getByText(/requires employees\.manage_accounts/i)).toBeInTheDocument();
  });

  it("renders 18-tab EmployeeProfile with explicit Phase 20/21 unavailable notices and restricted compensation check", () => {
    render(
      <EmployeeProfile
        data={{
          employee: {
            id: "e1",
            employee_code: "EMP-000010",
            display_name: "Vikram Desai",
            category_key: "ADMIN",
            is_teacher: false,
            employment_type: "PERMANENT",
            joining_date: "2026-07-01",
            status: "ACTIVE",
            branch_name: "Main Campus",
            department_name: "Accounts and Finance",
            designation_name: "Accountant",
            official_email: "vikram@sps.edu",
            personal_phone: null,
          },
          teacherProfile: null,
          teacherAssignments: [],
          addresses: [],
          emergencyContacts: [],
          employmentRecords: [],
          contracts: [],
          qualifications: [],
          experiences: [],
          documents: [],
          accountLink: null,
          statusHistory: [],
          reportingManagers: [],
          onboardingTasks: [],
          compensations: null,
          bankDetails: null,
          performanceReviews: null,
          trainings: [],
          transfers: [],
          idCards: [],
          certificates: [],
          moduleStates: {
            attendance: { status: "UNAVAILABLE", reason: "Daily attendance tracking begins in Phase 20." },
            leave: { status: "UNAVAILABLE", reason: "Leave balances and approvals begin in Phase 20." },
            payroll: { status: "UNAVAILABLE", reason: "Payroll disbursement and payslips begin in Phase 21." },
          },
        }}
      />,
    );

    expect(screen.getAllByRole("tab")).toHaveLength(18);
    fireEvent.click(screen.getByRole("tab", { name: "Payroll" }));
    expect(screen.getByText(/begin in Phase 21/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Compensation" }));
    expect(screen.getByText(/Requires hr\.compensation\.view/i)).toBeInTheDocument();
  });

  it("renders MaskedBankDetails with last-4 masking, RecruitmentBoard view switch, and isolated multi-school DevHrmsPlayground", () => {
    render(
      <>
        <MaskedBankDetails
          employeeId="e1"
          initialRecord={{
            accountHolderName: "Meera Kulkarni",
            bankName: "National Bank",
            maskedAccountNumber: "•••• 5678",
            maskedRoutingCode: "•••• 0012",
            verificationStatus: "VERIFIED",
          }}
          canManage={false}
        />
        <RecruitmentBoard
          overview={{
            requisitionsCount: 2,
            openJobPositions: 1,
            careerApplicationsTotal: 3,
            totalCandidates: 1,
            scheduledInterviews: 1,
            offersIssuedOrAccepted: 0,
          }}
          candidates={[
            {
              id: "c1",
              candidate_code: "CAN-0001",
              full_name: "Ananya Sen",
              email: "ananya@example.test",
              phone: "555-0192",
              stage: "SHORTLISTED",
            },
          ]}
          branches={[{ id: "b1", name: "Main" }]}
        />
        <DevHrmsPlayground />
      </>,
    );

    expect(screen.getByText(/•••• 5678/)).toBeInTheDocument();
    expect(screen.queryByText(/000912345678/)).not.toBeInTheDocument();
    expect(screen.getByText("Ananya Sen")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Green Valley Academy" }));
    expect(screen.getByText(/Workforce \(Green Valley Academy\)/)).toBeInTheDocument();
  });
});
