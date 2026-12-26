"use client";
import Image from "next/image";
import { useState } from "react";
import { School } from "lucide-react";
import { templatePhotos } from "../content/template-photos";
import { curatedWebsiteTemplates as templates } from "../content/website-studio-data";
import { useMarketingLocale } from "../localization";
import { More, Tabs } from "./HomeElements";
import s from "./home.module.css";
export function Section11SchoolWebsites() {
  const [index, set] = useState(0);
  const tpl = templates[index]!,
    photo = templatePhotos[tpl.templateKey];
  const hi = useMarketingLocale().locale === "hi";
  return (
    <section id="school-websites" className={s.sites + " " + s.space}>
      <div className={"marketing-container " + s.webGrid}>
        <div>
          <p className={s.kicker}>{hi ? "स्कूल वेबसाइट" : "School websites"}</p>
          <h2 className={s.title}>
            {hi ? "परिवारों का पहला परिचय।" : "A first visit before the school gate."}
          </h2>
          <Tabs
            title="Website templates"
            items={templates.map((t) => t.title)}
            value={index}
            change={set}
            vertical
          />
          <div className={s.actions}>
            <More href="/templates">{hi ? "सभी टेम्पलेट" : "All templates"}</More>
            <More href="/studio/website">{hi ? "वेबसाइट बनाएँ" : "Website studio"}</More>
          </div>
        </div>
        <div>
          <div className={s.browser} key={tpl.templateKey} role="tabpanel" aria-label={tpl.title}>
            <div className={s.toolbar}>
              <i />
              <i />
              <i />
            </div>
            <div className={s.school} style={{ color: tpl.primaryHex }}>
              <School size={24} aria-hidden />
              {tpl.sampleSchoolName}
            </div>
            <div className={s.webPhoto}>
              {photo && (
                <Image src={photo.src} alt={photo.alt} fill sizes="(max-width:800px) 100vw, 56vw" />
              )}
              <div>
                <span>{tpl.sampleEyebrow}</span>
                <h3>{tpl.sampleHeadline}</h3>
              </div>
            </div>
            <div className={s.webBase} style={{ background: tpl.primaryHex }}>
              <i style={{ background: tpl.accentHex }} />
            </div>
          </div>
          <More href={"/templates/" + tpl.templateKey}>
            {hi ? "टेम्पलेट देखें" : "Preview this template"}
          </More>
        </div>
      </div>
    </section>
  );
}
