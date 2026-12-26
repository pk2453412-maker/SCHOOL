"use client";
import { useMarketingLocale } from "../localization";
import { More, Photo } from "./HomeElements";
import s from "./home.module.css";
export function Section07AdministrationFinance() {
  const hi = useMarketingLocale().locale === "hi";
  return (
    <section id="administration-finance">
      <Photo name="school-finance-office" />
      <h2 className={s.subtitle}>{hi ? "फ़ीस और वेतन" : "Fees and payroll"}</h2>
      <p>
        {hi
          ? "फ़ीस जमा करें, रसीद दें और कर्मचारियों के वेतन का हिसाब रखें।"
          : "Track instalments, issue receipts and prepare salaries from staff attendance."}
      </p>
      <div className={s.actions}>
        <More href="/products/fees-finance">{hi ? "फ़ीस" : "Fee collection"}</More>
        <More href="/products/hr-payroll">{hi ? "वेतन" : "Payroll"}</More>
      </div>
    </section>
  );
}
