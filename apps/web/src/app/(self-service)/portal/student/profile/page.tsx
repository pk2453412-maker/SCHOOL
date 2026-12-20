import { StudentProfileView } from "@/features/student-portal/views/StudentProfileView";
import { getOwnStudentExtendedProfile } from "@/server/workspace/student-portal.service";

export const dynamic = "force-dynamic";

export default async function StudentProfilePage() {
  const profile = await getOwnStudentExtendedProfile();
  return <StudentProfileView profile={profile} />;
}
