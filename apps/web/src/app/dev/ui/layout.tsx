import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { UiShowcaseShell } from "@/components/ui-showcase-shell";

export default function UiShowcaseLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();

  return <UiShowcaseShell>{children}</UiShowcaseShell>;
}
