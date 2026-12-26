import type { Metadata } from "next";
import {
  ChangelogIndexClient,
  listPublishedChangelogEntries,
} from "@/features/marketing/changelog";

export const metadata: Metadata = {
  title: "Product Updates & Release Notes | Arclivo School Cloud",
  description:
    "Verified product updates, enhancements, and release notes for Arclivo School Cloud.",
  alternates: { canonical: "/updates" },
};

export default function UpdatesRoute() {
  return <ChangelogIndexClient entries={listPublishedChangelogEntries()} />;
}
