import { notFound } from "next/navigation";
import { DevSchoolDashboardPlayground } from "@/features/school-dashboard/DevSchoolDashboardPlayground";

export const dynamic = "force-dynamic";

export default function DevSchoolDashboardPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <DevSchoolDashboardPlayground />;
}
