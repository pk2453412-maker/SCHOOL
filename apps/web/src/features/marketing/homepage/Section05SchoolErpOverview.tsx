"use client";
import { moduleHindi } from "./hindi";
import { useState } from "react";
import { Map, Rows3, ArrowRight } from "lucide-react";
import { campusBuildings, type CampusBuilding } from "../content/campus-data";
import { erpModuleCategories as categories } from "../content/homepage-phase1-data";
import { CampusMasterIllustration } from "../illustrations/CampusMasterIllustration";
import { useMarketingLocale } from "../localization";
import { More, Tabs } from "./HomeElements";
import s from "./home.module.css";

const labels = [
  "पढ़ाई",
  "प्रशासन",
  "फ़ीस और खाते",
  "संदेश",
  "स्कूल का संचालन",
  "विद्यार्थी सेवाएँ",
  "कर्मचारी",
  "डिजिटल स्कूल",
];
export function Section05SchoolErpOverview() {
  const [index, set] = useState(0);
  const [map, toggle] = useState(false);
  const [zone, pick] = useState<CampusBuilding["id"]>("administration");
  const building = campusBuildings.find((b) => b.id === zone)!;
  const active = categories[index]!;
  const hi = useMarketingLocale().locale === "hi";
  const Icon = map ? Rows3 : Map;
  return (
    <section id="school-erp" className={"marketing-container " + s.space}>
      <p className={s.kicker}>{hi ? "स्कूल ईआरपी" : "School ERP"}</p>
      <div className={s.between}>
        <h2 className={s.title}>
          {hi ? "स्कूल के हर विभाग के लिए।" : "One system for the whole school."}
        </h2>
        <button className={s.switcher} type="button" onClick={() => toggle(!map)}>
          <Icon size={18} aria-hidden />
          {map ? (hi ? "सभी विभाग" : "View modules") : hi ? "कैंपस का नक्शा" : "View campus map"}
        </button>
      </div>
      {map ? (
        <div className={s.map}>
          <CampusMasterIllustration selectedId={zone} onSelect={pick} />
          <div>
            <h3 className={s.subtitle}>{building.name}</h3>
            <p className={s.lead}>{building.schoolUseCase}</p>
            <More href={building.ctaHref}>{building.ctaLabel}</More>
          </div>
        </div>
      ) : (
        <div className={s.erp}>
          <Tabs
            title="ERP modules"
            items={categories.map((cat, i) => (
              <span key={cat.id}>
                <small>{cat.number}</small> {hi ? labels[i] : cat.name}
                <ArrowRight size={18} aria-hidden />
              </span>
            ))}
            vertical
            value={index}
            change={set}
          />
          <div key={active.id} role="tabpanel" aria-label={active.name} className={s.modules}>
            {active.capabilities.map((cap, i) => (
              <div key={cap.title}>
                <h3>{hi ? (moduleHindi[active.id]?.[i]?.[0] ?? cap.title) : cap.title}</h3>
                <p>{hi ? (moduleHindi[active.id]?.[i]?.[1] ?? cap.detail) : cap.detail}</p>
              </div>
            ))}
            <div className={s.actions}>
              <More href={active.routeHref}>{hi ? "और जानें" : active.routeLabel}</More>
              <More href="/features">{hi ? "सभी सुविधाएँ" : "All features"}</More>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
