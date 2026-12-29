// Shared by the local guide and the developer preview. Only this reviewed copy
// can be passed to Gemini. Free-form questions never leave the widget.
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
    revision: 1,
    pattern: /\b(log ?in|sign ?in|password|otp|locked out)\b|पासवर्ड|लॉगिन|लॉग इन/i,
    answer: {
      en: "Use the sign-in link from your school. If you can’t get in, ask the school office to check your portal invite. Keep your password and OTP private.",
      hi: "अपने स्कूल के लिंक से लॉग इन करें। दिक्कत हो तो स्कूल कार्यालय से पोर्टल का आमंत्रण जाँचने को कहें। पासवर्ड और OTP साझा न करें।",
      hinglish:
        "School ke link se login karein. Agar login nahi ho raha hai, school office se portal invite check karwayein. Password ya OTP share na karein.",
    },
    citations: [
      { label: "Help center", href: "/help" },
      { label: "Support", href: "/customer-support" },
    ],
  },
  {
    id: "contact",
    owner: "Support",
    revision: 1,
    pattern:
      /\b(human|agent|ticket|support|contact|callback|call back|talk to|baat kar\w*|madad|problem|complaint)\b|संपर्क|सहायता|मदद|बात कर|शिकायत/i,
    answer: {
      en: "For account help, choose your role on the support page. To speak with the Arclivo sales team, request a callback.",
      hi: "खाते से जुड़ी मदद के लिए सहायता पेज पर अपनी भूमिका चुनें। सेल्स टीम से बात करने के लिए कॉलबैक का अनुरोध करें।",
      hinglish:
        "Account ki help ke liye support page par apna role chunein. Sales team se baat karne ke liye callback request karein.",
    },
    citations: [
      { label: "Support", href: "/customer-support" },
      { label: "Request a callback", href: "/request-callback" },
    ],
  },
  {
    id: "pricing",
    owner: "Sales",
    revision: 1,
    pattern:
      /\b(price|prices|pricing|costs?|plans?|subscription|quotation|quote|khar[ct]h\w*|paisa|paise|daam|kimat|keemat|charges?)\b|खर्च|कीमत|मूल्य|प्लान|दाम/i,
    answer: {
      en: "Choose your student count, branches and features on the pricing page to compare plans. For an exact quote, send your requirements to sales.",
      hi: "प्लान की तुलना के लिए छात्रों की संख्या, शाखाएँ और सुविधाएँ चुनें। सही कीमत के लिए सेल्स टीम से कोटेशन माँगें।",
      hinglish:
        "Pricing page par students ki sankhya, branches aur features select karke plans compare karein. Exact price ke liye sales team se quote maangein.",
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
    revision: 1,
    pattern: /\b(demo|demonstration|sandbox|try.*erp|walkthrough)\b|डेमो/i,
    answer: {
      en: "Try the live demo with sample school data. Switch between roles to see what teachers, parents and administrators can do. You can also book a guided walkthrough.",
      hi: "नमूना डेटा के साथ लाइव डेमो आज़माएँ। शिक्षक, अभिभावक और एडमिन की भूमिका बदलकर देखें। आप टीम के साथ डेमो भी बुक कर सकते हैं।",
      hinglish:
        "Sample school data ke saath live demo try karein. Teacher, parent aur admin ka view dekh sakte hain. Team ke saath demo bhi book kar sakte hain.",
    },
    citations: [
      { label: "Try the demo", href: "/demo/school" },
      { label: "Book a demo", href: "/book-demo" },
    ],
  },
  {
    id: "school-website",
    owner: "Website",
    revision: 1,
    pattern: /\b(web ?site|domain|templates?)\b|वेबसाइट|डोमेन/i,
    answer: {
      en: "Choose a template in School Studio, add your logo and preview your school colours without signing in. The website builder also supports verified custom domains.",
      hi: "स्कूल स्टूडियो में बिना लॉगिन के टेम्पलेट चुनें, लोगो लगाएँ और रंग बदलकर देखें। आप अपना सत्यापित डोमेन भी जोड़ सकते हैं।",
      hinglish:
        "School Studio mein bina login ke template chunein, logo lagayein aur colours preview karein. Apna verified domain bhi jod sakte hain.",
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
    revision: 2,
    pattern: /\b(iphone|ios|ipa|pwa|safari)\b|आईफोन|आईफ़ोन/i,
    answer: {
      en: "If your school has enabled its web app, open it on iPhone. Choose Safari Share → Add to Home Screen to save it as a web app.",
      hi: "स्कूल का वेब ऐप उपलब्ध हो तो आईफोन पर सफारी में खोलें। Share → Add to Home Screen चुनें।",
      hinglish:
        "School ka web app available ho to iPhone par Safari mein kholein. Share → Add to Home Screen chunein.",
    },
    citations: [
      { label: "Mobile preview", href: "/studio/mobile-app" },
      { label: "Help center", href: "/help" },
    ],
  },
  {
    id: "android-apk",
    owner: "Product",
    revision: 2,
    pattern: /\b(android|apk|play store|apps?|application|mobile)\b|एंड्रॉइड|एंड्रॉयड|ऐप|मोबाइल/i,
    answer: {
      en: "Preview an app with your school’s name, colours and logo in School Studio. Android downloads require a published school build. Use the school’s official link if available.",
      hi: "स्कूल स्टूडियो में अपने स्कूल के नाम, रंग और लोगो के साथ ऐप का प्रीव्यू देखें। एंड्रॉयड ऐप प्रकाशित होने पर स्कूल का अधिकृत डाउनलोड लिंक ही इस्तेमाल करें।",
      hinglish:
        "School Studio mein naam, colours aur logo ke saath app preview karein. Android app publish hone ke baad school ka approved download link hi use karein.",
    },
    citations: [
      { label: "App preview", href: "/studio/mobile-app" },
      { label: "Mobile apps", href: "/products/mobile-apps" },
    ],
  },
  {
    id: "attendance",
    owner: "Academics",
    revision: 1,
    pattern: /\b(attendance|attendence|unmarked|absent|leave|hazri|hajri)\b|उपस्थिति|हाज़िरी|अटेंडेंस/i,
    answer: {
      en: "Teachers can record daily and period attendance for their classes. An unmarked entry stays unmarked until a teacher updates it.",
      hi: "शिक्षक अपनी कक्षा की दैनिक और पीरियड की उपस्थिति दर्ज कर सकते हैं। खाली प्रविष्टि को अनुपस्थित नहीं गिना जाता।",
      hinglish:
        "Teachers daily aur period-wise attendance laga sakte hain. Khali entry ko absent nahi gina jata.",
    },
    citations: [
      { label: "Attendance", href: "/products/attendance" },
      { label: "Try the demo", href: "/demo/school" },
    ],
  },
  {
    id: "finance-fees",
    owner: "Finance",
    revision: 1,
    pattern: /\b(financ\w*|fees?|accounts?|accounting|payroll|receipts?|kist)\b|शुल्क|फीस|फ़ीस|रसीद/i,
    answer: {
      en: "Schools can set fee instalments and concessions, issue receipts and track payments. Try the fee calculator with sample figures.",
      hi: "स्कूल शुल्क की किस्तें और छूट तय कर सकते हैं, रसीद दे सकते हैं और भुगतान देख सकते हैं। नमूना राशि से कैलकुलेटर आज़माएँ।",
      hinglish:
        "School fees ki kist aur discount set kar sakta hai, receipts de sakta hai aur payments track kar sakta hai. Sample amounts se calculator try karein.",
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
    revision: 1,
    pattern:
      /\b(docs?|documentation|academy|tutorials?|videos?|getting started|training)\b|अकादमी|दस्तावेज़/i,
    answer: {
      en: "Start with a guide for your role, then use the documentation for setup and Arclivo Academy for step-by-step lessons.",
      hi: "अपनी भूमिका की गाइड से शुरू करें। सेटअप के लिए दस्तावेज़ और अभ्यास के लिए आर्कलिवो अकादमी देखें।",
      hinglish:
        "Apne role ki guide se shuru karein. Setup ke liye docs aur step-by-step lessons ke liye Arclivo Academy dekhein.",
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
    revision: 1,
    pattern: /\b(secur\w*|rls|status|uptime|incident|backups?|disclosure|privacy)\b|स्थिति|सुरक्षा/i,
    answer: {
      en: "The Trust Center explains how access and school data are protected. Check the status page for service availability.",
      hi: "डेटा सुरक्षा और ऐक्सेस की जानकारी ट्रस्ट सेंटर में है। सेवा की उपलब्धता स्टेटस पेज पर देखें।",
      hinglish:
        "Data security aur access ki details Trust Center mein hain. Service availability ke liye status page dekhein.",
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
    revision: 1,
    pattern:
      /\b(changelog|release|roadmap|implement\w*|onboard\w*|migr\w*|csv import|checklist|setup|shift|import)\b|रोडमैप|सेटअप|माइग्रेशन/i,
    answer: {
      en: "Use the implementation checklist to plan setup, prepare CSV files and review readiness before moving your school’s data.",
      hi: "सेटअप की योजना, CSV फ़ाइलों की तैयारी और डेटा ट्रांसफ़र से पहले जाँच के लिए कार्यान्वयन सूची देखें।",
      hinglish:
        "Setup plan karne, CSV files taiyar karne aur data transfer se pehle checks ke liye implementation checklist dekhein.",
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
    revision: 1,
    pattern:
      /\b(what is arclivo|what does arclivo|arclivo kya|connected campus|overview|features?|erp)\b|आर्कलिवो क्या|फीचर|सुविधा|ईआरपी/i,
    answer: {
      en: "Arclivo brings admissions, attendance, fees and exams together in a school ERP. You can also design a school website and preview a branded app.",
      hi: "आर्कलिवो में प्रवेश, उपस्थिति, फीस और परीक्षाएँ एक ही जगह सँभाल सकते हैं। स्कूल की वेबसाइट और ऐप का प्रीव्यू भी देख सकते हैं।",
      hinglish:
        "Arclivo se admissions, attendance, fees aur exams ek jagah manage kar sakte hain. School ki website bana sakte hain aur app ka preview dekh sakte hain.",
    },
    citations: [
      { label: "Overview", href: "/product" },
      { label: "Product tour", href: "/tour" },
      { label: "School Studio", href: "/studio" },
    ],
  },
];
