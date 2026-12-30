import type { GuideLanguage, GuideText } from "./support-topics";
import type { ProductAssistantAnswer } from "./assistant-engine";

const t = (en: string, hi: string, hinglish: string): GuideText => ({ en, hi, hinglish });
export const diagnosticLabels = {
  use: t("Use issue summary", "समस्या का सार जोड़ें", "Issue summary jodein"),
  steps: t("Steps tried", "आज़माए गए कदम", "Kya try kiya"),
  stuck: t("Still need assistance?", "अभी भी दिक्कत है?", "Ab bhi dikkat hai?"),
  handoff: t("Get support", "सहायता लें", "Support se baat karein"),
};
export const issueLabels = {
  "401": t("401 · Sign-in required", "401 · लॉगिन ज़रूरी है", "401 · Login zaroori hai"),
  "403": t("403 · Access denied", "403 · अनुमति नहीं मिली", "403 · Access nahi mila"),
  "429": t("429 · Too many requests", "429 · बहुत अधिक अनुरोध", "429 · Bahut requests"),
  "500": t("500 · Server error", "500 · सर्वर त्रुटि", "500 · Server error"),
  "503": t("503 · Service unavailable", "503 · सेवा उपलब्ध नहीं है", "503 · Service unavailable"),
  login: t("Login failed", "लॉगिन विफल", "Login nahi hua"),
  otp: t("OTP expired or invalid", "ओटीपी अमान्य है या समय समाप्त", "OTP invalid ya expire ho gaya"),
  payment: t("Payment pending or failed", "भुगतान लंबित या विफल", "Payment pending ya fail hua"),
  receipt: t("Receipt download failed", "रसीद डाउनलोड नहीं हुई", "Receipt download nahi hui"),
};
export type Issue = keyof typeof issueLabels;
export const issueQuery: Record<Issue, string> = {
  "401": "HTTP 401",
  "403": "HTTP 403",
  "429": "HTTP 429",
  "500": "HTTP 500",
  "503": "HTTP 503",
  login: "login help",
  otp: "OTP expired",
  payment: "payment pending",
  receipt: "receipt download failed",
};
// Never use recognized text as a prompt, title, ticket, URL, or credential.
export function detectIssues(text: string): Issue[] {
  const clean = text.slice(0, 12000).normalize("NFKC").toLowerCase();
  const found = new Set<Issue>();
  for (const match of clean.matchAll(
    /(?:\b(?:http|error|status code)|त्रुटि|एरर)\s*[:#-]?\s*(401|403|429|500|503)\b|^\s*(401|403|429|500|503)\s*$/gm,
  )) {
    found.add((match[1] ?? match[2]) as Issue);
  }
  if (/access denied|403 forbidden|अनुमति नहीं मिली|प्रवेश निषेध/.test(clean)) found.add("403");
  if (/too many requests|बहुत अधिक अनुरोध/.test(clean)) found.add("429");
  if (/service unavailable|सेवा उपलब्ध नहीं/.test(clean)) found.add("503");
  if (/invalid credentials|login failed|incorrect password|गलत पासवर्ड|लॉगिन विफल/.test(clean))
    found.add("login");
  if (
    /(?:invalid|expired) (?:otp|verification code)|(?:otp|ओटीपी).{0,20}(?:invalid|expired?|गलत|अमान्य|समाप्त)/.test(
      clean,
    )
  )
    found.add("otp");
  if (/(?:payment|भुगतान).{0,15}(?:failed|pending|लंबित|विफल)/.test(clean)) found.add("payment");
  if (
    /(?:receipt|रसीद).{0,20}(?:download failed|डाउनलोड नहीं)|failed to download receipt/.test(clean)
  )
    found.add("receipt");
  return [...found];
}

const summaries: Record<string, GuideText> = {
  login: issueLabels.login,
  otp: t("Sign-in code issue", "लॉगिन कोड की समस्या", "Login code mein dikkat"),
  "otp-help": t("OTP still missing", "ओटीपी अब भी नहीं मिला", "OTP ab bhi nahi mila"),
  "subscription-payment": t(
    "Pending subscription payment",
    "सब्सक्रिप्शन भुगतान लंबित है",
    "Subscription payment pending hai",
  ),
  receipts: t("Fee receipt help", "फीस रसीद में मदद चाहिए", "Fee receipt mein help chahiye"),
  "receipt-file": t("Receipt PDF will not open", "रसीद की PDF नहीं खुली", "Receipt PDF nahi khuli"),
  recover: t("Password recovery", "पासवर्ड रीसेट में मदद", "Password reset mein help"),
  domain: t("Custom domain setup", "डोमेन सेटअप में मदद", "Domain setup mein help"),
  permissions: t("Portal permissions", "पोर्टल की अनुमतियाँ", "Portal access mein help"),
  workspace: t("Workspace access", "कार्यस्थान की पहुँच", "Workspace access mein help"),
  "service-error": t("Service error", "सेवा त्रुटि", "Service error"),
  billing: t("Subscription billing", "सब्सक्रिप्शन बिलिंग", "Subscription billing"),
  invoice: t("Invoice help", "बिल में मदद चाहिए", "Invoice mein help"),
};
const checkedAccess = t(
  "I checked my school and role",
  "मैंने स्कूल और भूमिका जाँची",
  "Maine school aur role check kiye",
);
const checkedStatus = t(
  "I checked service status",
  "मैंने सेवा की स्थिति जाँची",
  "Maine service status check kiya",
);
const checkedOtp = t("I tried resending the code", "मैंने कोड फिर मँगाया", "Maine code resend kiya");
const triedSteps: Record<string, GuideText> = {
  permissions: checkedAccess,
  workspace: checkedAccess,
  login: checkedAccess,
  "service-error": checkedStatus,
  "429": t(
    "I waited for the retry timer",
    "मैंने टाइमर पूरा होने तक इंतज़ार किया",
    "Maine retry timer ka wait kiya",
  ),
  otp: checkedOtp,
  "otp-help": checkedOtp,
  receipts: t(
    "I checked the payment status",
    "मैंने भुगतान की स्थिति जाँची",
    "Maine payment status check kiya",
  ),
  "receipt-file": t("I checked Downloads", "मैंने डाउनलोड फ़ोल्डर देखा", "Maine Downloads check kiya"),
  "subscription-payment": t("I checked Billing", "मैंने बिलिंग देखी", "Maine Billing check ki"),
};
// Only reviewed labels are eligible. The user can fill in what they actually tried.
export function issueSummary(
  response: ProductAssistantAnswer | undefined,
  l: GuideLanguage,
  tried = false,
) {
  if (
    !response?.topicId ||
    response.blockedPromptInjection ||
    response.topicId === "payment-pending"
  )
    return;
  const label = response.issue ? issueLabels[response.issue] : summaries[response.topicId];
  if (!label) return;
  const subject = label[l] + (response.device ? " · " + response.device : "");
  const step = (triedSteps[response.issue ?? ""] ?? triedSteps[response.topicId])?.[l];
  return {
    subject,
    step,
    body: subject + "\n" + diagnosticLabels.steps[l] + " — " + (tried && step ? step : ""),
  };
}

export function screenshotEnabled(stage: string | undefined, workspace: boolean) {
  return stage === "all" || (stage === "staff" && workspace);
}
