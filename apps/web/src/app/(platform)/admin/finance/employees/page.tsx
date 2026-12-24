import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { ControlField, SchoolControlForm } from "@/features/platform/school-control-form";
import { CompanyFinanceError, listCompanyEmployees } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { formatBillingAmount } from "@/features/platform/billing-format";

export const dynamic = "force-dynamic";

export default async function CompanyEmployeesPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const employees = await listCompanyEmployees(actor);
    return <PageContainer className="space-y-5"><PageHeader title="Company employee records" description="Company staff and compensation records. These records do not create platform login roles." />
      <Card><CardHeader><CardTitle>Add employee and initial compensation</CardTitle></CardHeader><CardContent>
        <SchoolControlForm endpoint="/api/platform/finance/company-employees" label="Save employee" reset fields={<>
          <ControlField name="employeeCode" label="Employee code" required />
          <ControlField name="fullName" label="Full name" required />
          <ControlField name="email" label="Email (optional)" type="email" />
          <ControlField name="department" label="Department" />
          <ControlField name="jobTitle" label="Job title" />
          <ControlField name="joinedOn" label="Start date" type="date" required />
          <ControlField name="currency" label="Compensation currency" value="INR" required />
          <ControlField name="baseSalaryMinor" label="Monthly base salary in paise (₹1 = 100 paise)" type="text" required />
        </>} />
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Company employee directory</CardTitle></CardHeader><CardContent>
        {employees.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 pr-3">Employee</th><th className="py-2 pr-3">Department / role</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">Current base salary</th></tr></thead><tbody>{employees.map((employee) => <tr key={employee.id} className="border-b last:border-0"><td className="py-2 pr-3"><p className="font-medium">{employee.fullName}</p><p className="text-xs text-muted-foreground">{employee.employeeCode} · joined {employee.joinedOn.toISOString().slice(0, 10)}</p></td><td className="py-2 pr-3">{[employee.department, employee.jobTitle].filter(Boolean).join(" · ") || "—"}</td><td className="py-2 pr-3">{employee.email ?? "—"}</td><td className="py-2 pr-3">{employee.employmentStatus.replaceAll("_", " ")}</td><td className="py-2 text-right tabular-nums">{employee.baseSalaryMinor && employee.currency ? formatBillingAmount(employee.currency, employee.baseSalaryMinor) : "—"}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">No company employees are recorded.</p>}
      </CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
