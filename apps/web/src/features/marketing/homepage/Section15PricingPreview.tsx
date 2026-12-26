"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type {
  PublicPlanCatalogResult,
  PublicPublishedPlanView,
} from "@/server/marketing/public-plans.service";
import { useMarketingLocale } from "../localization";
import { More } from "./HomeElements";
import s from "./home.module.css";

function rate({ pricing }: PublicPublishedPlanView) {
  const perStudent = pricing.model === "PER_STUDENT";
  const amount = perStudent
    ? pricing.pricePerStudentPerMonthMinor
    : pricing.model === "FIXED"
      ? pricing.prices.MONTHLY
      : undefined;
  if (!amount) return "Request a quote";
  const minor = BigInt(amount);
  const fraction = minor % 100n;
  const total =
    (minor / 100n).toLocaleString("en-IN") +
    (fraction ? "." + String(fraction).padStart(2, "0") : "");
  return (
    (pricing.currency === "INR" ? "₹" : pricing.currency + " ") +
    total +
    (perStudent ? " / student" : "") +
    " / month"
  );
}
export function Section15PricingPreview({ catalog }: { catalog?: PublicPlanCatalogResult }) {
  const hi = useMarketingLocale().locale === "hi";
  return (
    <section id="pricing-preview" className={s.price + " marketing-inverse"}>
      <div className="marketing-container">
        <div className={s.between}>
          <div>
            <p className={s.kicker}>{hi ? "प्लान और कीमतें" : "Plans & pricing"}</p>
            <h2 className={s.title}>
              {hi ? "आपके स्कूल का बजट।" : "What would it cost for your school?"}
            </h2>
          </div>
          <div className={s.actions}>
            <Link className="marketing-action" data-variant="gold" href="/pricing-calculator">
              {hi ? "लागत का अनुमान" : "Estimate your cost"}
              <ArrowRight size={17} aria-hidden />
            </Link>
            <More href="/pricing">{hi ? "प्लान देखें" : "View pricing"}</More>
            <More href="/request-quote">{hi ? "कोटेशन माँगें" : "Request a quote"}</More>
          </div>
        </div>
        {catalog?.approvedCatalogAvailable &&
          catalog.plans.map((plan) => (
            <div className={s.plan} key={plan.planId}>
              <div>
                <h3>{plan.name}</h3>
                <p>{plan.description}</p>
              </div>
              <More
                href={"/book-demo?source=homepage-pricing&plan=" + encodeURIComponent(plan.code)}
              >
                {rate(plan)}
              </More>
            </div>
          ))}
      </div>
    </section>
  );
}
