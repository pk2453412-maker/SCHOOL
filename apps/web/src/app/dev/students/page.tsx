import { notFound } from "next/navigation";
import { Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import type { StudentCapacitySnapshot, StudentSummaryRecord } from "@arclivo/students";
import { StudentCapacityIndicator } from "@/features/students/components/StudentCapacityIndicator";
import { StudentIDCardPreview } from "@/features/students/components/StudentIDCardPreview";
import { CertificatePreview } from "@/features/students/components/CertificatePreview";
import { StudentTable } from "@/features/students/components/StudentTable";

export const dynamic = "force-dynamic";

interface DemoSchoolShowcase {
  schoolId: string;
  schoolName: string;
  schoolCode: string;
  capacity: StudentCapacitySnapshot;
  students: StudentSummaryRecord[];
  idCard: {
    id: string;
    card_number: string;
    qr_reference_code: string;
    status: string;
  };
  certificate: {
    id: string;
    certificate_type: string;
    certificate_number: string;
    status: string;
    signatory_name: string;
    signatory_title: string;
    issued_date: string;
  };
}

const DEMO_SCHOOLS: DemoSchoolShowcase[] = [
  {
    schoolId: "demo-sunrise",
    schoolName: "Sunrise Public School (Fictional Demo)",
    schoolCode: "SPS-DEMO",
    capacity: {
      limit: 500,
      activeCount: 3,
      reservedCount: 0,
      availableCount: 497,
      isAtLimit: false,
      countedStatuses: ["ACTIVE", "ON_LEAVE", "PENDING_ADMISSION"],
    },
    students: [
      {
        id: "demo-stu-1",
        schoolId: "demo-sunrise",
        admissionNumber: "SPS-2027-0001",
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
        primaryBranchId: "b-sps-1",
        branchName: "Main Campus",
        branchCode: "MAIN",
        currentClassName: "Grade 5",
        currentSectionName: "A",
        currentRollNumber: "005",
        enrollmentStatus: "ACTIVE",
        primaryGuardianName: "Rohan Verma",
        missingRequiredDocsCount: 0,
      },
      {
        id: "demo-stu-2",
        schoolId: "demo-sunrise",
        admissionNumber: "SPS-2027-0002",
        firstName: "Diya",
        middleName: null,
        lastName: "Verma",
        preferredName: "Diya Verma",
        displayName: "Diya Verma",
        dateOfBirth: "2018-08-20",
        gender: "FEMALE",
        photoAssetId: null,
        admissionDate: "2026-12-05",
        lifecycleStatus: "ACTIVE",
        primaryBranchId: "b-sps-1",
        branchName: "Main Campus",
        branchCode: "MAIN",
        currentClassName: "Grade 3",
        currentSectionName: "B",
        currentRollNumber: "011",
        enrollmentStatus: "ACTIVE",
        primaryGuardianName: "Rohan Verma (Shared Sibling Guardian)",
        missingRequiredDocsCount: 1,
      },
    ],
    idCard: {
      id: "demo-idc-1",
      card_number: "IDC-2027-0001",
      qr_reference_code: "VRF-IDC-2027-0001",
      status: "ACTIVE",
    },
    certificate: {
      id: "demo-cert-1",
      certificate_type: "BONAFIDE",
      certificate_number: "CERT-2027-0001",
      status: "ISSUED",
      signatory_name: "Dr. Meena Rao",
      signatory_title: "Principal",
      issued_date: "2026-12-10",
    },
  },
  {
    schoolId: "demo-green-valley",
    schoolName: "Green Valley Academy (Fictional Demo)",
    schoolCode: "GVA-DEMO",
    capacity: {
      limit: 300,
      activeCount: 1,
      reservedCount: 0,
      availableCount: 299,
      isAtLimit: false,
      countedStatuses: ["ACTIVE", "ON_LEAVE", "PENDING_ADMISSION"],
    },
    students: [
      {
        id: "demo-stu-3",
        schoolId: "demo-green-valley",
        admissionNumber: "GVA-2027-0001",
        firstName: "Kabir",
        middleName: null,
        lastName: "Nair",
        preferredName: "Kabir Nair",
        displayName: "Kabir Nair",
        dateOfBirth: "2014-03-10",
        gender: "MALE",
        photoAssetId: null,
        admissionDate: "2026-12-02",
        lifecycleStatus: "ACTIVE",
        primaryBranchId: "b-gva-1",
        branchName: "North Wing",
        branchCode: "NORTH",
        currentClassName: "Grade 7",
        currentSectionName: "A",
        currentRollNumber: "002",
        enrollmentStatus: "ACTIVE",
        primaryGuardianName: "Kavita Nair",
        missingRequiredDocsCount: 0,
      },
    ],
    idCard: {
      id: "demo-idc-2",
      card_number: "IDC-2027-0001",
      qr_reference_code: "VRF-GVA-2027-0001",
      status: "ACTIVE",
    },
    certificate: {
      id: "demo-cert-2",
      certificate_type: "ENROLLMENT_CONFIRMATION",
      certificate_number: "CERT-2027-0001",
      status: "APPROVED",
      signatory_name: "Arvind Nair",
      signatory_title: "Dean of Admissions",
      issued_date: "2026-12-10",
    },
  },
  {
    schoolId: "demo-national",
    schoolName: "National Demo School (Fictional Demo)",
    schoolCode: "NDS-DEMO",
    capacity: {
      limit: 1000,
      activeCount: 1,
      reservedCount: 0,
      availableCount: 999,
      isAtLimit: false,
      countedStatuses: ["ACTIVE", "ON_LEAVE", "PENDING_ADMISSION"],
    },
    students: [
      {
        id: "demo-stu-4",
        schoolId: "demo-national",
        admissionNumber: "NDS-2027-0001",
        firstName: "Zoya",
        middleName: null,
        lastName: "Khan",
        preferredName: "Zoya Khan",
        displayName: "Zoya Khan",
        dateOfBirth: "2015-11-19",
        gender: "FEMALE",
        photoAssetId: null,
        admissionDate: "2026-12-04",
        lifecycleStatus: "ON_LEAVE",
        primaryBranchId: "b-nds-1",
        branchName: "Central Block",
        branchCode: "CENT",
        currentClassName: "Grade 6",
        currentSectionName: null,
        currentRollNumber: null,
        enrollmentStatus: "PENDING_PLACEMENT",
        primaryGuardianName: "Imran Khan",
        missingRequiredDocsCount: 0,
      },
    ],
    idCard: {
      id: "demo-idc-3",
      card_number: "IDC-2027-0001",
      qr_reference_code: "VRF-NDS-2027-0001",
      status: "REVOKED",
    },
    certificate: {
      id: "demo-cert-3",
      certificate_type: "STUDY",
      certificate_number: "CERT-2027-0001",
      status: "DRAFT",
      signatory_name: "",
      signatory_title: "Principal",
      issued_date: "2026-12-10",
    },
  },
];

export default function DevMultiSchoolStudentsPlayground() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <PageContainer className="space-y-8 py-6">
      <PageHeader
        title="Multi-School Student Lifecycle Playground (Development Only)"
        description="Demonstrates Sunrise Public School, Green Valley Academy, and National Demo School using the single shared Arclivo Student ERP codebase and strictly fictional student records."
      />
      {DEMO_SCHOOLS.map((demo) => (
        <Card key={demo.schoolId}>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">{demo.schoolName}</CardTitle>
              <p className="text-xs text-muted-foreground">Tenant School Code: {demo.schoolCode} · Shared ERP Engine</p>
            </div>
            <Badge variant="outline">Fictional Demonstration Data</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <StudentCapacityIndicator capacity={demo.capacity} />
            <StudentTable
              items={demo.students}
              totalCount={demo.students.length}
              page={0}
              pageSize={10}
              branches={[{ id: `${demo.schoolId}-b`, code: "MAIN", name: demo.students[0]?.branchName ?? "Main" }]}
              sessions={[{ id: `${demo.schoolId}-s`, name: "2026-2027" }]}
              showGuardianColumn
            />
            <div className="grid gap-4 lg:grid-cols-2">
              <StudentIDCardPreview
                studentId={demo.students[0]!.id}
                studentName={demo.students[0]!.displayName}
                admissionNumber={demo.students[0]!.admissionNumber}
                classSection={`${demo.students[0]!.currentClassName ?? "Unplaced"}`}
                schoolName={demo.schoolName}
                card={demo.idCard}
              />
              <CertificatePreview studentId={demo.students[0]!.id} certificate={demo.certificate} />
            </div>
          </CardContent>
        </Card>
      ))}
    </PageContainer>
  );
}
