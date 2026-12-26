"use client";
import { useState } from "react";
import { schoolDayTimelineSteps as steps } from "../content/homepage-phase1-data";
import { useMarketingLocale } from "../localization";
import { Photo, Tabs } from "./HomeElements";
import s from "./home.module.css";

const titles = [
  "बस से सफ़र",
  "हाज़िरी",
  "प्रधानाचार्य की समीक्षा",
  "फ़ीस जमा",
  "होमवर्क",
  "छुट्टी",
  "परिवार को सूचना",
];
const captions = [
  "बस में कौन चढ़ा और स्कूल कौन पहुँचा, हर पड़ाव पर दर्ज करें।",
  "हाज़िरी लेते ही दफ़्तर को पता चलता है कि कौन आया है।",
  "किस कक्षा की हाज़िरी बाकी है और किसे दूसरे शिक्षक की ज़रूरत है, देखें।",
  "काउंटर और ऑनलाइन भुगतान एक ही खाते में दर्ज होते हैं।",
  "शिक्षक होमवर्क और जमा करने की तारीख भेजते हैं।",
  "बस और अभिभावक के साथ घर जाने वाले बच्चों का रिकॉर्ड रखें।",
  "घर पर ही आज की हाज़िरी और होमवर्क देखें।",
];
const copy = [
  "The bus team checks each child in, stop by stop.",
  "Teachers mark the register. The office can see which classes are still waiting.",
  "The principal checks which classes need a substitute.",
  steps[3]!.headline,
  "A science worksheet goes home with a clear due date.",
  "The bus team checks the afternoon list before leaving campus.",
  "A parent checks the day’s notices and tomorrow’s homework.",
];
export function Section04DayAtSchool() {
  const [index, set] = useState(1);
  const active = steps[index]!;
  const hi = useMarketingLocale().locale === "hi";
  return (
    <section id="school-day" className={s.day + " " + s.space + " marketing-inverse"}>
      <div className="marketing-container">
        <p className={s.kicker}>{hi ? "स्कूल का एक दिन" : "A day at school"}</p>
        <h2 className={s.title}>
          {hi ? "सुबह की बस से शाम के होमवर्क तक।" : "From the bus stop to the kitchen table."}
        </h2>
        <div className={s.timeline}>
          <Tabs
            title="School day"
            vertical
            items={steps.map((step, i) => (
              <span key={step.id}>
                <span className={s.time}>{step.time}</span> {hi ? titles[i] : step.title}
              </span>
            ))}
            value={index}
            change={set}
          />
          <div role="tabpanel" aria-label={active.title} key={active.id} className={s.story}>
            <Photo name={active.photoKey} sizes="(max-width: 800px) 100vw, 60vw" />
            <div>
              <h3>{hi ? captions[index] : copy[index]}</h3>
              {!hi && (
                <p>
                  {active.snapshotRows[0]?.label} · {active.snapshotRows[0]?.meta}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
