"use client";
import { Building2 } from "lucide-react";
import { useMarketingLocale } from "../localization";
import { More } from "./HomeElements";
import s from "./home.module.css";
export function Section12MultiSchool() {
  const hi = useMarketingLocale().locale === "hi";
  return (
    <section id="multi-school">
      <Building2 size={32} strokeWidth={1.5} aria-hidden />
      <h2 className={s.subtitle}>{hi ? "एक से अधिक शाखाएँ" : "One school or several branches"}</h2>
      <p>
        {hi
          ? "हर शाखा अपनी समय सारणी, फ़ीस और विद्यार्थियों के रिकॉर्ड अलग रख सकती है।"
          : "Each branch keeps its own timetable, student records and fee accounts. School leaders can review the group together."}
      </p>
      <More href="/solutions/multi-branch-schools">
        {hi ? "स्कूल समूहों के लिए" : "For school groups"}
      </More>
    </section>
  );
}
