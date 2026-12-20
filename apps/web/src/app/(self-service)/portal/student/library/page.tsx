import { StudentCampusServiceView } from "@/features/student-portal/views/StudentCampusServiceView";

export const dynamic = "force-dynamic";

export default function StudentLibraryPage() {
  return <StudentCampusServiceView kind="library" />;
}
