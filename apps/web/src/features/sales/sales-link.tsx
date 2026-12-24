"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

export function SalesLink({ href, ...props }: ComponentProps<typeof Link>) {
  const path = usePathname();
  const target = path.startsWith("/partner") && typeof href === "string"
    ? href.replace(/^\/admin\/sales(?=\/|$)/, "/partner")
    : href;
  return <Link href={target} {...props} />;
}
