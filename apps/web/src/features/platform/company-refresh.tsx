"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@arclivo/ui";

export function CompanyRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <Button variant="outline" loading={pending} loadingLabel="Refreshing" onClick={() => startTransition(() => router.refresh())}>Refresh</Button>;
}
