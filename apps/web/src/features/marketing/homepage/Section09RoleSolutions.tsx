"use client";
import { useState } from "react";
import { useMarketingLocale } from "../localization";
import { roleSolutionsData as roles } from "../content/homepage-phase1-data";
import { More, Photo, Tabs } from "./HomeElements";
import s from "./home.module.css";
const labels = ["स्कूल संचालक", "प्रधानाचार्य", "प्रशासक", "शिक्षक", "अभिभावक", "विद्यार्थी"];
const lines = [
  "हर शाखा के प्रवेश, हाज़िरी और फ़ीस पर नज़र रखें।",
  "जानें किन कक्षाओं और शिक्षकों को आज आपकी ज़रूरत है।",
  "एक बार दर्ज किए गए रिकॉर्ड से प्रवेश, फ़ीस और बस की व्यवस्था सँभालें।",
  "रजिस्टर से ज़्यादा समय अपनी कक्षा को दें।",
  "बच्चे की पढ़ाई और स्कूल की ख़बरें घर बैठे देखें।",
  "समय सारणी, होमवर्क और नतीजे एक साथ देखें।",
];
const titles = [
  "See how each branch is doing.",
  "Know which classes need your attention.",
  "Take an enquiry all the way to enrolment.",
  roles[3]!.headline,
  "Check in on your child’s day.",
  "Keep track of lessons and deadlines.",
];
const descriptions = [
  [
    "Compare admissions and fees across campuses, then open a branch to see where the numbers come from.",
    "सभी शाखाओं के प्रवेश और फ़ीस की तुलना करें। किसी शाखा का पूरा हिसाब देखने के लिए उसे खोलें।",
  ],
  [
    "Start the morning with outstanding registers and staff leave. Review marks before results go out to families.",
    "सुबह की हाज़िरी और छुट्टियों से शुरू करें। नतीजे भेजने से पहले अंक जाँचें।",
  ],
  [
    "Move a new pupil from enquiry to enrolment, assign a bus stop and issue the first fee receipt.",
    "आवेदन से प्रवेश तक का रिकॉर्ड रखें, बस स्टॉप तय करें और फ़ीस की पहली रसीद दें।",
  ],
  [
    "Open a class from your timetable, take attendance and share the worksheet for tomorrow. When it comes back, leave feedback in the same place.",
    "समय सारणी से कक्षा खोलें, हाज़िरी लें और कल की वर्कशीट भेजें। काम जमा होने पर वहीं अपनी टिप्पणी दें।",
  ],
  [
    "Check the homework that went home today, read a teacher’s note or find a receipt from last term.",
    "आज का होमवर्क और शिक्षक का संदेश पढ़ें या पिछले सत्र की रसीद ढूँढें।",
  ],
  [
    "See your next lesson, check what’s due on Friday and send your teacher a revised assignment.",
    "अगली कक्षा देखें, शुक्रवार का काम जाँचें और संशोधित असाइनमेंट भेजें।",
  ],
] as const;
export function Section09RoleSolutions() {
  const [index, set] = useState(0);
  const active = roles[index]!;
  const hi = useMarketingLocale().locale === "hi";
  return (
    <section id="roles" className={s.people + " " + s.space}>
      <div className="marketing-container">
        <p className={s.kicker}>{hi ? "किसके लिए" : "Your school community"}</p>
        <Tabs
          title="Solutions by role"
          items={roles.map((role, i) => (
            <span key={role.id}>
              <small>0{i + 1}</small> {hi ? labels[i] : role.label}
            </span>
          ))}
          value={index}
          change={set}
        />
        <div className={s.profile} role="tabpanel" aria-label={active.label} key={active.id}>
          <Photo name={active.photoKey} />
          <div>
            <h2 className={s.title}>{hi ? lines[index] : titles[index]}</h2>
            <p className={s.lead}>{descriptions[index]![hi ? 1 : 0]}</p>
            <More href={active.ctaHref}>{hi ? labels[index] + " के लिए" : active.ctaLabel}</More>
          </div>
        </div>
      </div>
    </section>
  );
}
