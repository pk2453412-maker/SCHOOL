"use client";

import { useState } from "react";
import { Smartphone } from "lucide-react";

export function AndroidDownloadButton() {
  const [opened, setOpened] = useState(false);
  return <>
    <a href="/api/v1/public/school-app/android/download" onClick={() => setOpened(true)}
      className="mt-5 flex min-h-14 items-center justify-center rounded-xl bg-green-700 px-5 font-semibold text-white hover:bg-green-800 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2">
      <Smartphone aria-hidden="true" className="mr-2 size-5" />Download for Android
    </a>
    {opened && <p className="mt-3 text-sm" role="status">
      When the download finishes, open the APK and follow Android’s installation prompts.
      <a href="/download-app/android" className="ml-1 underline">See the installation guide</a>.
    </p>}
  </>;
}
