import type { ReactNode } from "react";
import "@/features/platform/school-workspace.css";

export default function SchoolsLayout({ children }: { children: ReactNode }) {
  return <div className="school-workspace">{children}</div>;
}
