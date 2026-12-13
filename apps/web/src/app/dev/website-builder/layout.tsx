import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { WebsitePlaygroundShell } from "@/components/website-builder/WebsitePlaygroundShell";

export default function WebsiteBuilderPlaygroundLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production") notFound();

  return <WebsitePlaygroundShell>{children}</WebsitePlaygroundShell>;
}
