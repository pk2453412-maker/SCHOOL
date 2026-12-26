import type { Metadata } from "next";
import { ThankYouConfirmationPage } from "@/features/marketing/forms/ThankYouConfirmationPage";

export const metadata: Metadata = {
  title: "Callback Enquiry Received | Arclivo School Cloud",
  description: "Next steps following your Arclivo callback coordination request.",
  robots: { index: false, follow: true },
};

export default function ThankYouCallbackRoute() {
  return <ThankYouConfirmationPage category="callback" />;
}
