import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  AdmissionApplicationViewer,
  BulkImportWizard,
  CertificatePreview,
  StudentAdmissionWizard,
  StudentCapacityIndicator,
  StudentIDCardPreview,
  StudentProfile,
  StudentTable,
} from "@/features/students";

const mockBranches = [{ id: "11111111-1111-4111-8111-111111111111", code: "MAIN", name: "Main Campus", is_primary: true }];
const mockSessions = [{ id: "22222222-2222-4111-8111-222222222222", code: "2026-27", name: "2026-2027", is_current: true, is_locked: false }];
const mockCapacity = {
  limit: 200,
  activeCount: 15,
  reservedCount: 0,
  availableCount: 185,
  isAtLimit: false,
  countedStatuses: ["ACTIVE", "ON_LEAVE", "PENDING_ADMISSION"] as const,
};

describe("Phase 17 Student ERP Interactive UI Components", () => {
  it("renders StudentTable directory search and capacity indicator cleanly", () => {
    render(
      <div>
        <StudentCapacityIndicator capacity={mockCapacity} />
        <StudentTable
          items={[
            {
              id: "stu-1",
              schoolId: "sch-1",
              admissionNumber: "ADM-2027-0001",
              firstName: "Aarav",
              middleName: null,
              lastName: "Verma",
              preferredName: "Aarav Verma",
              displayName: "Aarav Verma",
              dateOfBirth: "2016-05-14",
              gender: "MALE",
              photoAssetId: null,
              admissionDate: "2026-12-01",
              lifecycleStatus: "ACTIVE",
              primaryBranchId: "b-1",
              branchName: "Main Campus",
              branchCode: "MAIN",
              currentClassName: "Grade 5",
              currentSectionName: "A",
              currentRollNumber: "005",
              enrollmentStatus: "ACTIVE",
              primaryGuardianName: "Rohan Verma",
              missingRequiredDocsCount: 0,
            },
          ]}
          totalCount={1}
          page={0}
          pageSize={25}
          branches={mockBranches}
          sessions={mockSessions}
          showGuardianColumn
          canCreate
          canExport
        />
      </div>,
    );

    expect(screen.getByText("15 / 200")).toBeInTheDocument();
    expect(screen.getByText("Aarav Verma")).toBeInTheDocument();
    expect(screen.getByText("ADM-2027-0001")).toBeInTheDocument();
    expect(screen.getByText("Rohan Verma")).toBeInTheDocument();
  });

  it("steps through the 8-step StudentAdmissionWizard without requiring sensitive national IDs", () => {
    render(<StudentAdmissionWizard branches={mockBranches} sessions={mockSessions} capacity={mockCapacity} />);
    expect(screen.getByText(/Step 1 of 8: Admission Info/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    expect(screen.getByText(/Step 2 of 8: Student Info/i)).toBeInTheDocument();
  });

  it("renders StudentProfile 14 tabs and clearly marks unimplemented future modules unavailable", () => {
    render(
      <StudentProfile
        schoolName="Sunrise Public School"
        branches={mockBranches}
        sessions={mockSessions}
        permissions={["students.view", "guardians.view"]}
        profileData={{
          student: {
            id: "stu-1",
            admission_number: "ADM-2027-0001",
            first_name: "Aarav",
            middle_name: null,
            last_name: "Verma",
            preferred_display_name: "Aarav Verma",
            date_of_birth: "2016-05-14",
            gender: "MALE",
            photo_asset_id: null,
            admission_date: "2026-12-01",
            status: "ACTIVE",
            branch_name: "Main Campus",
          },
          profile: null,
          addresses: [],
          previousEducation: [],
          admissions: [],
          enrollments: [
            {
              id: "enr-1",
              branch_name: "Main Campus",
              session_name: "2026-2027",
              class_name: "Grade 5",
              section_name: "A",
              roll_number: "005",
              enrollment_date: "2026-12-01",
              status: "ACTIVE",
            },
          ],
          guardians: [],
          siblings: [],
          documents: [],
          certificates: [],
          idCards: [],
          statusHistory: [],
          enrollmentHistory: [],
          accountLink: null,
          customFields: [],
          auditLogs: [],
          futureModuleTabs: {
            attendance: { status: "UNAVAILABLE", reason: "Attendance module pending Phase 20." },
            fees: { status: "UNAVAILABLE", reason: "Fees module pending Phase 21." },
            examinations: { status: "UNAVAILABLE", reason: "Examinations pending Phase 23." },
            homework: { status: "UNAVAILABLE", reason: "Homework pending Phase 22." },
          },
        }}
      />,
    );

    expect(screen.getByRole("tab", { name: "Attendance" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Attendance" }));
    expect(screen.getByText("Attendance module pending Phase 20.")).toBeInTheDocument();
  });

  it("renders AdmissionApplicationViewer, BulkImportWizard, IDCardPreview, and CertificatePreview cleanly", () => {
    render(
      <div>
        <AdmissionApplicationViewer
          application={{
            id: "app-1",
            referenceNumber: "APP-2027-001",
            studentName: "Diya Sharma",
            dateOfBirth: "2017-01-12",
            applyingClass: "Grade 4",
            academicSession: "2026-2027",
            guardianName: "Sanjay Sharma",
            relationship: "Father",
            guardianPhone: "+15550109999",
            guardianEmail: "sanjay@example.test",
            addressSummary: "21 Maple Rd",
            status: "ACCEPTED_FOR_NEXT_STEP",
            enrollmentConverted: false,
            submittedAt: "2026-12-01T00:00:00Z",
            documents: [],
          }}
          branches={mockBranches}
          sessions={mockSessions}
          canConvert
        />
        <BulkImportWizard branches={mockBranches} sessions={mockSessions} />
        <StudentIDCardPreview
          studentId="stu-1"
          studentName="Aarav Verma"
          admissionNumber="ADM-2027-0001"
          classSection="Grade 5 - A"
          schoolName="Sunrise Public School"
          card={{ id: "c-1", card_number: "IDC-001", qr_reference_code: "VRF-001", status: "ACTIVE" }}
        />
        <CertificatePreview
          studentId="stu-1"
          certificate={{
            id: "cert-1",
            certificate_type: "BONAFIDE",
            certificate_number: "CERT-2027-0001",
            status: "ISSUED",
            signatory_name: "Dr. Meena Rao",
            signatory_title: "Principal",
          }}
        />
      </div>,
    );

    expect(screen.getByRole("button", { name: /Convert to Permanent Student/i })).toBeEnabled();
    expect(screen.getByText(/Sample CSV Template/i)).toBeInTheDocument();
    expect(screen.getByText("IDC-001")).toBeInTheDocument();
    expect(screen.getByText(/CERT-2027-0001/i)).toBeInTheDocument();
  });
});
