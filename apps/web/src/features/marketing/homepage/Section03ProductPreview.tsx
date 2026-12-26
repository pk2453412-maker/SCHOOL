"use client";

import { useState } from "react";
import {
  BookOpen,
  CalendarDays,
  GraduationCap,
  LayoutGrid,
  Users,
  Landmark,
  SquareCheckBig,
} from "lucide-react";
import { homepageProductPreviews as roles } from "../content/homepage-phase1-data";
import { useMarketingLocale } from "../localization";
import { More, Tabs } from "./HomeElements";
import s from "./home.module.css";

const labels = ["Office", "Principal", "Teacher", "Parent", "Student"];
const hindi = ["स्कूल दफ़्तर", "प्रधानाचार्य", "शिक्षक", "अभिभावक", "विद्यार्थी"];
const lines = [
  "प्रवेश के आवेदन, फ़ीस की रसीदें और प्रमाणपत्र एक जगह देखें।",
  "हाज़िरी, छुट्टियाँ और मंज़ूरी के लिए आए अनुरोध देखें।",
  "हाज़िरी दर्ज करें, होमवर्क दें और अंक भरें।",
  "बच्चे की हाज़िरी, होमवर्क और फ़ीस का ब्योरा देखें।",
  "आज की कक्षाएँ, होमवर्क और नतीजे देखें।",
];
const icons = [LayoutGrid, CalendarDays, BookOpen, Users, Landmark, SquareCheckBig];

export function Section03ProductPreview() {
  const [index, set] = useState(1);
  const role = roles[index]!;
  const hi = useMarketingLocale().locale === "hi";
  return (
    <section id="product-preview" className={s.space}>
      <div className={"marketing-container " + s.preview}>
        <div>
          <p className={s.kicker}>{hi ? "प्रोडक्ट की झलक" : "Inside Arclivo"}</p>
          <h2 className={s.title}>{hi ? "आज आपको क्या करना है?" : "What’s on your desk today?"}</h2>
          <Tabs title="Choose a workspace" items={hi ? hindi : labels} value={index} change={set} />
          <p className={s.lead} aria-live="polite">
            {hi ? lines[index] : role.headline}
          </p>
          <More href="/demo/school">{hi ? "डेमो स्कूल खोलें" : "Try the demo school"}</More>
        </div>
        <div className={s.stage} role="tabpanel" aria-label={role.label}>
          <div className={s.screen} key={role.id}>
            <aside aria-hidden>
              <GraduationCap size={27} />
              {icons.map((Icon, i) => (
                <Icon size={17} key={i} />
              ))}
            </aside>
            <div className={s.display}>
              <div className={s.account}>
                <strong>Arclivo</strong>
                <span>{hi ? "डेमो स्कूल" : "Demo school"}</span>
                <b>{role.label[0]}</b>
              </div>
              <h3>
                {(hi ? hindi : labels)[index]} <span> / {hi ? "आज" : "Today"}</span>
              </h3>
              <div className={s.stats}>
                {role.stats.map((stat) => (
                  <div key={stat.label}>
                    <span>{stat.label}</span>
                    <strong>{stat.value}</strong>
                  </div>
                ))}
              </div>
              <div className={s.records}>
                {role.rows.map((row) => (
                  <div key={row.title}>
                    <div>
                      <strong>{row.title}</strong>
                      <p>{row.detail}</p>
                    </div>
                    <small data-tone={row.tone}>{row.status}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
