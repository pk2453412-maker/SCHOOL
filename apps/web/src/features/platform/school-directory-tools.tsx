"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@arclivo/ui";
import { ListChecks } from "lucide-react";

export function SchoolSelection({ children, from, demo }: {
  children: ReactNode; from: string; demo: boolean;
}) {
  const [count, setCount] = useState(0);
  if (demo) return children;
  return <form action="/admin/schools/review" onChange={(event) => {
    setCount(event.currentTarget.querySelectorAll('input[name="school"]:checked').length);
  }}>
    <input type="hidden" name="returnTo" value={from} />
    <div className="selection-tools">
      <span role="status">{count ? count + " selected on this page" : "Select schools to compare or export"}</span>
      <Button type="submit" variant="outline" size="sm" disabled={!count}><ListChecks size={16} />Review selected</Button>
    </div>
    {children}
  </form>;
}
