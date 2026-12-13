"use client";

import { useEffect } from "react";

export function PwaServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const path = window.location.pathname;
    if (!path.startsWith("/app/")) return;
    void navigator.serviceWorker.register("/sw.js", { scope: "/app/" }).catch(() => undefined);
  }, []);
  return null;
}
