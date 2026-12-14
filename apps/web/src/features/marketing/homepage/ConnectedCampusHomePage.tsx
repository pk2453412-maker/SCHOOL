import { Section01CampusHero } from "./Section01CampusHero";
import { Section02EditorialIntro } from "./Section02EditorialIntro";
import { Section03SchoolDayStory } from "./Section03SchoolDayStory";
import { Section04ProductEcosystem } from "./Section04ProductEcosystem";
import { Section05ProductExperience } from "./Section05ProductExperience";
import { Section06WebsiteStudio } from "./Section06WebsiteStudio";
import { Section07MobileExperience } from "./Section07MobileExperience";
import { Section08RoleShowcase } from "./Section08RoleShowcase";
import { Section09AutomationStory } from "./Section09AutomationStory";
import { Section10InfrastructureSecurity } from "./Section10InfrastructureSecurity";
import { Section11OnboardingJourney } from "./Section11OnboardingJourney";
import { Section12FaqAccordion } from "./Section12FaqAccordion";
import { Section13ConversionCta } from "./Section13ConversionCta";

export function ConnectedCampusHomePage() {
  return (
    <main id="main-content" className="min-h-screen">
      <Section01CampusHero />
      <Section02EditorialIntro />
      <Section03SchoolDayStory />
      <Section04ProductEcosystem />
      <Section05ProductExperience />
      <Section06WebsiteStudio />
      <Section07MobileExperience />
      <Section08RoleShowcase />
      <Section09AutomationStory />
      <Section10InfrastructureSecurity />
      <Section11OnboardingJourney />
      <Section12FaqAccordion />
      <Section13ConversionCta />
    </main>
  );
}
