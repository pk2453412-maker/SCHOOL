import type { Metadata } from "next";
import { ThankYouConfirmationPage } from "@/features/marketing/forms/ThankYouConfirmationPage";

export const metadata: Metadata = {
  title: "Demo Request Confirmation | Arclivo School Cloud",
  description: "Next steps after requesting an Arclivo School Cloud product walkthrough.",
  robots: { index: false, follow: true },
};

export default function ThankYouDemoRoute() {
  return <ThankYouConfirmationPage category="demo" />;
}
