import type { GuideArticle } from "./guide-articles";

// Keep translations and source reviews together. resolveArticle removes changed sources.
function article(
  id: string,
  source: string,
  label: [string, string, string],
  aliases: string[],
  steps: [string, string, string],
  sourceReview = "2026-12-12",
): GuideArticle {
  const translate = ([en, hi, hinglish]: [string, string, string]) => ({ en, hi, hinglish });
  return {
    id,
    source,
    sourceReview,
    revision: 1,
    owner: "Support",
    label: translate(label),
    aliases,
    answer: translate(steps),
  };
}

export const additionalGuides = [
  article(
    "workspace",
    "school-login-and-workspace-switching",
    ["Switch workspace", "कार्यस्थल बदलें", "Workspace badalna"],
    ["switch branch", "change role", "branch badalna", "भूमिका बदलें", "दूसरी शाखा", "switch roles"],
    [
      "Sign in to your school. Use the workspace switcher at the top to select an assigned role or branch. If it is missing, check the school you selected.",
      "स्कूल में लॉगिन करें। ऊपर से कार्यस्थल चुनकर अपनी भूमिका या शाखा बदलें। विकल्प न मिले तो चुना हुआ स्कूल जाँचें।",
      "School login ke baad upar workspace switcher se assigned role ya branch chunein. Option na mile toh school check karein.",
    ],
  ),
  article(
    "classes",
    "class-section-and-subject-setup",
    ["Create a section", "सेक्शन बनाएँ", "Section banana"],
    ["add section", "create class", "add subject", "class banana", "विषय जोड़ें", "कक्षा बनाएँ"],
    [
      "Select the active academic session. Open Classes, select the grade and add its sections. In Subjects, map compulsory and elective groups. Archived sessions cannot be edited.",
      "सक्रिय सत्र चुनें। Classes में कक्षा चुनकर सेक्शन जोड़ें। Subjects में अनिवार्य और वैकल्पिक विषय तय करें। पुराने बंद सत्र में बदलाव नहीं होगा।",
      "Active session chunein. Classes mein grade aur sections banayein. Subjects mein compulsory aur elective groups jodein. Archived session edit nahi hoga.",
    ],
  ),
  article(
    "mark-attendance",
    "recording-daily-and-period-attendance",
    ["Mark attendance", "उपस्थिति दर्ज करें", "Attendance lagana"],
    [
      "take attendance",
      "attendance kaise lagau",
      "hajri lagana",
      "attendance lagani",
      "attendance kaise lagaye",
      "हाजिरी लगाएं",
      "उपस्थिति कैसे लगाएं",
    ],
    [
      "Open Attendance, choose today's class or period and check approved leave. Mark each entry Present, Absent or Late. Review the list before submitting. A calendar holiday blocks submission.",
      "Attendance में आज की कक्षा या पीरियड चुनें। स्वीकृत छुट्टियाँ जाँचें। उपस्थित, अनुपस्थित या देर से आने की स्थिति भरें और जाँचकर जमा करें। अवकाश के दिन रजिस्टर जमा नहीं होगा।",
      "Attendance mein aaj ki class ya period chunein. Approved leave check karein. Present, Absent ya Late mark karke list verify aur submit karein. Holiday par submission band hota hai.",
    ],
  ),
  article(
    "grade-work",
    "grading-student-submissions-with-rubrics",
    ["Grade submissions", "होमवर्क जाँचें", "Homework check karna"],
    [
      "grade homework",
      "check homework",
      "rubric",
      "homework marks",
      "assignment grading",
      "होमवर्क जांचें",
      "असाइनमेंट जाँचें",
    ],
    [
      "Open LMS → Submissions and choose an assignment. Review the submitted work, enter points within each criterion's range and publish feedback. Locked marks cannot sync to an exam sheet.",
      "LMS → Submissions में असाइनमेंट और जमा काम देखें। हर मानदंड की सीमा में अंक दें और प्रतिक्रिया प्रकाशित करें। लॉक किए अंक परीक्षा शीट में नहीं जुड़ेंगे।",
      "LMS → Submissions mein assignment aur submitted work dekhein. Har criterion ki limit mein marks dekar feedback publish karein. Locked marks exam sheet mein sync nahi honge.",
    ],
  ),
  article(
    "quiz",
    "running-server-timed-online-quizzes",
    ["Start a quiz", "क्विज़ शुरू करें", "Quiz dena"],
    ["quiz", "quizzes", "online test", "क्विज", "ऑनलाइन टेस्ट"],
    [
      "Open Student → Quizzes during the attempt window. Save before the server deadline. Answer explanations follow the release settings. Staff set the window under LMS → Quizzes.",
      "तय समय में Student → Quizzes खोलें। सर्वर की समय सीमा से पहले काम सेव करें। उत्तर की व्याख्या तय समय पर मिलती है। अधिकृत स्टाफ LMS → Quizzes में समय तय करता है।",
      "Attempt window mein Student → Quizzes kholein. Server deadline se pehle save karein. Explanations release settings par milengi. Staff LMS → Quizzes mein timing set karta hai.",
    ],
  ),
  article(
    "edit-site",
    "editing-your-school-website-safely",
    ["Edit website draft", "वेबसाइट ड्राफ्ट बदलें", "Website edit karna"],
    ["edit website", "website editor", "edit page", "वेबसाइट बदलें", "वेबसाइट एडिट"],
    [
      "Open Website → Builder and select the page. Edit the section text, template or branding. Check the saved draft before review. Custom scripts are rejected.",
      "Website → Builder में पेज चुनें। टेक्स्ट, टेम्पलेट या ब्रांडिंग बदलें। समीक्षा से पहले सेव हुआ ड्राफ्ट जाँचें। कस्टम स्क्रिप्ट स्वीकार नहीं होती।",
      "Website → Builder mein page chunein. Text, template ya branding badlein. Review se pehle saved draft dekhein. Custom scripts allowed nahi hain.",
    ],
  ),
  article(
    "permissions",
    "managing-school-roles-and-permissions",
    ["Review role permissions", "भूमिका की अनुमति जाँचें", "Role permission dekhna"],
    [
      "manage permissions",
      "assign role",
      "permission denied",
      "access denied",
      "403",
      "अनुमति नहीं",
      "access nahi",
      "permission kaise",
    ],
    [
      "Check the active branch and role. An authorized administrator can review Settings → Roles and the branch scope. Restricted permissions may need the owner. Choosing a guide never changes access.",
      "सक्रिय शाखा और भूमिका जाँचें। अधिकृत एडमिन Settings → Roles में शाखा और अनुमति देख सकते हैं। कुछ बदलाव मालिक ही कर सकते हैं। गाइड चुनने से पहुँच नहीं बदलती।",
      "Active branch aur role check karein. Authorized admin Settings → Roles mein branch scope dekhein. Restricted permission ke liye owner se baat karein. Guide chunne se access nahi badalta.",
    ],
  ),
  article(
    "branches",
    "configuring-school-branches-and-sessions",
    ["Add campus branch", "शाखा जोड़ें", "Branch banana"],
    ["add branch", "create branch", "new campus", "branch session", "नई शाखा", "नया सत्र"],
    [
      "Open Settings → Branches. Create the branch, link its academic session and assign the coordinator. If the branch limit is reached, check the subscription with platform support.",
      "Settings → Branches में शाखा बनाएँ। शाखा से सत्र जोड़ें और समन्वयक चुनें। सीमा पूरी होने पर प्लेटफ़ॉर्म सहायता से प्लान जाँचें।",
      "Settings → Branches mein branch banayein. Academic session link karke coordinator assign karein. Limit aaye toh platform support se plan check karwayein.",
    ],
  ),
  article(
    "automation",
    "configuring-school-automation-workflows",
    ["Set up automation", "ऑटोमेशन बनाएँ", "Automation lagana"],
    ["automation", "workflow trigger", "automatic reminders", "ऑटोमेशन"],
    [
      "Choose a template in Automation. Check trigger conditions and communication consent, then publish and review execution logs. Paused or invalid workflows do not run.",
      "Automation में टेम्पलेट चुनें। शर्तें और संदेश की सहमति जाँचकर प्रकाशित करें। लॉग देखें। रोके गए या अमान्य नियम नहीं चलेंगे।",
      "Automation mein template chunein. Trigger aur message consent check karke publish karein. Execution logs dekhein. Paused ya invalid workflow nahi chalega.",
    ],
  ),
  article(
    "reports",
    "exporting-analytics-reports-safely",
    ["Export reports", "रिपोर्ट निर्यात करें", "Report export karna"],
    ["export report", "analytics export", "download report", "csv export", "रिपोर्ट डाउनलोड"],
    [
      "Open your authorized Analytics dashboard and filter by branch, term or cohort. Check the filtered rows, then use Reports → Exports for a summary.",
      "Analytics में अपनी शाखा, सत्र या समूह चुनें। परिणाम जाँचें और सारांश के लिए Reports → Exports खोलें।",
      "Analytics mein branch, term ya group filter karein. Rows verify karke summary ke liye Reports → Exports kholein.",
    ],
  ),
  article(
    "two-factor",
    "managing-sessions-and-two-factor-authentication",
    ["Two-factor security", "दो चरणों की सुरक्षा", "2FA lagana"],
    ["2fa", "two factor", "sign out devices", "logout devices", "दूसरे डिवाइस", "दो चरण"],
    [
      "Open Account → Security or mobile Settings. Enable two-factor verification where available. Review signed-in devices and revoke old sessions. Never share a code.",
      "Account → Security या मोबाइल Settings खोलें। उपलब्ध हो तो दो चरणों वाला सत्यापन चालू करें। पुराने डिवाइस की पहुँच हटाएँ। कोड किसी को न दें।",
      "Account → Security ya mobile Settings mein 2FA available ho toh enable karein. Purane devices ki sessions revoke karein. Code share na karein.",
    ],
  ),
  article(
    "family-dashboard",
    "parent-attendance-notices-and-fee-receipts",
    ["Child attendance", "बच्चे की उपस्थिति", "Bachche ki attendance"],
    [
      "child attendance",
      "parent notices",
      "guardian attendance",
      "बच्चे की हाजिरी",
      "parent dashboard",
    ],
    [
      "Sign in as a guardian and select the linked child at the top. Open Attendance, Notices, Examinations or Fee Receipts. Ask the school to check guardian linkage if a child is missing.",
      "अभिभावक खाते में ऊपर से जुड़े बच्चे को चुनें। Attendance, Notices, Examinations या Fee Receipts खोलें। बच्चा न दिखे तो स्कूल से लिंक जाँचने को कहें।",
      "Parent login mein upar linked child chunein. Attendance, Notices, Examinations ya Fee Receipts dekhein. Child missing ho toh school se linkage verify karwayein.",
    ],
    "2026-12-20",
  ),
  article(
    "return-book",
    "reviewing-library-catalog-and-returns",
    ["Return a library book", "किताब वापस लें", "Book return karna"],
    ["return book", "book return", "library return", "किताब लौटाना", "पुस्तक वापसी"],
    [
      "Open Library and verify the exact copy by its barcode. Record the return and recheck the borrowing limit. Check shelf verification logs for an outstanding copy.",
      "Library में बारकोड से सही प्रति जाँचें। वापसी दर्ज कर उधार सीमा फिर देखें। बकाया प्रति के लिए शेल्फ जाँच का रिकॉर्ड देखें।",
      "Library mein barcode se copy verify karein. Return record karke borrowing limit check karein. Outstanding copy ke liye shelf verification logs dekhein.",
    ],
    "2026-12-20",
  ),
  article(
    "routes",
    "transport-routes-stops-and-driver-lists",
    ["Set bus stops", "बस स्टॉप बनाएँ", "Bus stop jodna"],
    ["bus stops", "bus stop", "assign driver", "bus route", "बस स्टॉप", "ड्राइवर जोड़ें"],
    [
      "Check vehicle details in Fleet Management. In Routes, order pickup and drop stops, map riders to stops and verify driver assignments. Static stop timings work without GPS.",
      "Fleet Management में वाहन जाँचें। Routes में पिकअप और ड्रॉप स्टॉप क्रम से जोड़ें। यात्रियों और ड्राइवर की नियुक्ति जाँचें। तय समय के लिए GPS आवश्यक नहीं है।",
      "Fleet Management mein vehicle check karein. Routes mein pickup aur drop stops order mein lagayein. Riders aur assigned driver verify karein. Fixed timings ke liye GPS zaroori nahi hai.",
    ],
    "2026-12-20",
  ),
];
