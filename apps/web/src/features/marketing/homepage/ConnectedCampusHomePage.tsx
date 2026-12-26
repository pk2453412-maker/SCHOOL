import s from "./home.module.css";
import type { PublicPlanCatalogResult } from "@/server/marketing/public-plans.service";
import { Section02Hero } from "./Section02Hero";
import { Section03ProductPreview } from "./Section03ProductPreview";
import { Section04DayAtSchool } from "./Section04DayAtSchool";
import { Section05SchoolErpOverview } from "./Section05SchoolErpOverview";
import { Section06AcademicManagement } from "./Section06AcademicManagement";
import { Section07AdministrationFinance } from "./Section07AdministrationFinance";
import { Section08SchoolTransport } from "./Section08SchoolTransport";
import { Section09RoleSolutions } from "./Section09RoleSolutions";
import { Section10MobileExperience } from "./Section10MobileExperience";
import { Section11SchoolWebsites } from "./Section11SchoolWebsites";
import { Section12MultiSchool } from "./Section12MultiSchool";
import { Section13SecurityPrivacy } from "./Section13SecurityPrivacy";
import { Section14Onboarding } from "./Section14Onboarding";
import { Section15PricingPreview } from "./Section15PricingPreview";
import { Section16Faq } from "./Section16Faq";
import { Section17FinalDemo } from "./Section17FinalDemo";

export function ConnectedCampusHomePage({
  pricingCatalog,
}: {
  pricingCatalog?: PublicPlanCatalogResult;
}) {
  return (
    <main id="main-content" className={s.home}>
      <Section02Hero />
      <Section03ProductPreview />
      <Section04DayAtSchool />
      <Section05SchoolErpOverview />
      <div className={"marketing-container " + s.details}>
        <Section06AcademicManagement />
        <Section07AdministrationFinance />
        <Section08SchoolTransport />
      </div>
      <Section09RoleSolutions />
      <Section10MobileExperience />
      <Section11SchoolWebsites />
      <div className={"marketing-container " + s.trust}>
        <Section12MultiSchool />
        <Section13SecurityPrivacy />
        <Section14Onboarding />
      </div>
      <Section15PricingPreview catalog={pricingCatalog} />
      <Section16Faq />
      <Section17FinalDemo />
    </main>
  );
}
