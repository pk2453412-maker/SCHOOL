"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { CertificatePreview } from "./CertificatePreview";
import { EnrollmentForm } from "./EnrollmentForm";
import { GuardianForm, GuardianRelationshipManager } from "./GuardianForm";
import { SiblingSelector } from "./SiblingSelector";
import { StudentAvatar } from "./StudentAvatar";
import { StudentDocumentManager, type StudentDocItem } from "./StudentDocumentManager";
import { StudentIDCardPreview } from "./StudentIDCardPreview";
import { StudentTransferDialog } from "./StudentPromotionDialog";
import { StudentAttendanceCalendar } from "@/features/attendance/StudentAttendanceComponents";
import { StudentStatus } from "./StudentStatus";
import { StudentTimeline } from "./StudentTimeline";

const PROFILE_TABS = [
  "Overview",
  "Personal Information",
  "Academic Information",
  "Parents & Guardians",
  "Documents",
  "Admission History",
  "Enrollment History",
  "Attendance",
  "Fees",
  "Examinations",
  "Homework",
  "Certificates",
  "ID Card",
  "Activity History",
] as const;

export function StudentProfile({
  schoolName,
  profileData,
  branches,
  sessions,
  permissions,
  onReload,
}: {
  schoolName: string;
  profileData: {
    student: {
      id: string;
      admission_number: string;
      first_name: string;
      middle_name: string | null;
      last_name: string;
      preferred_display_name: string;
      date_of_birth: string | null;
      gender: string | null;
      photo_asset_id: string | null;
      admission_date: string | null;
      status: string;
      branch_name: string | null;
    };
    profile: Record<string, unknown> | null;
    addresses: Array<{
      id: string;
      address_type: string;
      line_1: string;
      city: string;
      state_province: string;
      postal_code: string;
    }>;
    previousEducation: Array<{
      id: string;
      previous_school_name: string;
      previous_class: string;
      previous_session: string;
    }>;
    admissions: Array<{
      id: string;
      admission_type: string;
      admission_date: string;
      intended_class: string;
      branch_name: string | null;
    }>;
    enrollments: Array<{
      id: string;
      branch_name: string | null;
      session_name: string | null;
      class_name: string;
      section_name: string | null;
      roll_number: string | null;
      enrollment_date: string;
      status: string;
    }>;
    guardians: Array<{
      relationship_id: string;
      guardian_id: string;
      full_name: string;
      phone: string;
      email: string | null;
      relationship_type: string;
      is_primary_contact: boolean;
      is_authorized_pickup: boolean;
      can_access_academics: boolean;
      can_access_fees: boolean;
      can_access_documents: boolean;
      relationship_status: string;
      account_status: string | null;
    }>;
    siblings: Array<{
      id: string;
      sibling_id: string;
      display_name: string;
      admission_number: string;
      status: string;
    }>;
    documents: StudentDocItem[];
    certificates: Array<{
      id: string;
      certificate_type: string;
      certificate_number: string;
      status: string;
      signatory_name: string;
      signatory_title: string;
      issued_date: string | null;
      pdf_file_asset_id: string | null;
    }>;
    idCards: Array<{
      id: string;
      card_number: string;
      qr_reference_code: string;
      status: string;
      pdf_file_asset_id: string | null;
      issued_at: string;
      expires_at: string | null;
    }>;
    statusHistory: Array<{
      id: string;
      from_status: string | null;
      to_status: string;
      effective_date: string;
      reason: string;
      created_at: string;
    }>;
    enrollmentHistory: Array<{
      id: string;
      action: string;
      from_class: string | null;
      to_class: string | null;
      to_section: string | null;
      note: string | null;
      created_at: string;
    }>;
    accountLink: { status: string; school_username: string | null; email: string | null } | null;
    customFields: Array<{
      definition_id: string;
      label: string;
      field_type: string;
      value_payload: unknown;
    }>;
    auditLogs: Array<{ id: string; action: string; entity_type: string; created_at: string }>;
    futureModuleTabs: Record<string, { status: string; reason: string }>;
    attendanceSummary?: {
      yearMonth: string;
      percentage: {
        status: "AVAILABLE" | "UNAVAILABLE";
        percentage?: number;
        completenessPercent?: number;
        unmarkedDays: number;
        isProvisional?: boolean;
        reason?: string;
      };
      calendarEntries: Array<{ attendanceDate: string; status: string; remarks?: string | null }>;
    } | null;
  };
  branches: Array<{ id: string; name: string; code: string }>;
  sessions: Array<{ id: string; name: string; is_locked?: boolean }>;
  permissions: string[];
  onReload?: () => void;
}) {
  const [activeTab, setActiveTab] = useState<(typeof PROFILE_TABS)[number]>("Overview");
  const [notice, setNotice] = useState<string | null>(null);

  const permSet = new Set(permissions);
  const { student, enrollments, documents, guardians, certificates, idCards } = profileData;
  const currentPlacement =
    enrollments.find((e) => e.status === "ACTIVE" || e.status === "PENDING_PLACEMENT") ??
    enrollments[0];

  const triggerReload = () => {
    if (onReload) onReload();
    else if (typeof window !== "undefined") window.location.reload();
  };

  const inviteStudentAccount = async () => {
    setNotice(null);
    const email = window.prompt(`Enter activation email for ${student.preferred_display_name}:`);
    if (!email) return;
    const res = await fetch(`/api/v1/school/students/${student.id}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accountType: "STUDENT",
        email,
        schoolUsername: student.admission_number.toLowerCase(),
        fullName: student.preferred_display_name,
      }),
    });
    const json = (await res.json()) as { error?: { message: string } };
    setNotice(
      res.ok
        ? "Expiring student activation invitation prepared safely (no default password)."
        : (json.error?.message ?? "Failed to invite."),
    );
    if (res.ok) triggerReload();
  };

  const generateIdCard = async () => {
    setNotice(null);
    const res = await fetch(`/api/v1/school/students/${student.id}/id-card`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    if (res.ok) {
      setNotice("Student ID Card generated and archived in private storage.");
      triggerReload();
    }
  };

  const revokeIdCard = async (cardId: string) => {
    const res = await fetch("/api/v1/school/students/id-cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REVOKE", cardId, reason: "Replaced / lost card" }),
    });
    if (res.ok) triggerReload();
  };

  const draftBonafideCertificate = async () => {
    const res = await fetch(`/api/v1/school/students/${student.id}/certificates`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ certificateType: "BONAFIDE", signatoryTitle: "Principal" }),
    });
    if (res.ok) triggerReload();
  };

  const actCertificate = async (
    certificateId: string,
    action: "APPROVE" | "ISSUE" | "CANCEL" | "REISSUE",
  ) => {
    const res = await fetch("/api/v1/school/students/certificates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ certificateId, action }),
    });
    if (res.ok) triggerReload();
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <StudentAvatar
              studentId={student.id}
              displayName={student.preferred_display_name}
              photoAssetId={student.photo_asset_id}
              size="lg"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-foreground text-lg font-semibold">
                  {student.preferred_display_name}
                </h2>
                <StudentStatus status={student.status} />
              </div>
              <p className="text-muted-foreground text-xs">
                Adm #: <span className="text-foreground font-mono">{student.admission_number}</span>
                {" · "}
                {currentPlacement
                  ? `${currentPlacement.class_name}${currentPlacement.section_name ? ` (${currentPlacement.section_name})` : ""}`
                  : "Pending Placement"}
                {student.branch_name ? ` · ${student.branch_name}` : ""}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {permSet.has("students.manage_accounts") && !profileData.accountLink ? (
              <Button type="button" size="sm" variant="outline" onClick={inviteStudentAccount}>
                <Mail className="mr-1.5 size-3.5" aria-hidden="true" /> Invite Student Login
              </Button>
            ) : profileData.accountLink ? (
              <span className="border-border text-muted-foreground rounded border px-2.5 py-1.5 text-xs">
                Login: {profileData.accountLink.status}
              </span>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {notice ? (
        <InlineAlert variant="info" title="Student Workspace">
          {notice}
        </InlineAlert>
      ) : null}

      <div className="border-border flex flex-wrap gap-1.5 border-b pb-2" role="tablist">
        {PROFILE_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === tab
                ? "bg-primary text-primary-foreground"
                : "bg-muted/40 text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "Overview" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Master Student Identity</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-xs sm:grid-cols-2">
              <p>
                <span className="text-muted-foreground">Full Name:</span> {student.first_name}{" "}
                {student.middle_name ?? ""} {student.last_name}
              </p>
              <p>
                <span className="text-muted-foreground">Admission Date:</span>{" "}
                {student.admission_date ?? "—"}
              </p>
              <p>
                <span className="text-muted-foreground">Date of Birth:</span>{" "}
                {student.date_of_birth ?? "Not set"}
              </p>
              <p>
                <span className="text-muted-foreground">Branch:</span>{" "}
                {student.branch_name ?? "Unassigned"}
              </p>
              <p>
                <span className="text-muted-foreground">Documents Uploaded:</span>{" "}
                {documents.length}
              </p>
              <p>
                <span className="text-muted-foreground">Authorized Guardians:</span>{" "}
                {guardians.length}
              </p>
            </CardContent>
          </Card>
          {permSet.has("students.transfer") || permSet.has("students.withdraw") ? (
            <StudentTransferDialog
              studentId={student.id}
              branches={branches}
              onCompleted={triggerReload}
            />
          ) : null}
        </div>
      ) : null}

      {activeTab === "Personal Information" ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Addresses, Background & Custom Fields
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div>
              <p className="font-medium">Addresses</p>
              {profileData.addresses.length === 0 ? (
                <p className="text-muted-foreground">No address records visible or on file.</p>
              ) : (
                profileData.addresses.map((a) => (
                  <p key={a.id} className="text-muted-foreground">
                    [{a.address_type}] {a.line_1}, {a.city}, {a.state_province} {a.postal_code}
                  </p>
                ))
              )}
            </div>
            <div>
              <p className="font-medium">Approved Custom Student Fields</p>
              {profileData.customFields.length === 0 ? (
                <p className="text-muted-foreground">No custom fields configured.</p>
              ) : (
                profileData.customFields.map((cf) => (
                  <p key={cf.definition_id} className="text-muted-foreground">
                    {cf.label}:{" "}
                    {cf.value_payload === null || cf.value_payload === undefined
                      ? "—"
                      : String(cf.value_payload)}
                  </p>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "Academic Information" || activeTab === "Enrollment History" ? (
        <div className="space-y-4">
          {permSet.has("students.manage_enrollment") ? (
            <EnrollmentForm
              studentId={student.id}
              branches={branches}
              sessions={sessions}
              onSaved={triggerReload}
            />
          ) : null}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">
                Enrollment History ({enrollments.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {enrollments.map((enr) => (
                <div
                  key={enr.id}
                  className="border-border flex flex-wrap items-center justify-between rounded border px-3 py-2"
                >
                  <div>
                    <p className="font-medium">
                      {enr.class_name}
                      {enr.section_name ? ` (${enr.section_name})` : ""} ·{" "}
                      {enr.session_name ?? "Session"}
                    </p>
                    <p className="text-muted-foreground">
                      Branch: {enr.branch_name ?? "—"} · Roll #: {enr.roll_number ?? "Unassigned"}
                    </p>
                  </div>
                  <StudentStatus status={enr.status} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {activeTab === "Parents & Guardians" ? (
        <div className="space-y-4">
          <GuardianRelationshipManager
            studentId={student.id}
            guardians={guardians}
            onMutated={triggerReload}
          />
          {permSet.has("guardians.manage") ? (
            <GuardianForm studentId={student.id} onSaved={triggerReload} />
          ) : null}
          <SiblingSelector
            studentId={student.id}
            siblings={profileData.siblings}
            onLinked={triggerReload}
          />
        </div>
      ) : null}

      {activeTab === "Documents" ? (
        <StudentDocumentManager
          studentId={student.id}
          documents={documents}
          canManageDocs={permSet.has("students.manage_documents")}
          canVerifyDocs={permSet.has("students.verify_documents")}
          onChanged={triggerReload}
        />
      ) : null}

      {activeTab === "Admission History" ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">
              Admission & Prior Education History
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {profileData.admissions.map((adm) => (
              <div key={adm.id} className="border-border rounded border p-3">
                <p className="font-medium">
                  {adm.admission_type.replace(/_/g, " ")} —{" "}
                  {String(adm.admission_date).slice(0, 10)}
                </p>
                <p className="text-muted-foreground">
                  Class: {adm.intended_class} · Branch: {adm.branch_name ?? "—"}
                </p>
              </div>
            ))}
            {profileData.previousEducation.map((pe) => (
              <div key={pe.id} className="border-border rounded border p-3">
                <p className="font-medium">Previous School: {pe.previous_school_name}</p>
                <p className="text-muted-foreground">
                  {pe.previous_class} ({pe.previous_session})
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "Attendance" ? (
        profileData.attendanceSummary ? (
          <StudentAttendanceCalendar
            studentName={student.preferred_display_name}
            yearMonth={profileData.attendanceSummary.yearMonth}
            percentage={profileData.attendanceSummary.percentage}
            entries={profileData.attendanceSummary.calendarEntries}
          />
        ) : (
          <Card className="border-dashed">
            <CardContent className="text-muted-foreground p-6 text-xs">
              {profileData.futureModuleTabs.attendance?.reason ??
                "No daily attendance records recorded for this month yet."}
            </CardContent>
          </Card>
        )
      ) : null}

      {activeTab === "Fees" || activeTab === "Examinations" || activeTab === "Homework" ? (
        <Card className="border-dashed">
          <CardContent className="text-muted-foreground p-6 text-xs">
            {profileData.futureModuleTabs[activeTab.toLowerCase()]?.reason ??
              "Module pending future release; no fabricated data displayed."}
          </CardContent>
        </Card>
      ) : null}

      {activeTab === "Certificates" ? (
        <div className="space-y-3">
          {permSet.has("students.issue_certificate") ? (
            <Button type="button" size="sm" onClick={draftBonafideCertificate}>
              Draft Bonafide Certificate
            </Button>
          ) : null}
          {certificates.length === 0 ? (
            <Card>
              <CardContent className="text-muted-foreground p-4 text-xs">
                No certificates drafted or issued yet.
              </CardContent>
            </Card>
          ) : (
            certificates.map((cert) => (
              <CertificatePreview
                key={cert.id}
                studentId={student.id}
                certificate={cert}
                onAction={actCertificate}
              />
            ))
          )}
        </div>
      ) : null}

      {activeTab === "ID Card" ? (
        <StudentIDCardPreview
          studentId={student.id}
          studentName={student.preferred_display_name}
          admissionNumber={student.admission_number}
          classSection={
            currentPlacement
              ? `${currentPlacement.class_name}${currentPlacement.section_name ? ` - ${currentPlacement.section_name}` : ""}`
              : "Pending"
          }
          schoolName={schoolName}
          card={idCards[0] ?? null}
          onGenerate={permSet.has("students.generate_id_card") ? generateIdCard : undefined}
          onRevoke={permSet.has("students.generate_id_card") ? revokeIdCard : undefined}
        />
      ) : null}

      {activeTab === "Activity History" ? (
        <StudentTimeline
          statusHistory={profileData.statusHistory}
          enrollmentHistory={profileData.enrollmentHistory}
          auditLogs={profileData.auditLogs}
        />
      ) : null}
    </div>
  );
}
