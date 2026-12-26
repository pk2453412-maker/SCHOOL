import type { Metadata } from "next";
import { ThankYouConfirmationPage } from "@/features/marketing/forms/ThankYouConfirmationPage";

export const metadata: Metadata = {
  title: "Partner Information | Arclivo School Cloud",
  description: "Next steps following your Arclivo Sales Partner onboarding inquiry.",
  robots: { index: false, follow: true },
};

export default function ThankYouPartnerRoute() {
  return <ThankYouConfirmationPage category="partner" />;
}
