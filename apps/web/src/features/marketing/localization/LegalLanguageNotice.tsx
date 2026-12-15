"use client";

import Link from "next/link";
import { Languages } from "lucide-react";
import { useMarketingLocale } from "./MarketingLocaleProvider";

export function LegalLanguageNotice() {
  const { locale, setLocale, t } = useMarketingLocale();
  if (locale !== "hi") return null;

  return (
    <div
      role="note"
      className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#E3B252] bg-[#FFCB70]/25 px-4 py-3 text-xs text-[#3D2800]"
    >
      <div className="flex items-start gap-2.5">
        <Languages className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p className="leading-relaxed">{t("untranslatedPolicyNotice")}</p>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setLocale("en")}
          className="cursor-pointer rounded-[3px] border border-[#3D2800]/30 bg-white px-2.5 py-1 font-semibold text-[#161B22] hover:border-[#161B22]"
        >
          Switch to English
        </button>
        <Link href="/studio" className="underline font-semibold text-[#161B22]">
          {t("navStudio")}
        </Link>
      </div>
    </div>
  );
}
