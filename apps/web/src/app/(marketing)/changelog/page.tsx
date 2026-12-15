import { buildLocalizedMarketingMetadata } from "@/features/marketing/localization";
import {
  ChangelogIndexClient,
  listPublishedChangelogEntries,
} from "@/features/marketing/changelog";

export const metadata = buildLocalizedMarketingMetadata({
  path: "/changelog",
  title: "Changelog — The Evolution Journal | Arclivo School Cloud",
  description:
    "Chronological public release notes grounded in verified Arclivo School Cloud milestones across ERP, Website Studio, Mobile previews, and Security.",
  hasHindiTranslation: true,
});

export default function ChangelogRoute() {
  const entries = listPublishedChangelogEntries();
  return <ChangelogIndexClient entries={entries} />;
}
