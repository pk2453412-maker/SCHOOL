"use client";
import { useState } from "react";
import { GraduationCap, CalendarCheck, ChevronDown } from "lucide-react";
import { mobileWorkflowTabs as tasks } from "../content/homepage-phase1-data";
import { mobileShowcaseSchools as schools } from "../content/mobile-showcase-data";
import { useMarketingLocale } from "../localization";
import { More, Tabs } from "./HomeElements";
import s from "./home.module.css";
const screens = [
  ["हाज़िरी", "आज की हाज़िरी", "उपस्थित · सुबह 8:35 बजे"],
  ["होमवर्क", "विज्ञान और गणित", "दो असाइनमेंट · शुक्रवार तक"],
  ["सूचनाएँ", "स्कूल का परिपत्र", "विज्ञान प्रदर्शनी का कार्यक्रम"],
  ["फ़ीस", "फ़ीस और रसीदें", "दूसरी किस्त जमा · REC-204"],
  ["नतीजे", "रिपोर्ट कार्ड", "अर्धवार्षिक नतीजे जारी"],
  ["संदेश", "बैठक और सूचनाएँ", "अभिभावक बैठक और बस की सूचना"],
] as const;
export function Section10MobileExperience() {
  const [schoolIndex, setSchool] = useState(0);
  const [taskIndex, setTask] = useState(0);
  const school = schools[schoolIndex]!,
    task = tasks[taskIndex]!;
  const hi = useMarketingLocale().locale === "hi";
  return (
    <section id="mobile-experience" className={"marketing-container " + s.space + " " + s.mobile}>
      <div>
        <p className={s.kicker}>{hi ? "पैरेंट ऐप की झलक" : "Parent app preview"}</p>
        <h2 className={s.title}>
          {hi ? "स्कूल की ख़बर घर तक।" : "School updates, straight to families."}
        </h2>
        <p className={s.lead}>
          {hi
            ? "अपने स्कूल का नाम और रंग चुनकर देखें कि परिवारों को क्या दिखाई देगा।"
            : "Choose a sample school and see how attendance, homework and fee receipts look on a parent’s phone."}
        </p>
        <div className={s.brandPicker}>
          {schools.map((item, i) => (
            <button
              type="button"
              key={item.id}
              aria-label={item.schoolName.includes(item.shortName) ? item.schoolName : item.shortName + ", " + item.schoolName}
              aria-pressed={i === schoolIndex}
              onClick={() => setSchool(i)}
            >
              <i style={{ background: item.accentHex }} />
              {item.shortName}
            </button>
          ))}
        </div>
        <More href="/studio/mobile-app">{hi ? "ऐप का डिज़ाइन देखें" : "Explore the app studio"}</More>
        <details className={s.package}>
          <summary>
            {hi ? "ऐप की जानकारी" : "Android preview details"} <ChevronDown size={14} aria-hidden />
          </summary>
          <p>Package ID: {school.androidPackageId}</p>
        </details>
      </div>
      <div className={s.devices}>
        <div className={s.phone} style={{ background: school.secondaryHex }}>
          <div style={{ background: school.accentHex }}>
            <GraduationCap size={28} aria-hidden />
            {school.schoolName}
          </div>
          <p>{school.studentGreeting}</p>
          <div role="tabpanel" aria-label={task.label} key={task.id}>
            <CalendarCheck size={24} style={{ color: school.accentHex }} aria-hidden />
            <h3>{hi ? screens[taskIndex]![1] : task.screenTitle}</h3>
            <p>{hi ? screens[taskIndex]![2] : task.highlight}</p>
          </div>
          <small>{school.sampleScheduleItem}</small>
        </div>
        <Tabs
          title="Parent app screens"
          items={tasks.map((task, i) => (hi ? screens[i]![0] : task.label))}
          value={taskIndex}
          change={setTask}
          vertical
        />
      </div>
    </section>
  );
}
