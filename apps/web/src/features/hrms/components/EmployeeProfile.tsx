"use client";

import { useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { WorkingHoursSummary } from "@/features/attendance/EmployeeAttendanceComponents";
import { LeaveBalanceCard } from "@/features/attendance/LeaveManagementComponents";
import { EmployeeAvatar, EmployeeStatus } from "./EmployeeStatus";

const PROFILE_TABS = [
  "Overview",
  "Personal Information",
  "Employment Details",
  "Department & Branch",
  "Qualifications",
  "Previous Experience",
  "Documents",
  "Contracts",
  "Teaching Assignments",
  "Attendance",
  "Leave",
  "Compensation",
  "Payroll",
  "Performance",
  "Training",
  "ID Card",
  "Certificates",
  "Activity History",
] as const;

export type EmployeeProfileTab = (typeof PROFILE_TABS)[number];

export interface EmployeeProfilePayload {
  employee: {
    id: string;
    employee_code: string;
    display_name: string;
    category_key: string;
    is_teacher: boolean;
    employment_type: string;
    joining_date: string;
    status: string;
    branch_name: string | null;
    department_name: string | null;
    designation_name: string | null;
    official_email: string | null;
    personal_phone: string | null;
  };
  teacherProfile: Record<string, unknown> | null;
  teacherAssignments: Array<Record<string, unknown>>;
  addresses: Array<Record<string, unknown>>;
  emergencyContacts: Array<Record<string, unknown>>;
  employmentRecords: Array<Record<string, unknown>>;
  contracts: Array<Record<string, unknown>>;
  qualifications: Array<Record<string, unknown>>;
  experiences: Array<Record<string, unknown>>;
  documents: Array<Record<string, unknown>>;
  accountLink: Record<string, unknown> | null;
  statusHistory: Array<Record<string, unknown>>;
  reportingManagers: Array<Record<string, unknown>>;
  onboardingTasks: Array<Record<string, unknown>>;
  compensations: Array<Record<string, unknown>> | null;
  bankDetails: Record<string, unknown> | null;
  performanceReviews: Array<Record<string, unknown>> | null;
  trainings: Array<Record<string, unknown>>;
  transfers: Array<Record<string, unknown>>;
  idCards: Array<Record<string, unknown>>;
  certificates: Array<Record<string, unknown>>;
  moduleStates: {
    attendance: { status: string; reason: string };
    leave: { status: string; reason: string };
    payroll: { status: string; reason: string };
  };
  liveAttendance?: {
    scheduledMinutes: number;
    workedMinutes: number;
    breakMinutes: number;
    lateMinutes: number;
    earlyDepartureMinutes: number;
    approvedOvertimeMinutes: number;
  } | null;
  liveLeaveBalances?: Array<{
    id: string;
    leaveType: { code: string; name: string; isPaid: boolean };
    availableHundredths: number;
    usedHundredths: number;
    pendingReservedHundredths: number;
    accruedHundredths: number;
  }> | null;
}

export function EmployeeProfile({ data }: { data: EmployeeProfilePayload }) {
  const [activeTab, setActiveTab] = useState<EmployeeProfileTab>("Overview");
  const { employee } = data;

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-5">
          <div className="flex items-center gap-3.5">
            <EmployeeAvatar displayName={employee.display_name} size="lg" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-foreground">{employee.display_name}</h2>
                <EmployeeStatus status={employee.status} />
              </div>
              <p className="text-xs text-muted-foreground">
                {employee.employee_code} · {employee.designation_name ?? employee.category_key} ·{" "}
                {employee.department_name ?? "General"} · {employee.branch_name ?? "Main Campus"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="outline">Joined {employee.joining_date}</Badge>
            <Badge variant="outline">{employee.employment_type}</Badge>
            {employee.is_teacher ? <Badge variant="secondary">Teaching Faculty</Badge> : null}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-1.5 border-b border-border pb-2" role="tablist" aria-label="Employee profile tabs">
        {PROFILE_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium ${
              activeTab === tab
                ? "bg-indigo-600 text-white"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">{activeTab}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {activeTab === "Overview" ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-border p-3">
                <p className="text-muted-foreground">Official Email</p>
                <p className="font-medium">{employee.official_email ?? "Not recorded"}</p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-muted-foreground">Reporting Manager</p>
                <p className="font-medium">
                  {String(data.reportingManagers[0]?.manager_name ?? "Unassigned")}
                </p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-muted-foreground">ERP Account Status</p>
                <p className="font-medium">{String(data.accountLink?.status ?? "NO_ACCOUNT")}</p>
              </div>
            </div>
          ) : null}

          {activeTab === "Personal Information" ? (
            <div className="space-y-2">
              <p>Emergency Contacts: {data.emergencyContacts.length}</p>
              {data.addresses.length === 0 ? (
                <p className="text-muted-foreground">Residential address hidden unless sensitive view permission is granted or recorded.</p>
              ) : (
                data.addresses.map((a, idx) => (
                  <p key={idx}>{String(a.line_1)}, {String(a.city)} — {String(a.postal_code)}</p>
                ))
              )}
            </div>
          ) : null}

          {activeTab === "Employment Details" ? (
            <div className="space-y-2">
              {data.employmentRecords.map((er, i) => (
                <div key={i} className="rounded-md border border-border p-2.5">
                  Type: {String(er.employment_type)} · Joined: {String(er.joining_date)} · Probation: {String(er.probation_period_months)} mos
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === "Department & Branch" ? (
            <p>Branch: {employee.branch_name ?? "Main"} · Department: {employee.department_name ?? "Unassigned"} · Transfers recorded: {data.transfers.length}</p>
          ) : null}

          {activeTab === "Qualifications" ? (
            <div className="space-y-2">
              {data.qualifications.length === 0 ? <p className="text-muted-foreground">No qualifications uploaded.</p> : data.qualifications.map((q, i) => (
                <div key={i} className="rounded-md border border-border p-2.5">{String(q.qualification)} — {String(q.institution)} ({String(q.completion_year)})</div>
              ))}
            </div>
          ) : null}

          {activeTab === "Previous Experience" ? (
            <div className="space-y-2">
              {data.experiences.length === 0 ? <p className="text-muted-foreground">No prior employment history added.</p> : data.experiences.map((ex, i) => (
                <div key={i} className="rounded-md border border-border p-2.5">{String(ex.designation)} at {String(ex.organization_name)}</div>
              ))}
            </div>
          ) : null}

          {activeTab === "Documents" ? (
            <div className="space-y-2">
              {data.documents.map((doc) => (
                <div key={String(doc.id)} className="flex items-center justify-between rounded-md border border-border p-2.5">
                  <span>{String(doc.title)} ({String(doc.category)})</span>
                  <Badge variant="outline">{String(doc.verification_status)}</Badge>
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === "Contracts" ? (
            <div className="space-y-2">
              {data.contracts.map((c) => (
                <div key={String(c.id)} className="flex items-center justify-between rounded-md border border-border p-2.5">
                  <span>{String(c.contract_number)} ({String(c.start_date)} → {String(c.end_date ?? "Indefinite")})</span>
                  <Badge variant="outline">{String(c.status)}</Badge>
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === "Teaching Assignments" ? (
            <div className="space-y-2">
              {!employee.is_teacher ? (
                <p className="text-muted-foreground">Teaching assignment records apply only to Teaching Staff.</p>
              ) : data.teacherAssignments.length === 0 ? (
                <p className="text-muted-foreground">Pending Phase 19 timetable and class allocations.</p>
              ) : (
                data.teacherAssignments.map((a, i) => (
                  <div key={i} className="rounded-md border border-border p-2.5">
                    {String(a.class_name)} {a.section_name ? `(${String(a.section_name)})` : ""} — {String(a.subject_name ?? a.assignment_type)} · {String(a.status)}
                  </div>
                ))
              )}
            </div>
          ) : null}

          {activeTab === "Attendance" ? (
            data.liveAttendance ? (
              <WorkingHoursSummary {...data.liveAttendance} />
            ) : (
              <InlineAlert message={data.moduleStates.attendance.reason} />
            )
          ) : null}

          {activeTab === "Leave" ? (
            data.liveLeaveBalances && data.liveLeaveBalances.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.liveLeaveBalances.map((b) => (
                  <LeaveBalanceCard
                    key={b.id}
                    leaveTypeCode={b.leaveType.code}
                    leaveTypeName={b.leaveType.name}
                    isPaid={b.leaveType.isPaid}
                    availableHundredths={b.availableHundredths}
                    usedHundredths={b.usedHundredths}
                    pendingReservedHundredths={b.pendingReservedHundredths}
                    accruedHundredths={b.accruedHundredths}
                  />
                ))}
              </div>
            ) : (
              <InlineAlert message={data.moduleStates.leave.reason} />
            )
          ) : null}

          {activeTab === "Compensation" ? (
            data.compensations === null ? (
              <InlineAlert variant="destructive" message="Restricted: Requires hr.compensation.view permission." />
            ) : (
              <div className="space-y-2">
                <p className="text-muted-foreground">Configured salary estimates only (minor units). Bank details displayed masked separately.</p>
                {data.compensations.map((c) => (
                  <div key={String(c.id)} className="rounded-md border border-border p-2.5">
                    Effective {String(c.effective_from)}: Net Estimate {String(c.currency)} {String(c.estimated_net_minor)} minor units ({String(c.status)})
                  </div>
                ))}
              </div>
            )
          ) : null}

          {activeTab === "Payroll" ? (
            <InlineAlert message={data.moduleStates.payroll.reason} />
          ) : null}

          {activeTab === "Performance" ? (
            data.performanceReviews === null ? (
              <InlineAlert variant="destructive" message="Restricted: Requires hr.performance.view permission." />
            ) : (
              <div className="space-y-2">
                {data.performanceReviews.map((pr) => (
                  <div key={String(pr.id)} className="rounded-md border border-border p-2.5">
                    {String(pr.review_period_label)} · Rating: {String(pr.overall_rating ?? "—")} · {String(pr.status)}
                  </div>
                ))}
              </div>
            )
          ) : null}

          {activeTab === "Training" ? (
            <div className="space-y-2">
              {data.trainings.map((tr) => (
                <div key={String(tr.id)} className="rounded-md border border-border p-2.5">
                  {String(tr.title)} ({String(tr.category)}) — {String(tr.completion_status)}
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === "ID Card" ? (
            <div className="space-y-2">
              {data.idCards.map((idCard) => (
                <div key={String(idCard.id)} className="rounded-md border border-border p-2.5">
                  Card #{String(idCard.card_number)} · QR: {String(idCard.qr_reference_code)} · {String(idCard.status)}
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === "Certificates" ? (
            <div className="space-y-2">
              {data.certificates.map((cert) => (
                <div key={String(cert.id)} className="rounded-md border border-border p-2.5">
                  {String(cert.certificate_number)} — {String(cert.certificate_type)} ({String(cert.status)})
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === "Activity History" ? (
            <div className="space-y-2">
              {data.statusHistory.map((h) => (
                <div key={String(h.id)} className="rounded-md border border-border p-2.5">
                  {String(h.from_status ?? "INIT")} → {String(h.to_status)} ({String(h.effective_date)}): {String(h.reason)}
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
