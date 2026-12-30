// Gemini-assisted editorial copy, checked against the original public FAQs.
// Visitors get published text locally. No visitor request goes to Gemini.
export type GuideLanguage = "en" | "hi" | "hinglish";
export type GuideText = Record<GuideLanguage, string>;
export interface AssistantCitationLink {
  label: string;
  href: string;
}

export type TopicOwner = "Support" | "Sales" | "Website" | "Academics" | "Finance" | "Product";

export interface Topic {
  owner: TopicOwner;
  revision: number;
  id: string;
  pattern: RegExp;
  answer: GuideText;
  citations: AssistantCitationLink[];
}

export const supportTopics: readonly Topic[] = [
  {
    id: "login",
    owner: "Support",
    revision: 2,
    pattern: /\b(log ?in|sign ?in|password|otp|locked out)\b|पासवर्ड|लॉगिन|लॉग इन/i,
    answer: {
      en: "Use the sign-in link from your school. If you cannot log in, ask the school office to check your portal invite. Keep your password and OTP private.",
      hi: "अपने स्कूल के लिंक से लॉग इन करें। अगर लॉग इन न हो, तो स्कूल कार्यालय से पोर्टल का आमंत्रण जाँचने को कहें। पासवर्ड और OTP किसी को न बताएं।",
      hinglish:
        "Apne school ka sign-in link use karein. Login na ho toh school office se portal invite check karwayein. Password aur OTP kisi se share na karein.",
    },
    citations: [
      { label: "Help center", href: "/help" },
      { label: "Support", href: "/customer-support" },
    ],
  },
  {
    id: "contact",
    owner: "Support",
    revision: 2,
    pattern:
      /\b(human|agent|ticket|support|contact|callback|call back|talk to|baat kar\w*|madad|problem|complaint)\b|संपर्क|सहायता|मदद|बात कर|शिकायत/i,
    answer: {
      en: "For account help, choose your role on the support page. To speak with the Arclivo sales team, request a callback directly.",
      hi: "खाते से जुड़ी मदद के लिए सहायता पेज पर अपनी भूमिका चुनें। आर्कलिवो की सेल्स टीम से बात करने के लिए कॉलबैक का अनुरोध करें।",
      hinglish:
        "Account ki help ke liye support page par apna role chunein. Arclivo ki sales team se baat karne ke liye callback request karein.",
    },
    citations: [
      { label: "Support", href: "/customer-support" },
      { label: "Request a callback", href: "/request-callback" },
    ],
  },
  {
    id: "pricing",
    owner: "Sales",
    revision: 2,
    pattern:
      /\b(price|prices|pricing|costs?|plans?|subscription|quotation|quote|khar[ct]h\w*|paisa|paise|daam|kimat|keemat|charges?)\b|खर्च|कीमत|मूल्य|प्लान|दाम/i,
    answer: {
      en: "Choose your student count, branches, and features on the pricing page to compare plans. For an exact quote, send your requirements to sales.",
      hi: "प्लान की तुलना के लिए प्राइसिंग पेज पर छात्रों की संख्या, शाखाएँ और सुविधाएँ चुनें। सही कीमत जानने के लिए अपनी ज़रूरतें सेल्स टीम को भेजें।",
      hinglish:
        "Pricing page par student count, branches aur features chunein aur plans compare karein. Exact price ke liye sales team ko apni requirements bhejein.",
    },
    citations: [
      { label: "Compare plans", href: "/pricing" },
      { label: "Request a quote", href: "/request-quote" },
      { label: "Cost estimator", href: "/tools/software-cost" },
    ],
  },
  {
    id: "erp-demo",
    owner: "Sales",
    revision: 2,
    pattern: /\b(demo|demonstration|sandbox|try.*erp|walkthrough)\b|डेमो/i,
    answer: {
      en: "Try the live demo using sample school data. Switch between different roles to see what teachers, parents, and administrators can do. You can also book a guided walkthrough.",
      hi: "सैंपल स्कूल डेटा से लाइव डेमो आज़माएँ। भूमिका बदलकर देखें कि शिक्षक, अभिभावक और एडमिन क्या कर सकते हैं। आप टीम के साथ डेमो भी बुक कर सकते हैं।",
      hinglish:
        "Sample school data ke saath live demo try karein. Role switch karke dekhein ki teachers, parents aur admins kya kar sakte hain. Team ke saath guided demo bhi book kar sakte hain.",
    },
    citations: [
      { label: "Try the demo", href: "/demo/school" },
      { label: "Book a demo", href: "/book-demo" },
    ],
  },
  {
    id: "school-website",
    owner: "Website",
    revision: 2,
    pattern: /\b(web ?site|domain|templates?)\b|वेबसाइट|डोमेन/i,
    answer: {
      en: "Choose a template in School Studio, add your logo, and preview your school colours without signing in. The website builder also supports verified custom domains.",
      hi: "School Studio में बिना साइन इन किए टेम्पलेट चुनें, लोगो जोड़ें और स्कूल के रंगों का प्रीव्यू देखें। वेबसाइट पर अपना सत्यापित डोमेन भी लगा सकते हैं।",
      hinglish:
        "School Studio mein bina sign in kiye template chunein, logo add karein aur school ke colours preview karein. Verified custom domain bhi jod sakte hain.",
    },
    citations: [
      { label: "Website studio", href: "/studio/website" },
      { label: "Templates", href: "/templates" },
      { label: "Website builder", href: "/products/website-builder" },
    ],
  },
  {
    id: "iphone-pwa",
    owner: "Product",
    revision: 3,
    pattern: /\b(iphone|ios|ipa|pwa|safari)\b|आईफोन|आईफ़ोन/i,
    answer: {
      en: "If your school has enabled its web app, open it on your iPhone. Choose Safari Share, then tap Add to Home Screen to save it as a web app.",
      hi: "अगर स्कूल ने वेब ऐप चालू किया है, तो उसे iPhone पर Safari में खोलें। Share पर टैप करके Add to Home Screen चुनें।",
      hinglish:
        "Agar school ne web app enable kiya hai, toh iPhone par Safari mein kholein. Share par tap karein, phir Add to Home Screen chunein.",
    },
    citations: [
      { label: "Mobile preview", href: "/studio/mobile-app" },
      { label: "Help center", href: "/help" },
    ],
  },
  {
    id: "android-apk",
    owner: "Product",
    revision: 3,
    pattern: /\b(android|apk|play store|apps?|application|mobile)\b|एंड्रॉइड|एंड्रॉयड|ऐप|मोबाइल/i,
    answer: {
      en: "Preview an app with your school’s name, colours, and logo in School Studio. Android downloads require a published school build. Use the school’s official link if available.",
      hi: "School Studio में स्कूल के नाम, रंगों और लोगो के साथ ऐप का प्रीव्यू देखें। Android ऐप स्कूल के प्रकाशित करने के बाद ही डाउनलोड होगा। स्कूल का आधिकारिक लिंक उपलब्ध हो तो वही इस्तेमाल करें।",
      hinglish:
        "School Studio mein school ke naam, colours aur logo ke saath app preview karein. Android app publish hone ke baad hi download kar sakte hain. School ka official link available ho toh wahi use karein.",
    },
    citations: [
      { label: "App preview", href: "/studio/mobile-app" },
      { label: "Mobile apps", href: "/products/mobile-apps" },
    ],
  },
  {
    id: "attendance",
    owner: "Academics",
    revision: 2,
    pattern: /\b(attendance|attendence|unmarked|absent|leave|hazri|hajri)\b|उपस्थिति|हाज़िरी|अटेंडेंस/i,
    answer: {
      en: "Teachers can record daily and period attendance for their classes. An unmarked entry stays unmarked until a teacher updates it.",
      hi: "शिक्षक अपनी कक्षा की उपस्थिति दिन या पीरियड के हिसाब से दर्ज कर सकते हैं। जो एंट्री खाली है, वह शिक्षक के अपडेट करने तक खाली ही रहेगी।",
      hinglish:
        "Teachers apni classes ki daily aur period-wise attendance laga sakte hain. Teacher ke update karne tak khali entry unmarked hi rahegi.",
    },
    citations: [
      { label: "Attendance", href: "/products/attendance" },
      { label: "Try the demo", href: "/demo/school" },
    ],
  },
  {
    id: "finance-fees",
    owner: "Finance",
    revision: 2,
    pattern: /\b(financ\w*|fees?|accounts?|accounting|payroll|receipts?|kist)\b|शुल्क|फीस|फ़ीस|रसीद/i,
    answer: {
      en: "Schools can set fee instalments and concessions, issue receipts, and track payments. Try the fee calculator using sample figures.",
      hi: "स्कूल फीस की किस्तें और छूट तय कर सकते हैं, रसीदें जारी कर सकते हैं और भुगतान देख सकते हैं। सैंपल रकम डालकर फीस कैलकुलेटर आज़माएँ।",
      hinglish:
        "School fees ki kistein aur concessions set kar sakta hai, receipts issue kar sakta hai aur payments track kar sakta hai. Sample amounts se fee calculator try karein.",
    },
    citations: [
      { label: "Fees and finance", href: "/products/finance" },
      { label: "Fee calculator", href: "/tools/fee-calculator" },
      { label: "Payroll", href: "/products/hr-payroll" },
    ],
  },
  {
    id: "docs-and-academy",
    owner: "Product",
    revision: 2,
    pattern:
      /\b(docs?|documentation|academy|tutorials?|videos?|getting started|training)\b|अकादमी|दस्तावेज़/i,
    answer: {
      en: "Start with a guide for your role, then use the documentation for setup and Arclivo Academy for step-by-step lessons.",
      hi: "अपनी भूमिका की गाइड से शुरू करें। सेटअप के लिए दस्तावेज़ देखें और हर चरण सीखने के लिए Arclivo Academy खोलें।",
      hinglish:
        "Apne role ki guide se shuru karein. Setup ke liye documentation aur step-by-step lessons ke liye Arclivo Academy dekhein.",
    },
    citations: [
      { label: "Get started", href: "/getting-started" },
      { label: "Docs", href: "/docs" },
      { label: "Arclivo Academy", href: "/academy" },
    ],
  },
  {
    id: "security-and-status",
    owner: "Product",
    revision: 2,
    pattern: /\b(secur\w*|rls|status|uptime|incident|backups?|disclosure|privacy)\b|स्थिति|सुरक्षा/i,
    answer: {
      en: "The Trust Center explains how access and school data are protected. Check the status page to view current service availability.",
      hi: "स्कूल का डेटा और अकाउंट ऐक्सेस कैसे सुरक्षित रखे जाते हैं, यह Trust Center में देखें। सेवा अभी उपलब्ध है या नहीं, इसके लिए स्टेटस पेज देखें।",
      hinglish:
        "Trust Center mein dekhein ki access aur school data kaise protect hote hain. Service abhi available hai ya nahi, iske liye status page dekhein.",
    },
    citations: [
      { label: "Trust Center", href: "/security" },
      { label: "Service status", href: "/status" },
      { label: "Data protection", href: "/data-protection" },
    ],
  },
  {
    id: "changelog-implementation",
    owner: "Product",
    revision: 2,
    pattern:
      /\b(changelog|release|roadmap|implement\w*|onboard\w*|migr\w*|csv import|checklist|setup|shift|import)\b|रोडमैप|सेटअप|माइग्रेशन/i,
    answer: {
      en: "Use the implementation checklist to plan setup, prepare CSV files, and review readiness before moving your school’s data.",
      hi: "सेटअप की योजना बनाने और CSV फ़ाइलें तैयार करने के लिए इम्प्लीमेंटेशन चेकलिस्ट देखें। स्कूल का डेटा ट्रांसफ़र करने से पहले इसी सूची से तैयारी जाँचें।",
      hinglish:
        "Implementation checklist se setup plan karein aur CSV files taiyar karein. School ka data transfer karne se pehle isi checklist se readiness check karein.",
    },
    citations: [
      { label: "Implementation", href: "/implementation" },
      { label: "Updates", href: "/changelog" },
      { label: "Roadmap", href: "/roadmap" },
    ],
  },
  {
    id: "what-is-arclivo",
    owner: "Product",
    revision: 2,
    pattern:
      /\b(what is arclivo|what does arclivo|arclivo kya|connected campus|overview|features?|erp)\b|आर्कलिवो क्या|फीचर|सुविधा|ईआरपी/i,
    answer: {
      en: "Arclivo brings admissions, attendance, fees, and exams together in a school ERP. You can also design a school website and preview a branded app.",
      hi: "आर्कलिवो में प्रवेश, उपस्थिति, फीस और परीक्षाएँ एक ही स्कूल ERP में सँभाल सकते हैं। आप स्कूल की वेबसाइट बना सकते हैं और अपने ब्रांड के ऐप का प्रीव्यू देख सकते हैं।",
      hinglish:
        "Arclivo mein admissions, attendance, fees aur exams ek jagah manage kar sakte hain. School ki website design karein aur apne brand ke app ka preview dekhein.",
    },
    citations: [
      { label: "Overview", href: "/product" },
      { label: "Product tour", href: "/tour" },
      { label: "School Studio", href: "/studio" },
    ],
  },
];
