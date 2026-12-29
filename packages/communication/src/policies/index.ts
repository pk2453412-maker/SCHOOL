export type ErpOutboxEventType =
  | "student.attendance.confirmed_absent"
  | "student.attendance.corrected"
  | "finance.invoice.issued"
  | "finance.fee.overdue"
  | "finance.payment.verified"
  | "payroll.payslip.published"
  | "exam.schedule.published"
  | "exam.result.published"
  | "lms.homework.published"
  | "lms.assignment.published"
  | "lms.feedback.published"
  | "lms.quiz.published"
  | "transport.student.boarded"
  | "transport.student.dropped"
  | "library.loan.overdue"
  | "hostel.leave.approved"
  | "employee.leave.approved"
  | "inventory.stocktake.approved"
  | "admission.confirmed";

export interface ErpTriggerSafetyCheck {
  eventType: ErpOutboxEventType;
  isAttendanceFinalized?: boolean;
  isResultPublished?: boolean;
  isPaymentVerified?: boolean;
  isAssignmentPublished?: boolean;
  isStudentWithdrawn?: boolean;
}

export function assertErpEventSafeToNotify(input: ErpTriggerSafetyCheck): void {
  if (input.isStudentWithdrawn && input.eventType !== "admission.confirmed") {
    throw new Error(
      `Withdrawn student guard blocked automated notification for ${input.eventType}.`,
    );
  }
  if (
    (input.eventType === "student.attendance.confirmed_absent" ||
      input.eventType === "student.attendance.corrected") &&
    input.isAttendanceFinalized === false
  ) {
    throw new Error(
      "Attendance alerts require finalized attendance; draft marks must not trigger parent alerts.",
    );
  }
  if (input.eventType === "exam.result.published" && input.isResultPublished === false) {
    throw new Error(
      "Unpublished examination results must never be dispatched via communication notifications.",
    );
  }
  if (input.eventType === "finance.payment.verified" && input.isPaymentVerified === false) {
    throw new Error("Unverified payment claims must never dispatch confirmed fee receipts.");
  }
  if (
    (input.eventType === "lms.homework.published" ||
      input.eventType === "lms.assignment.published" ||
      input.eventType === "lms.feedback.published" ||
      input.eventType === "lms.quiz.published") &&
    input.isAssignmentPublished === false
  ) {
    throw new Error(
      "Draft homework or assignments must not dispatch student/parent notifications.",
    );
  }
}
