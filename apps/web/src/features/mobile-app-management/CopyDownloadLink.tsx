"use client";

import { useState } from "react";
import { Button } from "@arclivo/ui";

export function CopyDownloadLink({ href }: { href: string }) {
  const [status, setStatus] = useState("");
  return <span className="inline-flex items-center gap-2">
    <Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(href).then(
      () => setStatus("Copied"),
      () => setStatus("Copy the link from the download page."),
    )}>Copy download link</Button>
    <span role="status" className="text-sm">{status}</span>
  </span>;
}
