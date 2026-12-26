"use client";
import { useMarketingLocale } from "../localization";
import { More, Photo } from "./HomeElements";
import s from "./home.module.css";
export function Section06AcademicManagement() {
  const hi = useMarketingLocale().locale === "hi";
  return (
    <section id="academic-management">
      <Photo name="secondary-school-classroom" />
      <h2 className={s.subtitle}>{hi ? "पढ़ाई और परीक्षाएँ" : "Lessons and exams"}</h2>
      <p>
        {hi
          ? "होमवर्क देने से लेकर उत्तर जाँचने और रिपोर्ट कार्ड बनाने तक।"
          : "Set homework, review submissions and turn class marks into report cards."}
      </p>
      <div className={s.actions}>
        <More href="/products/homework">{hi ? "होमवर्क" : "Homework"}</More>
        <More href="/products/examinations">{hi ? "परीक्षाएँ" : "Exams"}</More>
      </div>
    </section>
  );
}
