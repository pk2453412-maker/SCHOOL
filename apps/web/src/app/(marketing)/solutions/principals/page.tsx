import type { Metadata } from "next";
import { PrincipalsSolutionPage } from "@/features/marketing/solutions/PrincipalsSolutionPage";

export const metadata: Metadata = {
  title: "Solutions for School Principals | Arclivo School Cloud",
  description:
    "Give principals and vice principals daily attendance exceptions, timetable substitutions, exam moderation, and circular control in one place.",
  alternates: { canonical: "/solutions/principals" },
};

export default function PrincipalsSolutionRoute() {
  return <PrincipalsSolutionPage />;
}
