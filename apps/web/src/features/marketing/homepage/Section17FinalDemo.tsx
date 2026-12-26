"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useMarketingLocale } from "../localization";
import { Photo, More } from "./HomeElements";
import s from "./home.module.css";
export function Section17FinalDemo() {
  const { locale, t } = useMarketingLocale();
  const hi = locale === "hi";
  return (
    <section id="book-demo" className={s.closing}>
      <div className="marketing-container">
        <div>
          <p className={s.kicker}>{hi ? "डेमो बुक करें" : "A personal walkthrough"}</p>
          <h2 className={s.title}>
            {hi ? "अपने स्कूल के बारे में बताइए।" : "Show us how your school runs."}
          </h2>
          <p className={s.lead}>
            {hi
              ? "अपने सवाल साथ लाइए। हम आपको आपकी ज़रूरत के हिसाब से डेमो दिखाएँगे।"
              : "Bring a timetable, a fee question or a tricky admissions process. We’ll walk through it with you in Arclivo."}
          </p>
          <div className={s.actions}>
            <Link className="marketing-action" href="/book-demo">
              {t("navBookDemo")}
              <ArrowRight size={17} aria-hidden />
            </Link>
            <More href="/contact">{hi ? "संपर्क करें" : "Contact us"}</More>
          </div>
        </div>
        <Photo name="school-consultation" />
      </div>
    </section>
  );
}
