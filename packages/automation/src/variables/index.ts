export interface AutomationVariableDefinition {
  key: string;
  valueType: "string" | "number" | "boolean" | "datetime" | "uuid";
  description: string;
  requiredPermission?: string;
}

export const AUTOMATION_VARIABLE_REGISTRY: readonly AutomationVariableDefinition[] = [
  { key: "trigger.event_id", valueType: "string", description: "Unique domain or schedule trigger identifier" },
  { key: "trigger.occurred_at", valueType: "datetime", description: "UTC ISO timestamp when trigger occurred" },
  { key: "school.id", valueType: "uuid", description: "Tenant school identifier" },
  { key: "school.name", valueType: "string", description: "Configured school display name" },
  { key: "school.timezone", valueType: "string", description: "Authoritative school timezone (e.g. Asia/Kolkata)" },
  { key: "student.id", valueType: "uuid", description: "Student record ID", requiredPermission: "students.view" },
  { key: "student.name", valueType: "string", description: "Student preferred display name", requiredPermission: "students.view" },
  { key: "student.class_name", valueType: "string", description: "Current enrolled class", requiredPermission: "students.view" },
  { key: "student.enrollment_status", valueType: "string", description: "Enrollment lifecycle status", requiredPermission: "students.view" },
  { key: "invoice.id", valueType: "uuid", description: "Fee invoice identifier", requiredPermission: "school.fees.view" },
  { key: "invoice.outstanding_amount", valueType: "number", description: "Remaining unpaid minor/decimal amount", requiredPermission: "school.fees.view" },
  { key: "invoice.due_date", valueType: "datetime", description: "Invoice payment due date", requiredPermission: "school.fees.view" },
  { key: "invoice.reminder_already_sent", valueType: "boolean", description: "Whether reminder was previously sent for cycle", requiredPermission: "school.fees.view" },
  { key: "employee.id", valueType: "uuid", description: "Employee profile ID", requiredPermission: "employees.view" },
  { key: "employee.department", valueType: "string", description: "Employee department name", requiredPermission: "employees.view" },
  { key: "attendance.status", valueType: "string", description: "Finalized student attendance status", requiredPermission: "attendance.view" },
  { key: "attendance.is_finalized", valueType: "boolean", description: "True only when attendance session is finalized", requiredPermission: "attendance.view" },
  { key: "inventory.available_qty", valueType: "number", description: "Verified available item stock quantity", requiredPermission: "inventory.view" },
  { key: "inventory.reorder_point", valueType: "number", description: "Configured reorder point threshold", requiredPermission: "inventory.view" },
  { key: "workflow.execution_id", valueType: "uuid", description: "Current durable execution ID" },
  { key: "workflow.started_at", valueType: "datetime", description: "Execution start timestamp" },
];

const ALLOWLISTED_KEYS = new Set(AUTOMATION_VARIABLE_REGISTRY.map((v) => v.key));
const SENSITIVE_KEY_SEGMENTS = [
  "password",
  "secret",
  "token",
  "apikey",
  "salary",
  "payroll",
  "bank_account",
  "bankaccount",
  "ifsc",
  "aadhaar",
  "pan_number",
  "medical",
  "private_document",
];

export function isAllowlistedVariableKey(key: string): boolean {
  return ALLOWLISTED_KEYS.has(key);
}

export function assertNoSensitiveVariableKey(key: string): void {
  const lower = key.toLowerCase();
  for (const forbidden of SENSITIVE_KEY_SEGMENTS) {
    if (lower.includes(forbidden)) {
      throw new Error(`SECURITY_VIOLATION: Sensitive variable path "${key}" cannot be exposed to workflows.`);
    }
  }
}

export function resolveVariablePath(
  context: Record<string, unknown>,
  path: string,
  options?: { enforceAllowlist?: boolean },
): unknown {
  assertNoSensitiveVariableKey(path);
  if (options?.enforceAllowlist && !isAllowlistedVariableKey(path)) {
    throw new Error(`Disallowed workflow variable reference: "${path}".`);
  }
  const parts = path.split(".");
  let cursor: unknown = context;
  for (const part of parts) {
    if (cursor === null || cursor === undefined || typeof cursor !== "object") {
      return undefined;
    }
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
}
