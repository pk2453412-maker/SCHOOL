import type { Metadata } from "next";
import { BlogIndexPage } from "@/features/marketing/blog/BlogIndexPage";

export const metadata: Metadata = {
  title: "Blog & Practical School Guides | Arclivo School Cloud",
  description:
    "Ten practical guides covering school ERP evaluation, digital attendance registers, fee ledgers, exam moderation, multi-branch operations, and ERP rollout preparation.",
  alternates: { canonical: "/blog" },
};

export default function BlogRoute() {
  return <BlogIndexPage />;
}
