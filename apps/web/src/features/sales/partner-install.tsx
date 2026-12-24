"use client";

import { Download } from "lucide-react";
import { startTransition, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle } from "@arclivo/ui";

interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

function subscribe(listener: () => void) {
  const display = window.matchMedia("(display-mode: standalone)");
  display.addEventListener("change", listener);
  window.addEventListener("appinstalled", listener);
  return () => { display.removeEventListener("change", listener); window.removeEventListener("appinstalled", listener); };
}

function standalone() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function PartnerInstall() {
  const [request, setRequest] = useState<InstallEvent | null>(null);
  const [open, setOpen] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [online, setOnline] = useState(true);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const reloadOnActivate = useRef(false);
  const appMode = useSyncExternalStore(subscribe, standalone, () => false);

  useEffect(() => {
    const install = (event: Event) => {
      event.preventDefault();
      startTransition(() => setRequest(event as InstallEvent));
    };
    const didInstall = () => { setInstalled(true); setRequest(null); setOpen(false); };
    const wentOnline = () => setOnline(true);
    const wentOffline = () => setOnline(false);
    const controllerChanged = () => {
      if (reloadOnActivate.current) {
        reloadOnActivate.current = false;
        window.location.reload();
      }
    };
    window.addEventListener("beforeinstallprompt", install);
    window.addEventListener("appinstalled", didInstall);
    window.addEventListener("online", wentOnline);
    window.addEventListener("offline", wentOffline);
    navigator.serviceWorker?.addEventListener("controllerchange", controllerChanged);
    startTransition(() => setOnline(navigator.onLine));
    if ("serviceWorker" in navigator && window.isSecureContext) {
      void navigator.serviceWorker.register("/partner/sw.js", { scope: "/partner/", updateViaCache: "none" }).then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) setUpdateAvailable(true);
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          installing?.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) setUpdateAvailable(true);
          });
        });
      }).catch(() => undefined);
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", install);
      window.removeEventListener("appinstalled", didInstall);
      window.removeEventListener("online", wentOnline);
      window.removeEventListener("offline", wentOffline);
      navigator.serviceWorker?.removeEventListener("controllerchange", controllerChanged);
    };
  }, []);

  return <>
    <span role="status" aria-live="polite" className={online ? "hidden text-xs text-muted-foreground md:inline" : "text-xs font-medium text-amber-700 dark:text-amber-300"}>
      {online ? "Online" : "Offline · changes need a connection"}
    </span>
    {updateAvailable && <Button variant="secondary" size="sm" onClick={() => {
      const waiting = navigator.serviceWorker?.controller ? navigator.serviceWorker.ready.then((registration) => registration.waiting) : Promise.resolve(null);
      void waiting.then((worker) => {
        if (!worker) { setUpdateAvailable(false); return; }
        reloadOnActivate.current = true;
        worker.postMessage({ type: "SKIP_WAITING" });
      });
    }}>Update app</Button>}
    {!appMode && !installed && <Button variant="outline" size="sm" aria-label="Install Sales Partner app" onClick={async () => {
        if (!request) { setOpen(true); return; }
        setRequest(null);
        try {
          const result = await request.prompt();
          if (result.outcome === "accepted") setInstalled(true);
        } catch { setOpen(true); }
      }}>
        <Download size={16} aria-hidden /><span className="hidden sm:inline">Install app</span>
      </Button>}
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogTitle>Install Arclivo Partner</DialogTitle>
        <DialogDescription>You can keep using this workspace in your browser or open it from your home screen.</DialogDescription>
        <dl className="grid gap-3 text-sm">
          <div><dt className="font-semibold">iPhone or iPad</dt><dd className="text-muted-foreground">Open this page in Safari, use Share, then choose Add to Home Screen.</dd></div>
          <div><dt className="font-semibold">Android or desktop</dt><dd className="text-muted-foreground">In a browser that supports installation, open the browser menu and choose Install app or Add to Home screen.</dd></div>
        </dl>
      </DialogContent>
    </Dialog>
  </>;
}
