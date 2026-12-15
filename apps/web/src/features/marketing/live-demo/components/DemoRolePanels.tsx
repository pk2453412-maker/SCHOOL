"use client";

import { useState } from "react";
import {
  Ban,
  CheckCircle2,
  Lock,
  MailWarning,
} from "lucide-react";
import { cn } from "@arclivo/ui";
import {
  formatPaiseToInr,
  getVisibleExamResultsForSession,
  getVisibleStudentsForSession,
} from "../engine/demo-sandbox-engine";
import type {
  DemoAttendanceStatus,
  DemoSessionSnapshot,
  ExternalSideEffectKind,
} from "../types/demo-types";

export function DemoRolePanels({
  session,
  onMarkAttendance,
  onCreateHomework,
  onConvertAdmission,
  onRecordFeeSandbox,
  onSelectParentChild,
  onSubmitStaffLeave,
  onToggleEmployeeCheckIn,
  onAttemptBlockedExternal,
  onAttemptUnauthorizedClassAttendance,
}: {
  session: DemoSessionSnapshot;
  onMarkAttendance: (studentId: string, status: DemoAttendanceStatus) => void;
  onCreateHomework: (input: { classId: string; subject: string; title: string; dueDate: string }) => void;
  onConvertAdmission: (applicationId: string) => void;
  onRecordFeeSandbox: (invoiceId: string) => void;
  onSelectParentChild: (studentId: string) => void;
  onSubmitStaffLeave: (days: number, reason: string) => void;
  onToggleEmployeeCheckIn: () => void;
  onAttemptBlockedExternal: (kind: ExternalSideEffectKind) => void;
  onAttemptUnauthorizedClassAttendance: () => void;
}) {
  const [hwTitle, setHwTitle] = useState("");
  const [hwClassId, setHwClassId] = useState("cls-8a");
  const [hwSubject, setHwSubject] = useState("Science");
  const [leaveDays, setLeaveDays] = useState(1);
  const [leaveReason, setLeaveReason] = useState("Medical appointment");

  const visibleStudents = getVisibleStudentsForSession(session);
  const visibleResults = getVisibleExamResultsForSession(session);

  if (session.activeRole === "ADMIN") {
    const unmarkedCount = session.students.filter((s) => s.todayAttendance === "UNMARKED").length;
    const paidInvoices = session.feeInvoices.filter((i) => i.status === "PAID").length;

    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-4">
            <p className="font-mono text-[10px] uppercase text-[#565D69]">Enrolled Directory</p>
            <p className="mt-1 marketing-font-display text-2xl font-semibold text-[#161B22]">
              {session.students.length} Synthetic Profiles
            </p>
            <p className="mt-1 text-xs text-[#565D69]">Across Grades 6-A, 8-A, 9-B</p>
          </div>
          <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-4">
            <p className="font-mono text-[10px] uppercase text-[#565D69]">Attendance Hygiene</p>
            <p className="mt-1 marketing-font-display text-2xl font-semibold text-[#161B22]">
              {unmarkedCount} Unmarked
            </p>
            <p className="mt-1 text-xs text-[#565D69]">Explicit status never defaults to absent</p>
          </div>
          <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-4">
            <p className="font-mono text-[10px] uppercase text-[#565D69]">Fee Invoices</p>
            <p className="mt-1 marketing-font-display text-2xl font-semibold text-[#161B22]">
              {paidInvoices} / {session.feeInvoices.length} Settled
            </p>
            <p className="mt-1 text-xs text-[#565D69]">Minor-unit ledger (paise)</p>
          </div>
          <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-4">
            <p className="font-mono text-[10px] uppercase text-[#565D69]">Tenant Configuration</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[#161B22]">
              <Lock className="size-4 text-[#3156D8]" aria-hidden="true" />
              Read-Only Settings
            </p>
            <p className="mt-1 text-xs text-[#565D69]">Billing &amp; DNS edits locked in demo</p>
          </div>
        </div>

        {/* Admissions Conversion Sandbox */}
        <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCDCD5] pb-3">
            <div>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3156D8]">
                Admissions Desk · Convert Dossier Sandbox
              </span>
              <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
                Pending Applicant Review
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onAttemptBlockedExternal("SEND_SMS")}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#161B22] hover:border-[#B45309]"
            >
              <MailWarning className="size-3.5 text-[#B45309]" aria-hidden="true" />
              Test SMS Trigger (Verify Blocked)
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {session.admissions.map((app) => (
              <div
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#161B22]">{app.applicantName}</p>
                  <p className="text-[#565D69]">
                    {app.targetClassName} · Guardian: {app.guardianName}
                  </p>
                  <p className="font-mono text-[10px] text-[#565D69]">{app.guardianContact}</p>
                </div>
                {app.status === "CONVERTED" ? (
                  <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#BCE6CB] bg-[#ECFDF3] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#0F3B24]">
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    CONVERTED IN SESSION
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onConvertAdmission(app.id)}
                    className="cursor-pointer rounded-[3px] bg-[#3156D8] px-3 py-1.5 font-semibold text-white hover:bg-[#2746B9]"
                  >
                    Convert to Student
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Directory & Attendance Quick View */}
        <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-3">
          <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
            Student Directory &amp; Morning Attendance
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#DCDCD5] font-mono text-[10px] uppercase text-[#565D69]">
                  <th className="py-2 pr-3">Admission No</th>
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Class</th>
                  <th className="py-2 pr-3">Guardian</th>
                  <th className="py-2 pr-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCDCD5]">
                {visibleStudents.map((stu) => (
                  <tr key={stu.id}>
                    <td className="py-2.5 pr-3 font-mono text-[#565D69]">{stu.admissionNo}</td>
                    <td className="py-2.5 pr-3 font-semibold text-[#161B22]">{stu.name}</td>
                    <td className="py-2.5 pr-3 text-[#565D69]">{stu.className}</td>
                    <td className="py-2.5 pr-3 text-[#565D69]">{stu.guardianName}</td>
                    <td className="py-2.5 pr-3">
                      <select
                        aria-label={`Attendance for ${stu.name}`}
                        value={stu.todayAttendance}
                        onChange={(e) =>
                          onMarkAttendance(stu.id, e.target.value as DemoAttendanceStatus)
                        }
                        className="rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2 py-1 text-xs text-[#161B22]"
                      >
                        <option value="PRESENT">PRESENT</option>
                        <option value="ABSENT">ABSENT</option>
                        <option value="LATE">LATE</option>
                        <option value="LEAVE">LEAVE</option>
                        <option value="UNMARKED">UNMARKED</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (session.activeRole === "PRINCIPAL") {
    const classNames = ["Grade 6-A", "Grade 8-A", "Grade 9-B"];
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-3">
          {classNames.map((cls) => {
            const roster = session.students.filter((s) => s.className === cls);
            const avgAttend =
              roster.length > 0
                ? Math.round(roster.reduce((sum, r) => sum + r.attendancePercent, 0) / roster.length)
                : 0;
            return (
              <div key={cls} className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-2">
                <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
                  Cohort Summary
                </span>
                <h3 className="marketing-font-display text-lg font-semibold text-[#161B22]">{cls}</h3>
                <p className="text-xs text-[#565D69]">
                  {roster.length} sample learners · {avgAttend}% term attendance average
                </p>
                <p className="text-[11px] font-mono text-[#161B22]">
                  Unmarked today: {roster.filter((r) => r.todayAttendance === "UNMARKED").length}
                </p>
              </div>
            );
          })}
        </div>

        <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
              Faculty &amp; Exam Moderation Overview
            </h3>
            <button
              type="button"
              onClick={() => onAttemptBlockedExternal("PUBLISH_WEBSITE")}
              className="cursor-pointer rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#161B22] hover:border-[#B45309]"
            >
              Test Live Domain Publish (Verify Blocked)
            </button>
          </div>
          <p className="text-xs text-[#565D69]">
            Dr. Arvind Deshmukh sees cohort summaries, pending exam locks ({session.examResults.filter((r) => !r.published).length} draft scores awaiting academic sign-off), and faculty loads — with tenant infrastructure strictly sealed.
          </p>
        </div>
      </div>
    );
  }

  if (session.activeRole === "TEACHER") {
    const teacherTimetable = session.timetable.filter((slot) =>
      session.teacherAssignedClassIds.includes(slot.classId),
    );
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#DCDCD5] bg-white p-4 text-xs">
          <div>
            <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
              Allocated Class Scope Only: Grade 8-A &amp; Grade 9-B
            </span>
            <p className="mt-1 text-[#565D69]">
              Grade 6-A learners are intentionally omitted and blocked at policy level.
            </p>
          </div>
          <button
            type="button"
            onClick={onAttemptUnauthorizedClassAttendance}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-[3px] border border-[#B91C1C]/40 bg-[#FEF2F2] px-3 py-1.5 font-semibold text-[#991B1B]"
          >
            <Ban className="size-3.5" aria-hidden="true" />
            Attempt Edit on Grade 6-A (Verify Denied)
          </button>
        </div>

        {/* Assigned Students Attendance */}
        <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-3">
          <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
            Assigned Class Registers (Grades 8-A &amp; 9-B)
          </h3>
          <div className="divide-y divide-[#DCDCD5]">
            {visibleStudents.map((stu) => (
              <div key={stu.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div>
                  <span className="font-semibold text-[#161B22]">{stu.name}</span>{" "}
                  <span className="text-[#565D69]">({stu.className})</span>
                </div>
                <select
                  aria-label={`Teacher attendance mark for ${stu.name}`}
                  value={stu.todayAttendance}
                  onChange={(e) =>
                    onMarkAttendance(stu.id, e.target.value as DemoAttendanceStatus)
                  }
                  className="rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-1 text-xs"
                >
                  <option value="PRESENT">PRESENT</option>
                  <option value="ABSENT">ABSENT</option>
                  <option value="LATE">LATE</option>
                  <option value="UNMARKED">UNMARKED</option>
                </select>
              </div>
            ))}
          </div>
        </div>

        {/* Homework Creator */}
        <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-4">
          <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
            Assign Homework (Temporary Visitor Session)
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!hwTitle.trim()) return;
              onCreateHomework({
                classId: hwClassId,
                subject: hwSubject,
                title: hwTitle,
                dueDate: "2026-12-23",
              });
              setHwTitle("");
            }}
            className="grid gap-3 sm:grid-cols-4"
          >
            <select
              aria-label="Homework target class"
              value={hwClassId}
              onChange={(e) => setHwClassId(e.target.value)}
              className="rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2 text-xs"
            >
              <option value="cls-8a">Grade 8-A</option>
              <option value="cls-9b">Grade 9-B</option>
            </select>
            <input
              type="text"
              aria-label="Homework subject"
              value={hwSubject}
              onChange={(e) => setHwSubject(e.target.value)}
              placeholder="Subject"
              className="rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2 text-xs"
            />
            <input
              type="text"
              aria-label="Homework assignment title"
              value={hwTitle}
              onChange={(e) => setHwTitle(e.target.value)}
              placeholder="e.g., Wave Optics Summary Sheet"
              className="rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-2 text-xs"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-[3px] bg-[#3156D8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2746B9]"
            >
              Post Homework
            </button>
          </form>

          <div className="grid gap-2 sm:grid-cols-2">
            {teacherTimetable.map((slot) => (
              <div key={slot.id} className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3 text-xs">
                <p className="font-mono text-[10px] text-[#3156D8]">
                  {slot.timeRange} · {slot.className}
                </p>
                <p className="font-semibold text-[#161B22]">{slot.subject}</p>
                <p className="text-[#565D69]">{slot.room}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (session.activeRole === "STUDENT") {
    const aarav = visibleStudents[0];
    const studentHomework = session.homework.filter((h) => h.classId === "cls-8a");
    const studentTimetable = session.timetable.filter((t) => t.classId === "cls-8a");
    return (
      <div className="space-y-6">
        <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
              Learner Portal · {aarav?.admissionNo}
            </span>
            <h3 className="marketing-font-display text-lg font-semibold text-[#161B22]">
              {aarav?.name} ({aarav?.className})
            </h3>
            <p className="text-xs text-[#565D69]">
              Today’s status: <strong>{aarav?.todayAttendance}</strong> · Term Attendance: {aarav?.attendancePercent}%
            </p>
          </div>
          <span className="rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 font-mono text-[11px] text-[#161B22]">
            Classmate &amp; unpublished draft marks strictly excluded
          </span>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-3">
            <h4 className="marketing-font-display text-base font-semibold text-[#161B22]">
              Today’s Timetable &amp; Homework
            </h4>
            {studentTimetable.map((slot) => (
              <div key={slot.id} className="rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-2.5 text-xs">
                <p className="font-mono text-[10px] text-[#3156D8]">{slot.timeRange} · {slot.room}</p>
                <p className="font-semibold text-[#161B22]">{slot.subject}</p>
              </div>
            ))}
            <div className="border-t border-[#DCDCD5] pt-3 space-y-2">
              {studentHomework.map((hw) => (
                <div key={hw.id} className="rounded-[3px] border border-[#DCDCD5] p-2.5 text-xs">
                  <p className="font-semibold text-[#161B22]">{hw.title}</p>
                  <p className="text-[#565D69]">{hw.subject} · Due {hw.dueDate}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-3">
            <h4 className="marketing-font-display text-base font-semibold text-[#161B22]">
              Published Assessment Results
            </h4>
            {visibleResults.map((res) => (
              <div key={res.id} className="flex items-center justify-between rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3 text-xs">
                <div>
                  <p className="font-semibold text-[#161B22]">{res.subject}</p>
                  <p className="text-[#565D69]">{res.examTitle}</p>
                </div>
                <span className="font-mono font-semibold text-[#3156D8]">
                  {res.marksObtained}/{res.maxMarks} ({res.grade})
                </span>
              </div>
            ))}
            <p className="text-[11px] text-[#565D69]">
              Unpublished moderation drafts (e.g., upcoming Term-End Draft) stay hidden automatically until school exam officers publish.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (session.activeRole === "PARENT") {
    const selectedChild =
      visibleStudents.find((s) => s.id === session.activeParentChildId) ?? visibleStudents[0]!;
    const childInvoices = session.feeInvoices.filter((i) => i.studentId === selectedChild.id);

    return (
      <div className="space-y-6">
        <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-3">
          <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
            Verified Guardian Scope · Choose Linked Child
          </span>
          <div className="flex flex-wrap gap-2">
            {visibleStudents.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => onSelectParentChild(child.id)}
                className={cn(
                  "cursor-pointer rounded-[3px] border px-3.5 py-2 text-xs font-semibold transition-colors",
                  selectedChild.id === child.id
                    ? "border-[#161B22] bg-[#161B22] text-white"
                    : "border-[#DCDCD5] bg-[#F5F3EE] text-[#161B22] hover:border-[#3156D8]",
                )}
              >
                {child.name} · {child.className}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-3">
            <h4 className="marketing-font-display text-base font-semibold text-[#161B22]">
              {selectedChild.name} · Attendance &amp; Published Scores
            </h4>
            <p className="text-xs text-[#565D69]">
              Today’s Register: <strong>{selectedChild.todayAttendance}</strong> · Attendance Rate:{" "}
              <strong>{selectedChild.attendancePercent}%</strong>
            </p>
            {visibleResults.map((res) => (
              <div key={res.id} className="flex items-center justify-between rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3 text-xs">
                <span>{res.subject} ({res.examTitle})</span>
                <span className="font-mono font-semibold text-[#3156D8]">
                  {res.marksObtained}/{res.maxMarks}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="marketing-font-display text-base font-semibold text-[#161B22]">
                Fee Statements (Illustrative)
              </h4>
              <button
                type="button"
                onClick={() => onAttemptBlockedExternal("PAYMENT_GATEWAY")}
                className="cursor-pointer rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2.5 py-1 text-[11px] font-medium text-[#161B22] hover:border-[#B45309]"
              >
                Test Online Payment (Disabled)
              </button>
            </div>
            {childInvoices.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-3 text-xs">
                <div>
                  <p className="font-semibold text-[#161B22]">{inv.termLabel}</p>
                  <p className="font-mono text-[10px] text-[#565D69]">
                    {inv.invoiceNo} {inv.receiptNo ? `· Receipt ${inv.receiptNo}` : ""}
                  </p>
                </div>
                <span className="font-mono font-semibold text-[#161B22]">
                  {formatPaiseToInr(inv.amountPaise)} · {inv.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (session.activeRole === "ACCOUNTANT") {
    return (
      <div className="space-y-6">
        <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
                Accounts &amp; Fee Ledger (Synthetic Illustrations)
              </span>
              <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
                Fictional Student Invoices &amp; Receipt Sandbox
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onAttemptBlockedExternal("PAYMENT_GATEWAY")}
              className="cursor-pointer rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#161B22] hover:border-[#B45309]"
            >
              Verify Payment Gateway Blocked
            </button>
          </div>

          <div className="divide-y divide-[#DCDCD5]">
            {session.feeInvoices.map((inv) => (
              <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <div>
                  <p className="font-semibold text-[#161B22]">
                    {inv.studentName} · {inv.termLabel}
                  </p>
                  <p className="font-mono text-[11px] text-[#565D69]">
                    {inv.invoiceNo} · Amount: {formatPaiseToInr(inv.amountPaise)}
                    {inv.receiptNo ? ` · Issued Receipt: ${inv.receiptNo}` : ""}
                  </p>
                </div>
                {inv.status === "PAID" ? (
                  <span className="rounded-[2px] border border-[#BCE6CB] bg-[#ECFDF3] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#0F3B24]">
                    PAID (SANDBOX RECEIPT)
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRecordFeeSandbox(inv.id)}
                    className="cursor-pointer rounded-[3px] bg-[#3156D8] px-3 py-1.5 font-semibold text-white hover:bg-[#2746B9]"
                  >
                    Generate Sandbox Receipt
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // EMPLOYEE
  return (
    <div className="space-y-6">
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-mono text-[10px] font-semibold uppercase text-[#3156D8]">
                Employee Self-Service · Mr. Suresh Menon
              </span>
              <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
                Daily Check-In &amp; Leave Request Preview
              </h3>
            </div>
            <button
              type="button"
              onClick={onToggleEmployeeCheckIn}
              className={cn(
                "cursor-pointer rounded-[3px] px-3 py-1.5 text-xs font-semibold",
                session.employeeCheckedIn
                  ? "border border-[#BCE6CB] bg-[#ECFDF3] text-[#0F3B24]"
                  : "bg-[#3156D8] text-white",
              )}
            >
              {session.employeeCheckedIn ? "Checked In (Demo)" : "Record Morning Check-In"}
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitStaffLeave(leaveDays, leaveReason);
            }}
            className="space-y-2.5 border-t border-[#DCDCD5] pt-3"
          >
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs">
                Days
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={leaveDays}
                  onChange={(e) => setLeaveDays(Number(e.target.value) || 1)}
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2 py-1.5 text-xs"
                />
              </label>
              <label className="col-span-2 text-xs">
                Reason
                <input
                  type="text"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  className="mt-1 w-full rounded-[3px] border border-[#DCDCD5] bg-[#F5F3EE] px-2 py-1.5 text-xs"
                />
              </label>
            </div>
            <button
              type="submit"
              className="cursor-pointer rounded-[3px] border border-[#161B22] bg-[#161B22] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Submit Leave Preview
            </button>
          </form>

          <div className="space-y-1.5 text-xs">
            {session.leaveRequests.map((lv) => (
              <div key={lv.id} className="flex justify-between rounded-[3px] border border-[#DCDCD5] bg-[#FAF9F5] p-2.5">
                <span>{lv.days} day(s) — {lv.reason}</span>
                <span className="font-mono text-[10px] font-semibold text-[#3156D8]">{lv.status}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[4px] border border-[#DCDCD5] bg-white p-5 space-y-3">
          <span className="font-mono text-[10px] font-semibold uppercase text-[#0F766E]">
            Private Payroll Statement Preview
          </span>
          <h3 className="marketing-font-display text-base font-semibold text-[#161B22]">
            Illustrative Monthly Payslip (Synthetic)
          </h3>
          <dl className="divide-y divide-[#DCDCD5] text-xs">
            <div className="flex justify-between py-2">
              <dt className="text-[#565D69]">Basic Pay &amp; Academic Allowance</dt>
              <dd className="font-mono font-semibold text-[#161B22]">₹48,500 (Illustrative)</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-[#565D69]">Provident &amp; Statutory Deductions</dt>
              <dd className="font-mono text-[#565D69]">₹3,800 (Illustrative)</dd>
            </div>
            <div className="flex justify-between py-2 font-semibold text-[#161B22]">
              <dt>Sample Net Disbursement</dt>
              <dd className="font-mono text-[#3156D8]">₹44,700 (No live transfer)</dd>
            </div>
          </dl>
          <p className="text-[11px] text-[#565D69]">
            Employee portals never view student academic records, peer salaries, or payment disbursements.
          </p>
        </div>
      </div>
    </div>
  );
}
