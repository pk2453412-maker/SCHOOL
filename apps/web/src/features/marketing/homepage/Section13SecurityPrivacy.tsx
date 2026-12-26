"use client";
import { ShieldCheck } from "lucide-react";
import { useMarketingLocale } from "../localization";
import { More } from "./HomeElements";
import s from "./home.module.css";
export function Section13SecurityPrivacy() {
  const hi = useMarketingLocale().locale === "hi";
  return (
    <section id="security-privacy">
      <ShieldCheck size={32} strokeWidth={1.5} aria-hidden />
      <h2 className={s.subtitle}>{hi ? "रिकॉर्ड किसे दिखेंगे?" : "Control who sees each record"}</h2>
      <p>
        {hi
          ? "शिक्षक अपनी कक्षाओं की जानकारी देखते हैं। अभिभावक केवल अपने खाते से जुड़े बच्चों के रिकॉर्ड देख सकते हैं।"
          : "Teachers work with their assigned classes. Parents see records for the children linked to their account."}
      </p>
      <div className={s.actions}>
        <More href="/security">{hi ? "सुरक्षा" : "Security"}</More>
        <More href="/data-protection">{hi ? "डेटा सुरक्षा" : "Data protection"}</More>
      </div>
    </section>
  );
}
