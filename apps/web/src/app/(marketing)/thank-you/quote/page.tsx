import type { Metadata } from "next";
import { ThankYouConfirmationPage } from "@/features/marketing/forms/ThankYouConfirmationPage";

export const metadata: Metadata = {
  title: "Quotation Enquiry Received | Arclivo School Cloud",
  description: "Next steps following your institutional school quotation enquiry.",
  robots: { index: false, follow: true },
};

export default function ThankYouQuoteRoute() {
  return <ThankYouConfirmationPage category="quote" />;
}
