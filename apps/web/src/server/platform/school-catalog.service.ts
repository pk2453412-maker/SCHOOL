import "server-only";
import { z } from "zod";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { isSchoolDemoWorkspace } from "./school-demo-environment";
import { companyTransaction, hasCompanyPermission } from "./company-access";
import { PlatformReportingError } from "./platform-reporting.service";

export const schoolCatalogStatuses = ["DRAFT", "PENDING", "TRIAL", "ACTIVE", "SUSPENDED", "INACTIVE", "ARCHIVED"] as const;
const term = z.string().trim().max(120).optional();
const date = z.iso.date().refine((value) => value >= "1900-01-01").optional();
const filterSchema = z.object({
  demo: z.literal("only").optional(),
  ids: z.string().max(1849).transform((value) => value.split(",")).pipe(z.array(z.uuid()).min(1).max(50)).optional(),
  q: term, status: z.enum(schoolCatalogStatuses).optional(),
  state: term, district: term, city: term, board: term, plan: term,
  type: z.enum(["PUBLIC", "PRIVATE", "CHARTER", "INTERNATIONAL", "OTHER"]).optional(),
  subscription: z.enum(["TRIALING", "PENDING_PAYMENT", "ACTIVE", "PAST_DUE", "GRACE_PERIOD", "EXPIRED", "SUSPENDED", "CANCELLED"]).optional(),
  due: z.enum(["7", "15", "30"]).optional(), from: date, to: date,
  source: z.enum(["partner", "direct", "unattributed"]).optional(), owner: z.literal("missing").optional(),
  website: z.enum(["MISSING", "UNPUBLISHED", "PUBLISHED", "SUSPENDED"]).optional(),
  capacity: z.enum(["AT_LIMIT", "APPROACHING"]).optional(),
  followUp: z.enum(["scheduled", "due"]).optional(),
  app: z.enum(["MISSING", "DRAFT", "CONFIGURED", "BUILDING", "READY", "SUSPENDED", "ARCHIVED"]).optional(),
  sort: z.enum(["recent", "name", "renewal"]).optional(),
  page: z.coerce.number().int().min(0).max(10000).default(0),
}).strict().refine(({ from, to }) => !from || !to || from <= to);

export type SchoolCatalogRow = {
  id: string; name: string; code: string; slug: string; status: string; created_at: string;
  city: string | null; state: string | null; district: string | null; type: string | null; board: string | null;
  email: string | null; phone: string | null; owner: string | null; plan: string | null; subscription: string | null;
  renewal: string | null; partner: string | null; branches: number; website_id: string | null; website: string | null;
  demo_expires_at: string | null; responsible: string | null; follow_up: string | null;
  application_id: string | null; application_status: string | null;
};

export function getCompanySchoolCatalog(actor: VerifiedPlatformActor, input: unknown, format: "page" | "export" | "preview" | "pdf" = "page") {
  const parsed = filterSchema.safeParse(input);
  if (!parsed.success) throw new PlatformReportingError("Check the school filters and date range.", "INVALID_INPUT");
  const { page, ...filters } = parsed.data;
  if (filters.demo && !isSchoolDemoWorkspace()) throw new PlatformReportingError("The demo workspace is not available.", "FORBIDDEN");
  const size = format === "export" ? 5000 : format === "pdf" ? 500 : format === "preview" ? 8 : 25;
  const offset = format === "page" ? page * size : 0;
  const exporting = format === "export" || format === "pdf";
  return companyTransaction(actor, exporting ? "platform.schools.reports.export" : "platform.schools.view", async (tx) => {
    if (exporting && !await hasCompanyPermission(tx, actor, "platform.schools.view")) {
      throw new PlatformReportingError("The school directory is not authorized.", "FORBIDDEN");
    }
    if (filters.capacity && !await hasCompanyPermission(tx, actor, "platform.analytics.view")) {
      throw new PlatformReportingError("School usage reporting is not authorized.", "FORBIDDEN");
    }
    const [result] = await tx.$queryRaw<Array<{ total: bigint; items: SchoolCatalogRow[] }>>`
      SELECT * FROM public.company_school_catalog(${JSON.stringify(filters)}::jsonb, ${size}::int, ${offset}::int)
    `;
    return { items: result?.items ?? [], total: Number(result?.total ?? 0n), page, size, filters };
  });
}

export function renderSchoolCsv(items: SchoolCatalogRow[]) {
  const escape = (value: string | number | null) => {
    let raw = String(value ?? "");
    if (/^[\s]*[=+\-@\t\r\n]/.test(raw)) raw = "'" + raw;
    return '"' + raw.replaceAll('"', '""') + '"';
  };
  return [
    "School,Code,Status,Owner,Email,Phone,City,District,State,Board,Branches,Plan,Subscription,Renewal,Registered,Sales Partner",
    ...items.map((row) => [row.name, row.code, row.status, row.owner, row.email, row.phone, row.city, row.district, row.state,
      row.board, row.branches, row.plan, row.subscription, row.renewal, row.created_at, row.partner].map(escape).join(",")),
  ].join("\r\n");
}
