import type { Metadata } from "next";
import { StudentsSolutionPage } from "@/features/marketing/solutions/StudentsSolutionPage";

export const metadata: Metadata = {
  title: "Solutions for Students | Arclivo School Cloud",
  description:
    "Focused student access for timetables, homework, learning materials, library books, examination schedules, and results.",
  alternates: { canonical: "/solutions/students" },
};

export default function StudentsSolutionRoute() {
  return <StudentsSolutionPage />;
}
