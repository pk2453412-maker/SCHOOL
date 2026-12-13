import {
  REPORT_VISUALIZATION_TYPES,
  type ReportVisualizationType,
} from "@arclivo/reporting/builder/visualizations";

export interface VisualizationDescriptor {
  type: ReportVisualizationType;
  label: string;
  family: "KPI" | "CARTESIAN" | "PROPORTION" | "SPECIALIZED" | "TABULAR";
  supportsComparison: boolean;
  accessibleTableFallback: true;
}

export const BI_VISUALIZATION_DESCRIPTORS: readonly VisualizationDescriptor[] =
  REPORT_VISUALIZATION_TYPES.map((type) => {
    const label = type
      .split("_")
      .map((p) => p[0] + p.slice(1).toLowerCase())
      .join(" ");
    const family: VisualizationDescriptor["family"] =
      type.includes("KPI") ||
      type === "SPARKLINE" ||
      type === "PROGRESS_BAR" ||
      type === "GAUGE_CARD"
        ? "KPI"
        : type.includes("TABLE") || type === "COHORT_MATRIX"
          ? "TABULAR"
          : type === "DONUT_CHART" || type === "PIE_CHART" || type === "FUNNEL_CHART"
            ? "PROPORTION"
            : type === "HEATMAP" ||
                type === "RADAR_CHART" ||
                type === "SCATTER_PLOT" ||
                type === "WATERFALL_CHART"
              ? "SPECIALIZED"
              : "CARTESIAN";

    return {
      type,
      label,
      family,
      supportsComparison: family !== "PROPORTION",
      accessibleTableFallback: true,
    };
  });

export interface BiWidgetDefinition {
  widgetTypeKey: string;
  title: string;
  defaultVisualization: ReportVisualizationType;
  datasetKey: string;
  metricKey?: string;
  requiredPermissions: readonly string[];
  defaultGrid: { w: number; h: number };
}

export const BI_WIDGET_CATALOG: readonly BiWidgetDefinition[] = [
  {
    widgetTypeKey: "kpi.active_students",
    title: "Active Enrolled Students",
    defaultVisualization: "KPI_COMPARISON_CARD",
    datasetKey: "student_enrollments",
    metricKey: "students.active_count",
    requiredPermissions: ["school.analytics.students.view"],
    defaultGrid: { w: 3, h: 2 },
  },
  {
    widgetTypeKey: "kpi.new_admissions",
    title: "Confirmed New Admissions",
    defaultVisualization: "KPI_CARD",
    datasetKey: "admissions",
    metricKey: "students.new_admissions",
    requiredPermissions: ["school.analytics.students.view"],
    defaultGrid: { w: 3, h: 2 },
  },
  {
    widgetTypeKey: "kpi.student_attendance",
    title: "Weighted Student Attendance",
    defaultVisualization: "GAUGE_CARD",
    datasetKey: "student_attendance",
    metricKey: "attendance.student.present_rate",
    requiredPermissions: ["school.analytics.attendance.view"],
    defaultGrid: { w: 3, h: 2 },
  },
  {
    widgetTypeKey: "kpi.employee_attendance",
    title: "Staff Attendance Rate",
    defaultVisualization: "KPI_COMPARISON_CARD",
    datasetKey: "employee_attendance",
    metricKey: "attendance.employee.present_rate",
    requiredPermissions: ["school.analytics.attendance.view"],
    defaultGrid: { w: 3, h: 2 },
  },
  {
    widgetTypeKey: "kpi.fees_collected",
    title: "Verified Fee Collections",
    defaultVisualization: "KPI_COMPARISON_CARD",
    datasetKey: "fee_payments",
    metricKey: "finance.fees.collected",
    requiredPermissions: ["school.analytics.finance.view"],
    defaultGrid: { w: 3, h: 2 },
  },
  {
    widgetTypeKey: "kpi.fees_overdue",
    title: "Overdue Fee Receivables",
    defaultVisualization: "KPI_CARD",
    datasetKey: "fee_invoices",
    metricKey: "finance.fees.overdue",
    requiredPermissions: ["school.analytics.finance.view"],
    defaultGrid: { w: 3, h: 2 },
  },
  {
    widgetTypeKey: "kpi.net_surplus",
    title: "Recognized Ledger Surplus",
    defaultVisualization: "WATERFALL_CHART",
    datasetKey: "financial_journals",
    metricKey: "finance.net_surplus",
    requiredPermissions: ["school.analytics.finance.view"],
    defaultGrid: { w: 6, h: 3 },
  },
  {
    widgetTypeKey: "kpi.payroll_payable",
    title: "Payroll Net Payable",
    defaultVisualization: "KPI_CARD",
    datasetKey: "payroll",
    metricKey: "payroll.net_payable",
    requiredPermissions: ["school.analytics.payroll.view"],
    defaultGrid: { w: 4, h: 2 },
  },
  {
    widgetTypeKey: "chart.attendance_trend",
    title: "Student Attendance Trend",
    defaultVisualization: "LINE_CHART",
    datasetKey: "student_attendance",
    metricKey: "attendance.student.present_rate",
    requiredPermissions: ["school.analytics.attendance.view"],
    defaultGrid: { w: 6, h: 3 },
  },
  {
    widgetTypeKey: "chart.fee_collection_by_mode",
    title: "Collections by Payment Mode",
    defaultVisualization: "DONUT_CHART",
    datasetKey: "fee_payments",
    metricKey: "finance.fees.collected",
    requiredPermissions: ["school.analytics.finance.view"],
    defaultGrid: { w: 4, h: 3 },
  },
  {
    widgetTypeKey: "chart.admissions_funnel",
    title: "Admissions Funnel Conversion",
    defaultVisualization: "FUNNEL_CHART",
    datasetKey: "admissions",
    metricKey: "admissions.conversion_rate",
    requiredPermissions: ["school.analytics.students.view"],
    defaultGrid: { w: 6, h: 3 },
  },
  {
    widgetTypeKey: "chart.exam_pass_rate",
    title: "Published Exam Pass Rate",
    defaultVisualization: "BAR_CHART",
    datasetKey: "examination_results",
    metricKey: "exams.pass_rate",
    requiredPermissions: ["school.analytics.academics.view"],
    defaultGrid: { w: 6, h: 3 },
  },
  {
    widgetTypeKey: "chart.subject_mastery",
    title: "Subject Mastery Radar",
    defaultVisualization: "RADAR_CHART",
    datasetKey: "subject_results",
    metricKey: "exams.average_percentage",
    requiredPermissions: ["school.analytics.academics.view"],
    defaultGrid: { w: 6, h: 3 },
  },
  {
    widgetTypeKey: "chart.lms_engagement",
    title: "LMS Assignment Submissions",
    defaultVisualization: "PROGRESS_BAR",
    datasetKey: "assignments",
    metricKey: "lms.assignment_submission_rate",
    requiredPermissions: ["school.analytics.academics.view"],
    defaultGrid: { w: 6, h: 3 },
  },
  {
    widgetTypeKey: "chart.library_circulation",
    title: "Library Loans & Overdues",
    defaultVisualization: "BAR_CHART",
    datasetKey: "library_loans",
    metricKey: "library.active_loans",
    requiredPermissions: ["school.analytics.operations.view"],
    defaultGrid: { w: 4, h: 3 },
  },
  {
    widgetTypeKey: "chart.transport_utilization",
    title: "Transport Route Utilization",
    defaultVisualization: "HORIZONTAL_BAR_CHART",
    datasetKey: "transport_allocations",
    metricKey: "transport.capacity_utilization",
    requiredPermissions: ["school.analytics.operations.view"],
    defaultGrid: { w: 6, h: 3 },
  },
  {
    widgetTypeKey: "chart.hostel_occupancy",
    title: "Hostel Occupancy Overview",
    defaultVisualization: "STACKED_BAR_CHART",
    datasetKey: "hostel_occupancy",
    metricKey: "hostel.occupancy_rate",
    requiredPermissions: ["school.analytics.operations.view"],
    defaultGrid: { w: 6, h: 3 },
  },
  {
    widgetTypeKey: "chart.inventory_health",
    title: "Warehouse Stock Balance",
    defaultVisualization: "DATA_TABLE",
    datasetKey: "inventory_movements",
    requiredPermissions: ["school.analytics.operations.view"],
    defaultGrid: { w: 6, h: 3 },
  },
  {
    widgetTypeKey: "chart.communication_delivery",
    title: "Communication Verified Delivery",
    defaultVisualization: "BAR_CHART",
    datasetKey: "communication_delivery",
    metricKey: "communication.delivery_rate",
    requiredPermissions: ["school.analytics.view"],
    defaultGrid: { w: 6, h: 3 },
  },
  {
    widgetTypeKey: "chart.automation_runs",
    title: "Workflow Automation Health",
    defaultVisualization: "STACKED_BAR_CHART",
    datasetKey: "automation_executions",
    metricKey: "automation.success_rate",
    requiredPermissions: ["school.analytics.view"],
    defaultGrid: { w: 6, h: 3 },
  },
] as const;
