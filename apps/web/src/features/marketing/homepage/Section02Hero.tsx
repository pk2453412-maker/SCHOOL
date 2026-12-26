"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Play, Sunrise, Sun, Sunset } from "lucide-react";
import { useState } from "react";
import { marketingRoutes as r } from "../config/marketing-config";
import { editorialPhotos } from "../content/editorial-photos";
import { useMarketingLocale } from "../localization";
import s from "./hero.module.css";

const moments = [
  {
    photo: "school-morning-arrival",
    time: "08:00 AM",
    dateTime: "08:00",
    title: "Morning arrival",
    hi: "स्कूल की शुरुआत",
    icon: Sunrise,
  },
  {
    photo: "digital-learning-library",
    time: "10:30 AM",
    dateTime: "10:30",
    title: "In the classroom",
    hi: "कक्षा में",
    icon: Sun,
  },
  {
    photo: "school-transport-pickup",
    time: "02:30 PM",
    dateTime: "14:30",
    title: "The ride home",
    hi: "घर वापसी",
    icon: Sun,
  },
  {
    photo: "parent-school-connection",
    time: "05:00 PM",
    dateTime: "17:00",
    title: "Family updates",
    hi: "परिवार को सूचना",
    icon: Sunset,
  },
] as const;

const shortcuts = [
  [
    "#school-erp",
    "School ERP",
    "स्कूल ईआरपी",
    <g key="school">
      <path fill="#ffce72" stroke="none" d="M17 23h14v18H17zM24 5h10v6H24z" />
      <path d="M3 41h42M6 41V22h11m14 0h11v19M16 41V21l8-6 8 6v20M13 23l11-9 11 9M24 14V4h10l-2 3 2 3H24M21 41V30h6v11M11 28v2m0 4v2m26-8v2m0 4v2" />
      <circle cx="24" cy="23" r="2.2" />
    </g>,
  ],
  [
    "#academic-management",
    "Academics",
    "पढ़ाई",
    <g key="books">
      <path fill="#ffce72" stroke="none" d="M24 17Q14 9 5 12v24q9-2 19 4Z" />
      <path d="M24 40Q15 33 4 36V11q11-2 20 5 9-7 20-5v25q-11-3-20 4Zm0-24v24M10 18l8 2m-8 4 8 2m-8 4 8 2m12-12 8-2m-8 8 8-2m-8 8 8-2" />
    </g>,
  ],
  [
    "#administration-finance",
    "Fees & finance",
    "फ़ीस और खाते",
    <g key="fees">
      <rect x="7" y="6" width="27" height="35" rx="3" />
      <path d="M13 13h15M13 19h11m-11 6h5m-5 6h4" />
      <circle fill="#ffce72" cx="32" cy="31" r="12" />
      <path d="M28 25h8m-8 3h8m-6-3q7 6-2 6l6 6" />
    </g>,
  ],
  [
    "#school-transport",
    "Transport",
    "परिवहन",
    <g key="bus">
      <rect x="8" y="6" width="32" height="32" rx="6" fill="#ffce72" />
      <path fill="white" d="M12 15h24v11H12z" />
      <path d="M10 38v4h6v-4m16 0v4h6v-4M20 11h8m-4 4v11M4 18v6m40-6v6M13 32h3m16 0h3m-15 0h8" />
    </g>,
  ],
  [
    "#mobile-experience",
    "Parent app",
    "पैरेंट ऐप",
    <g key="app">
      <rect x="10" y="4" width="24" height="40" rx="5" />
      <path d="M19 9h6m-6 30h6" />
      <path
        fill="#ffce72"
        d="M24 15h16a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H30l-7 4v-4a3 3 0 0 1-3-3V18q0-3 4-3Z"
      />
      <path d="m27 23 3 3 6-6" />
    </g>,
  ],
] as const;

export function Section02Hero() {
  const [index, select] = useState(0);
  const { locale, t } = useMarketingLocale();
  const hi = locale === "hi";
  const moment = moments[index]!;
  const photo = editorialPhotos[moment.photo];
  const Icon = moment.icon;
  return (
    <>
      <section id="hero" className={s.hero} aria-labelledby="hero-heading">
        <div className={s.scene} data-slide={index}>
          <Image
            key={moment.photo}
            src={photo.src}
            alt={photo.alt}
            fill
            sizes="(max-width:740px) 100vw, 78vw"
            preload={index === 0}
            className={s.photo}
          />
        </div>
        <div className={"marketing-container " + s.content}>
          <div className={s.copy}>
            <p className={s.eyebrow}>{hi ? "स्कूल मैनेजमेंट सॉफ़्टवेयर" : "School management software"}</p>
            <h1 id="hero-heading">
              {hi ? "स्कूल का हर काम," : t("heroTitlePrimary")}{" "}
              <em>{hi ? "एक ही जगह।" : t("heroTitleEmphasis")}</em>
            </h1>
            <p className={s.lead}>
              {hi
                ? "प्रवेश से लेकर हाज़िरी, फ़ीस और होमवर्क तक। आर्कलिवो स्कूल के दफ़्तर, शिक्षकों और परिवारों को एक साथ जोड़ता है।"
                : "From admissions and attendance to fees and homework, Arclivo connects your school office, teachers and families."}
            </p>
            <div className={s.actions}>
              <Link className="marketing-action" data-variant="gold" href={r.bookDemo}>
                {t("heroPrimaryCta")}
                <ArrowRight size={19} aria-hidden />
              </Link>
              <Link className={s.tour} href={r.tour}>
                <Play fill="currentColor" size={15} aria-hidden />
                {hi ? "प्रोडक्ट टूर देखें" : "Take a tour"}
              </Link>
            </div>
          </div>
          <div className={s.foot}>
            <div className={s.controls}>
              <button
                type="button"
                aria-label={hi ? "पिछली तस्वीर" : "Previous school moment"}
                onClick={() => select((index + moments.length - 1) % moments.length)}
              >
                <ArrowLeft aria-hidden size={20} />
              </button>
              <button
                type="button"
                aria-label={hi ? "अगली तस्वीर" : "Next school moment"}
                onClick={() => select((index + 1) % moments.length)}
              >
                <ArrowRight aria-hidden size={20} />
              </button>
              <div className={s.track} aria-hidden>
                <b>0{index + 1}</b>
                <span>
                  <i style={{ width: ((index + 1) / moments.length) * 100 + "%" }} />
                </span>
                0{moments.length}
              </div>
            </div>
            <p className={s.caption} aria-live="polite" aria-atomic="true">
              <Icon aria-hidden size={23} />
              <time dateTime={moment.dateTime}>{moment.time}</time>
              <span>{hi ? moment.hi : moment.title}</span>
            </p>
          </div>
        </div>
      </section>
      <nav className={s.strip} aria-label={hi ? "स्कूल के लिए सुविधाएँ" : "Explore school software"}>
        <div className={"marketing-container " + s.list}>
          {shortcuts.map(([href, en, hindi, icon]) => (
            <a href={href} key={href}>
              <svg
                viewBox="0 0 48 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                {icon}
              </svg>
              {hi ? hindi : en}
              <ArrowUpRight aria-hidden size={16} />
            </a>
          ))}
        </div>
      </nav>
    </>
  );
}
