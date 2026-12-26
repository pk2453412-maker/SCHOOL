import type { Metadata } from "next";
import { HomeworkAssignmentsPage } from "@/features/marketing/products/homework/HomeworkAssignmentsPage";

export const metadata: Metadata = {
  title: "Homework & Assignments — Arclivo School Cloud",
  description:
    "Connect teachers, students, and parents with structured homework, due dates, private lesson materials, revisioned submissions, and feedback.",
  alternates: { canonical: "/products/homework" },
};

export default function HomeworkRoute() {
  return <HomeworkAssignmentsPage />;
}
