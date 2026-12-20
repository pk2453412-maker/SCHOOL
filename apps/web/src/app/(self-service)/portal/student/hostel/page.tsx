import { StudentCampusServiceView } from "@/features/student-portal/views/StudentCampusServiceView";

export const dynamic = "force-dynamic";

export default function StudentHostelPage() {
  return <StudentCampusServiceView kind="hostel" />;
}
