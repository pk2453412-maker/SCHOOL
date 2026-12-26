import { marketingHomeMetadata } from "@/features/marketing/content/seo-data";
import { ConnectedCampusHomePage } from "@/features/marketing/homepage/ConnectedCampusHomePage";
import { getPublicPublishedPlans } from "@/server/marketing/public-plans.service";

export const dynamic = "force-dynamic";

export const metadata = marketingHomeMetadata;

export default async function MarketingHomePage() {
  const pricingCatalog = await getPublicPublishedPlans();
  return <ConnectedCampusHomePage pricingCatalog={pricingCatalog} />;
}
