"use client";
import { faqHindi } from "./hindi";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { homepageFaqItems as questions } from "../content/homepage-phase1-data";
import { useMarketingLocale } from "../localization";
import { More } from "./HomeElements";
import s from "./home.module.css";
export function Section16Faq() {
  const [active, set] = useState<string | null>(null);
  const hi = useMarketingLocale().locale === "hi";
  return (
    <section id="faq" className={"marketing-container " + s.space + " " + s.faq}>
      <div>
        <p className={s.kicker}>{hi ? "अक्सर पूछे जाने वाले सवाल" : "FAQs"}</p>
        <h2 className={s.title}>{hi ? "शुरू करने से पहले" : "Before you get started"}</h2>
        <div className={s.actions}>
          <More href="/faq">{hi ? "सभी सवाल" : "All FAQs"}</More>
          <More href="/help">{hi ? "सहायता केंद्र" : "Visit the help centre"}</More>
        </div>
      </div>
      <div>
        {questions.map((q) => {
          const open = q.id === active,
            Icon = open ? Minus : Plus;
          return (
            <div key={q.id}>
              <h3>
                <button
                  type="button"
                  aria-controls={"answer-" + q.id}
                  aria-expanded={open}
                  onClick={() => set(open ? null : q.id)}
                >
                  {hi ? (faqHindi[q.id]?.[0] ?? q.question) : q.question}
                  <Icon size={18} aria-hidden />
                </button>
              </h3>
              <p id={"answer-" + q.id} hidden={!open}>
                {hi ? (faqHindi[q.id]?.[1] ?? q.answer) : q.answer}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
