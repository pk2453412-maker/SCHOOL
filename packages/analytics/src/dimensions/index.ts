export interface AnalyticsDimensionMeta {
  key: string;
  label: string;
  supportedDatasets: readonly string[];
}

export const ANALYTICS_DIMENSION_REGISTRY: readonly AnalyticsDimensionMeta[] = [
  { key: "branch", label: "School Branch", supportedDatasets: ["students", "student_enrollments", "admissions", "employees", "student_attendance", "employee_attendance", "fee_invoices", "fee_payments", "expenses", "payroll", "library_loans", "transport_allocations", "hostel_occupancy", "inventory_movements", "procurement"] },
  { key: "academic_session", label: "Academic Session", supportedDatasets: ["student_enrollments", "examination_results"] },
  { key: "financial_year", label: "Financial Year", supportedDatasets: ["financial_journals"] },
  { key: "class", label: "Class", supportedDatasets: ["students", "student_enrollments", "student_attendance", "fee_invoices", "examination_results", "subject_results", "assignments", "quiz_attempts"] },
  { key: "section", label: "Section", supportedDatasets: ["students", "student_enrollments", "student_attendance", "examination_results"] },
  { key: "department", label: "Department", supportedDatasets: ["employees", "employee_attendance", "leave_applications", "payroll", "procurement"] },
  { key: "subject", label: "Subject", supportedDatasets: ["subject_results", "assignments", "quiz_attempts"] },
  { key: "fee_category", label: "Fee Category", supportedDatasets: ["fee_invoices"] },
  { key: "payment_method", label: "Payment Method", supportedDatasets: ["fee_payments"] },
  { key: "channel", label: "Communication Channel", supportedDatasets: ["communication_delivery"] },
  { key: "workflow_category", label: "Workflow Category", supportedDatasets: ["automation_executions"] },
] as const;

export function getAnalyticsDimensionMeta(key: string): AnalyticsDimensionMeta | undefined {
  return ANALYTICS_DIMENSION_REGISTRY.find((d) => d.key === key);
}
