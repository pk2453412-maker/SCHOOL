import type { Metadata } from "next";
import { TimetableManagementPage } from "@/features/marketing/products/timetable/TimetableManagementPage";

export const metadata: Metadata = {
  title: "Timetable Management — Arclivo School Cloud",
  description:
    "Build clash-free weekly class schedules, map subject teachers, balance workloads, and coordinate daily leave substitutions cleanly.",
  alternates: { canonical: "/products/timetable" },
};

export default function TimetableRoute() {
  return <TimetableManagementPage />;
}
