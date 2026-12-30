import type { GuideText } from "./support-topics";

export const departmentCodes = [
  "SALES",
  "BILLING",
  "TECHNICAL",
  "WEBSITE",
  "PARTNERSHIPS",
  "GENERAL",
] as const;
export type Department = (typeof departmentCodes)[number];

export const departments: Record<Department, GuideText> = {
  SALES: { en: "Sales & demos", hi: "सेल्स और डेमो", hinglish: "Sales aur demo" },
  BILLING: { en: "Billing & payments", hi: "बिलिंग और भुगतान", hinglish: "Billing aur payment" },
  TECHNICAL: { en: "Technical support", hi: "तकनीकी सहायता", hinglish: "Technical help" },
  WEBSITE: { en: "Website team", hi: "वेबसाइट टीम", hinglish: "Website team" },
  PARTNERSHIPS: { en: "Partnerships", hi: "साझेदारी", hinglish: "Partnerships" },
  GENERAL: { en: "General support", hi: "सामान्य सहायता", hinglish: "General help" },
};

// Suggest locally. The visitor reviews this choice before sharing any details.
export function suggestDepartment(question: string, topic?: string): Department {
  if (topic === "service-error" || topic === "permissions" || topic === "workspace")
    return "TECHNICAL";
  if (topic === "payment-pending" || topic === "subscription-payment" || topic === "school-payment")
    return "BILLING";
  if (topic === "otp" || topic === "otp-help" || topic === "receipt-file") return "TECHNICAL";
  if (/\b(partner\w*|reseller\w*|distributor\w*)\b|साझेदारी|पार्टनर/i.test(question))
    return "PARTNERSHIPS";
  if (
    /\b(refund|payment|billing|charged|invoice|receipt|transaction|bhugtan)\b|भुगतान|रिफंड|बिलिंग|रसीद/i.test(
      question,
    )
  )
    return "BILLING";
  if (
    /\b(pric\w*|cost|quote|quotation|demo|sales|purchase|buy|kharcha|daam)\b|डेमो|कीमत|दाम|खर्च/i.test(
      question,
    )
  )
    return "SALES";
  if (/\b(website|domain|dns|template\w*)\b|वेबसाइट|डोमेन/i.test(question)) return "WEBSITE";
  if (
    /\b(error|bug|technical|crash\w*|login|password|broken|not working)\b|लॉगिन|तकनीकी|पासवर्ड/i.test(
      question,
    )
  )
    return "TECHNICAL";
  switch (topic) {
    case "pricing":
    case "erp-demo":
    case "changelog-implementation":
      return "SALES";
    case "billing":
    case "receipts":
    case "invoice":
    case "finance-fees":
      return "BILLING";
    case "school-website":
    case "domain":
    case "publish":
      return "WEBSITE";
    case "android-apk":
    case "iphone-pwa":
    case "login":
    case "school-code":
    case "recover":
    case "security-and-status":
      return "TECHNICAL";
    default:
      return "GENERAL";
  }
}
