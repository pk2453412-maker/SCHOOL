"use client";

import { useEffect, useState } from "react";
import { Button } from "@arclivo/ui";

export function SchoolPwaUpdate({ scope }: { scope: string }) {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    const browser = navigator as Navigator & { standalone?: boolean; globalPrivacyControl?: boolean };
    if (browser.globalPrivacyControl || browser.doNotTrack === "1" ||
        !(window.matchMedia("(display-mode: standalone)").matches || browser.standalone)) return;
    try {
      const key = "school-app-observed-launch:" + scope;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
      void fetch("/api/v1/public/school-app/pwa-launch", { method: "POST", credentials: "omit", keepalive: true }).catch(() => undefined);
    } catch {
      // Launch analytics are optional when browser storage is unavailable.
    }
  }, [scope]);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let registration: ServiceWorkerRegistration | undefined;
    let disposed = false;
    const watch = () => {
      const installing = registration?.installing;
      installing?.addEventListener("statechange", () => {
        if (!disposed && installing.state === "installed" && navigator.serviceWorker.controller) {
          setWaiting(registration?.waiting ?? installing);
        }
      });
    };
    const check = () => {
      if (document.visibilityState === "visible") void registration?.update().catch(() => undefined);
    };
    void navigator.serviceWorker.register(scope + "service-worker", { scope, updateViaCache: "none" }).then((value) => {
      if (disposed) return;
      registration = value;
      if (navigator.serviceWorker.controller) setWaiting(value.waiting);
      value.addEventListener("updatefound", watch);
      check();
    }).catch(() => undefined);
    document.addEventListener("visibilitychange", check);
    return () => {
      disposed = true;
      registration?.removeEventListener("updatefound", watch);
      document.removeEventListener("visibilitychange", check);
    };
  }, [scope]);

  if (!waiting) return null;
  return <section aria-label="School app update" className="space-y-2">
    <p role="status">A new version of your school app is available.</p>
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => {
        navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload(), { once: true });
        waiting.postMessage("ACTIVATE_APPROVED_UPDATE");
        setWaiting(null);
      }}>Update now</Button>
      <Button variant="outline" onClick={() => setWaiting(null)}>Later</Button>
    </div>
  </section>;
}
