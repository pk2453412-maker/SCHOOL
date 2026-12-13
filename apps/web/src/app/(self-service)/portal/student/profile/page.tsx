import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui/components/card";
import { getOwnStudentProfile } from "@/server/workspace/personal-profile.service";

export const dynamic = "force-dynamic";

export default async function StudentProfilePage() {
  const profile = await getOwnStudentProfile();
  const details = [
    ["School", profile.schoolName],
    ["Admission number", profile.admissionNumber],
    ["Branch", profile.branchName],
    ["Class", profile.className],
    ["Section", profile.sectionName],
    ["Roll number", profile.rollNumber],
    ["Academic session", profile.academicSession?.name ?? null],
    ["Enrollment status", profile.enrollmentStatus.replaceAll("_", " ")],
    ["Admission date", profile.admissionDate],
  ] as const;
  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 p-4 sm:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">My student profile</h1>
        <p className="text-muted-foreground text-sm">
          Official identity and enrollment details linked to your account.
        </p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>{profile.name}</CardTitle>
          <p className="text-muted-foreground text-sm">
            Student status: {profile.studentStatus.replaceAll("_", " ")}
          </p>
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
