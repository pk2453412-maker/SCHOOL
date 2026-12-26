import type { Metadata } from "next";
import { TeachersSolutionPage } from "@/features/marketing/solutions/TeachersSolutionPage";

export const metadata: Metadata = {
  title: "Solutions for Teachers | Arclivo School Cloud",
  description:
    "Give teachers one organized workspace for daily classroom attendance, timetables, homework, study files, and marks entry.",
  alternates: { canonical: "/solutions/teachers" },
};

export default function TeachersSolutionRoute() {
  return <TeachersSolutionPage />;
}
