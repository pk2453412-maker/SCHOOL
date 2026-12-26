"use client";
import { CalendarCheck2 } from "lucide-react";
import { useMarketingLocale } from "../localization";
import { More } from "./HomeElements";
import s from "./home.module.css";
export function Section14Onboarding() {
  const hi = useMarketingLocale().locale === "hi";
  return (
    <section id="onboarding">
      <CalendarCheck2 size={32} strokeWidth={1.5} aria-hidden />
      <h2 className={s.subtitle}>{hi ? "नए सत्र की तैयारी" : "A start date that fits your term"}</h2>
      <p>
        {hi
          ? "कक्षाएँ और फ़ीस तय करें, पुराने रिकॉर्ड जाँचें और शुरुआत से पहले स्टाफ़ को तैयार करें।"
          : "Plan your launch around term dates. Set up classes and fees, check existing records and give staff time to practise."}
      </p>
      <More href="/implementation">{hi ? "शुरुआत की गाइड" : "See the rollout plan"}</More>
    </section>
  );
}
