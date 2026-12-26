import type { Metadata } from "next";
import { ThankYouConfirmationPage } from "@/features/marketing/forms/ThankYouConfirmationPage";

export const metadata: Metadata = {
  title: "Contact Confirmation | Arclivo School Cloud",
  description: "Next steps after submitting an institutional inquiry to ArclivoLabs.",
  robots: { index: false, follow: true },
};

export default function ThankYouContactRoute() {
  return <ThankYouConfirmationPage category="contact" />;
}
