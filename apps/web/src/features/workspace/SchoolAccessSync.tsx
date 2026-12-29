"use client";
import { useEffect } from "react";
export function SchoolAccessSync({ revision }: { revision: string }) {
  useEffect(() => {
    const abort = new AbortController();
    let busy = false;
    async function check() {
      if (busy || document.hidden || !navigator.onLine) return;
      busy = true;
      try {
        const response = await fetch("/api/v1/school/access-revision", {
          cache: "no-store",
          signal: abort.signal,
        });
        const next = response.ok ? (await response.json()).revision : null;
        // A fresh document discards private data held by previous query providers and route caches.
        if (
          !abort.signal.aborted &&
          (response.status === 401 || (typeof next === "string" && next !== revision))
        )
          window.location.reload();
      } catch {
        /* Retry on the next foreground or network event. */
      } finally {
        busy = false;
      }
    }
    const timer = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    window.addEventListener("pageshow", check);
    return () => {
      abort.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
      window.removeEventListener("pageshow", check);
    };
  }, [revision]);
  return null;
}
