"use client";

import { useEffect, useState } from "react";

type Availability = { android: boolean; iphone: boolean };
export function SchoolAppDownloadOptions({ android, iphone, qr, logo, preview }: {
  android: boolean; iphone: boolean; qr: boolean; logo: string | null; preview: boolean;
}) {
  const [availability, setAvailability] = useState<Availability | null>(null);
  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    void fetch("/api/v1/public/school-app", { cache: "no-store", signal: controller.signal }).then(async response => {
      const body = response.ok ? await response.json() : null;
      if (!controller.signal.aborted) setAvailability({ android: Boolean(body?.data?.android?.available), iphone: Boolean(body?.data?.iphone?.available) });
    }).catch(() => {
      if (!controller.signal.aborted) setAvailability({ android: false, iphone: false });
    });
    return () => controller.abort();
  }, [preview]);
  const status = preview ? { android: true, iphone: true } : availability;
  return <>
    {logo && <img src={logo} alt="" width={52} height={52} loading="lazy" />}
    <div className="app-download-actions">
      {android && (status?.android ? <a className="app-download-button app-download-android" href="/download-app/android">Download for Android <small>Direct APK download</small></a> :
        <p>{status ? "Android application unavailable" : "Checking Android availability…"}</p>)}
      {iphone && (status?.iphone ? <a className="app-download-button app-download-iphone" href="/download-app/iphone">Install for iPhone <small>Install using Safari</small></a> :
        <p>{status ? "iPhone application unavailable" : "Checking iPhone availability…"}</p>)}
    </div>
    {!preview && qr && (status?.android || status?.iphone) &&
      <img src="/api/v1/public/school-app/qr" alt="Scan to open the school's download page" width={116} height={116} loading="lazy" />}
  </>;
}
