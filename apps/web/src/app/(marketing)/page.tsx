import { marketingHomeMetadata } from "@/features/marketing/content/seo-data";
import { ConnectedCampusHomePage } from "@/features/marketing/homepage/ConnectedCampusHomePage";

export const metadata = marketingHomeMetadata;

export default function MarketingHomePage() {
  return <ConnectedCampusHomePage />;
}
