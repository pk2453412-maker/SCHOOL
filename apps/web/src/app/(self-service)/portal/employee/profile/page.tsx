import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { getOwnEmployeeProfile } from "@/server/workspace/personal-profile.service";

export const dynamic = "force-dynamic";

export default async function EmployeeProfilePage() {
  const profile = await getOwnEmployeeProfile();
  const details = [
    ["Employee ID", profile.employeeCode],
    ["Official email", profile.officialEmail],
    ["Phone", profile.personalPhone],
    ["Branch", profile.branchName],
    ["Department", profile.departmentName],
    ["Designation", profile.designationName],
    ["Employment type", profile.employmentType.replaceAll("_", " ")],
    ["Joining date", profile.joiningDate],
    ["Employment status", profile.status.replaceAll("_", " ")],
  ] as const;
  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">My employee profile</h1>
        <p className="text-muted-foreground text-sm">
          Personal employment details linked to your account.
        </p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>{profile.name}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted-foreground text-sm">{label}</dt>
                <dd className="font-medium">{value || "Not available"}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </main>
  );
}
