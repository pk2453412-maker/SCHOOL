"use client";
import { useState } from "react";
import { BusFront } from "lucide-react";
import { useMarketingLocale } from "../localization";
import { sampleTransportStops as stops } from "../content/homepage-phase1-data";
import { More } from "./HomeElements";
import s from "./home.module.css";
export function Section08SchoolTransport() {
  const hi = useMarketingLocale().locale === "hi";
  const [index, set] = useState(1);
  const stop = stops[index]!;
  return (
    <section id="school-transport" className={s.route}>
      <div>
        <p className={s.kicker}>{hi ? "स्कूल परिवहन" : "School transport"}</p>
        <h2 className={s.subtitle}>
          {hi ? "हर पड़ाव का हिसाब।" : "Every stop on the way to school."}
        </h2>
        <More href="/products/transport">{hi ? "परिवहन देखें" : "Explore transport"}</More>
      </div>
      <div>
        <p className={s.routeHint}>
          {hi ? "उदाहरण के लिए किसी पड़ाव को चुनें" : "Sample route · Select a stop"}
        </p>
        <div className={s.stops} role="group" aria-label="Sample bus route">
          {stops.map((item, i) => (
            <button
              type="button"
              aria-pressed={i === index}
              onClick={() => set(i)}
              key={item.id}
              aria-label={item.order + ". " + item.name}
            >
              {i === index ? <BusFront size={20} aria-hidden /> : item.order}
            </button>
          ))}
        </div>
        <div aria-live="polite" className={s.station}>
          <strong>{stop.name}</strong> · {stop.landmark}
          <p>
            {hi ? "बस आने का समय" : "Pickup"} {stop.pickupTime}　{hi ? "वापसी" : "Drop-off"}{" "}
            {stop.dropTime}　{stop.assignedStudents} {hi ? "विद्यार्थी" : "students"}
          </p>
        </div>
      </div>
    </section>
  );
}
