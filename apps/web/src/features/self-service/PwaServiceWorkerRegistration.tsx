"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function PwaServiceWorkerRegistration() {
  const path = usePathname();
  const scope =
    path === "/portal" || path.startsWith("/portal/")
      ? "/portal/"
      : path.startsWith("/app/")
        ? "/app/"
        : null;
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (!scope) return;
    void navigator.serviceWorker
      .register("/sw.js", { scope, updateViaCache: "none" })
      .catch(() => undefined);
  }, [scope]);
  return null;
}
