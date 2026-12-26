import type { MarketingFeatureStatus } from "@/features/marketing/config/marketing-config";
import type { LocalizedText } from "@/features/marketing/localization";

export type TourChapterId =
  | "administration"
  | "academics"
  | "teacher"
  | "parent"
  | "student"
  | "fees"
  | "library"
  | "transport"
  | "website"
  | "mobile";

export type TourAudienceRoleId =
  | "all"
  | "owner"
  | "principal"
  | "administrator"
  | "teacher"
  | "parent";

export interface TourMockStep {
  pinLabel: LocalizedText;
  headline: LocalizedText;
  note: LocalizedText;
  sampleRows: readonly { label: string; meta: string; status: string }[];
}

export interface TourChapterEntry {
  id: TourChapterId;
  number: string;
  tourLabel: string;
  deviceType: "desktop" | "tablet" | "mobile";
  routeTag: string;
  title: LocalizedText;
  status: MarketingFeatureStatus;
  problem: LocalizedText;
  workflow: LocalizedText;
  outcome: LocalizedText;
  visualPoints: readonly LocalizedText[];
  interactiveSteps: readonly TourMockStep[];
  relatedHref: string;
  interactiveRoute: string;
  interactiveLabel: LocalizedText;
}

export const TOUR_AUDIENCE_ROLES: readonly {
  id: TourAudienceRoleId;
  label: LocalizedText;
  subtitle: LocalizedText;
  chapterIds: readonly TourChapterId[];
}[] = [
  {
    id: "all",
    label: { en: "Full 10-Tour Showcase", hi: "संपूर्ण 10-टूर यात्रा" },
    subtitle: { en: "Complete 10 guided tours across campus teams", hi: "सभी 10 प्रमुख विद्यालय वर्कफ़्लो" },
    chapterIds: [
      "administration",
      "academics",
      "teacher",
      "parent",
      "student",
      "fees",
      "library",
      "transport",
      "website",
      "mobile",
    ],
  },
  {
    id: "owner",
    label: { en: "School Owner", hi: "विद्यालय संचालक" },
    subtitle: { en: "Governance, fees, operations & school website", hi: "प्रशासन, शुल्क, परिवहन व वेबसाइट" },
    chapterIds: ["administration", "academics", "fees", "library", "transport", "website"],
  },
  {
    id: "principal",
    label: { en: "Principal", hi: "प्रधानाचार्य" },
    subtitle: { en: "Daily campus brief, teachers, students & website approvals", hi: "दैनिक निरीक्षण, शिक्षक व छात्र प्रगति" },
    chapterIds: ["administration", "academics", "teacher", "student", "library", "website"],
  },
  {
    id: "administrator",
    label: { en: "Administrator", hi: "प्रशासक" },
    subtitle: { en: "Admissions, fee counters, library, and bus routing", hi: "प्रवेश, शुल्क रसीद, पुस्तकालय व बस मार्ग" },
    chapterIds: ["administration", "academics", "fees", "library", "transport", "website"],
  },
  {
    id: "teacher",
    label: { en: "Teacher", hi: "शिक्षक" },
    subtitle: { en: "Timetable periods, class registers, homework & mark sheets", hi: "समय-सारणी, उपस्थिति व अंक प्रविष्टि" },
    chapterIds: ["academics", "teacher", "student", "library", "mobile"],
  },
  {
    id: "parent",
    label: { en: "Parent / Guardian", hi: "अभिभावक" },
    subtitle: { en: "Child attendance, homework, receipts, buses & mobile app", hi: "उपस्थिति, गृहकार्य, शुल्क व मोबाइल ऐप" },
    chapterIds: ["parent", "student", "fees", "transport", "mobile"],
  },
] as const;

export const TOUR_CHAPTERS: readonly TourChapterEntry[] = [
  {
    id: "administration",
    number: "01",
    tourLabel: "TOUR 01 · SCHOOL ADMINISTRATION",
    deviceType: "desktop",
    routeTag: "/portal/overview/admissions",
    title: { en: "School Administration & Admissions", hi: "विद्यालय प्रशासन एवं प्रवेश" },
    status: "AVAILABLE",
    problem: {
      en: "Enquiry forms, student documents, and branch records drift apart across paper files and isolated spreadsheets.",
      hi: "सत्र की शुरुआत में प्रवेश आवेदन और छात्र रिकॉर्ड अलग-अलग फ़ाइलों में बिखरे रहते हैं।",
    },
    workflow: {
      en: "Track enquiries through verification into enrolled rolls locked by active academic session and campus branch.",
      hi: "सत्यापित प्रवेश आवेदनों को सीधे सक्रिय सत्र व शाखा-लॉक किए गए नामांकन में बदलें।",
    },
    outcome: {
      en: "Verified student dossiers connected to guardian logins, ID cards, fees, and annual class promotions.",
      hi: "अभिभावक लॉगिन, पहचान पत्र और शुल्क से जुड़े सत्यापित छात्र रिकॉर्ड।",
    },
    visualPoints: [
      { en: "Enquiry-to-enrolment transition without duplicate entry", hi: "बिना दोहराए प्रवेश से नामांकन परिवर्तन" },
      { en: "Explicit guardian linking and transfer clearances", hi: "सत्यापित अभिभावक लिंकिंग व स्थानांतरण रिकॉर्ड" },
      { en: "Closed academic years remain read-only for audit safety", hi: "बंद शैक्षणिक सत्र ऑडिट सुरक्षा हेतु लॉक रहते हैं" },
    ],
    interactiveSteps: [
      {
        pinLabel: { en: "1. Enquiry Desk", hi: "1. पूछताछ डेस्क" },
        headline: { en: "Review pending intake dossiers", hi: "लंबित प्रवेश आवेदन देखें" },
        note: { en: "Inspect uploaded transfer certificates and age eligibility notes.", hi: "टीसी और आयु पात्रता दस्तावेज़ जांचें।" },
        sampleRows: [
          { label: "Enquiry #ADM-241 · Class VI", meta: "TC & Birth Certificate attached", status: "Ready for Review" },
          { label: "Enquiry #ADM-242 · Class III", meta: "Campus tour scheduled · Guardian verified", status: "In Pipeline" },
        ],
      },
      {
        pinLabel: { en: "2. Student Records", hi: "2. छात्र पंजिका" },
        headline: { en: "Single record across siblings & documents", hi: "भाई-बहन लिंक व दस्तावेज़" },
        note: { en: "Verified parents access all linked children under one account.", hi: "एक ही अभिभावक खाते से सभी बच्चों की जानकारी।" },
        sampleRows: [
          { label: "Rohan Sharma · VIII-A", meta: "Admission No. AMSS-1804 · House Aravali", status: "Active Roll" },
          { label: "Guardian Link · Priya Sharma", meta: "Phone & login verified by office", status: "Linked" },
        ],
      },
      {
        pinLabel: { en: "3. Office Reports", hi: "3. कार्यालय रिपोर्ट" },
        headline: { en: "Section strength & admission velocity", hi: "कक्षा क्षमता व प्रवेश रिपोर्ट" },
        note: { en: "Export formula-safe CSV registers for inspections anytime.", hi: "निरीक्षण हेतु सुरक्षित CSV रिपोर्ट डाउनलोड करें।" },
        sampleRows: [
          { label: "Grade VI Capacity Check", meta: "114 / 120 seats filled across 3 sections", status: "6 Available" },
          { label: "Transfer Certificates Issued", meta: "Sequential numbering archived cleanly", status: "Logged" },
        ],
      },
    ],
    relatedHref: "/products/admissions",
    interactiveRoute: "/demo/school",
    interactiveLabel: { en: "Open Admin Sandbox", hi: "प्रशासन सैंडबॉक्स खोलें" },
  },
  {
    id: "academics",
    number: "02",
    tourLabel: "TOUR 02 · PRINCIPAL EXPERIENCE",
    deviceType: "desktop",
    routeTag: "/portal/principal/overview",
    title: { en: "Academic Management & Principal Overview", hi: "शैक्षणिक प्रबंधन एवं प्रधानाचार्य अवलोकन" },
    status: "AVAILABLE",
    problem: {
      en: "Principals spend mornings calling coordinators just to know which registers are incomplete or which classes lack a cover teacher.",
      hi: "प्रधानाचार्यों को कक्षा उपस्थिति और प्रतिस्थापन जानने के लिए विभागों को कॉल करना पड़ता है।",
    },
    workflow: {
      en: "See unmarked homerooms separately from confirmed absences, assign clash-free proxy cover, and approve moderated exams and notices.",
      hi: "अपूर्ण उपस्थिति और शिक्षक प्रतिस्थापन एक स्क्रीन पर देखें और परीक्षा परिणाम स्वीकृत करें।",
    },
    outcome: {
      en: "Daily academic clarity backed by moderation locks on marksheets and public website announcements.",
      hi: "अनुमोदन लॉक के साथ पारदर्शी दैनिक शैक्षणिक नेतृत्व।",
    },
    visualPoints: [
      { en: "Unmarked sections flagged cleanly without marking pupils absent", hi: "अपूर्ण कक्षाएँ स्पष्ट दिखती हैं" },
      { en: "Free-period matcher helps cover staff on approved leave", hi: "रिक्त पीरियड से त्वरित प्रतिस्थापन" },
      { en: "Moderation lock protects incomplete assessment results", hi: "प्रकाशन-पूर्व परीक्षा अनुमोदन गेट" },
    ],
    interactiveSteps: [
      {
        pinLabel: { en: "1. Morning Roll", hi: "1. प्रातः उपस्थिति" },
        headline: { en: "Spot unsubmitted classes after assembly", hi: "प्रार्थना के बाद अपूर्ण कक्षाएँ देखें" },
        note: { en: "38 of 40 homerooms marked; 2 waiting on proxy cover.", hi: "40 में से 38 कक्षाएँ पूर्ण; 2 लंबित।" },
        sampleRows: [
          { label: "Classes Submitted", meta: "Primary & Secondary wings reconciled", status: "38 / 40" },
          { label: "Grade VII-B Register", meta: "Teacher on medical leave · Cover mapped", status: "Unmarked" },
        ],
      },
      {
        pinLabel: { en: "2. Exam Moderation", hi: "2. परीक्षा अनुमोदन" },
        headline: { en: "Approve vetted term results", hi: "सत्यापित परीक्षा परिणाम स्वीकृत करें" },
        note: { en: "Missing exams remain explicitly recorded as Absent (Pending).", hi: "अनुपस्थित अंक स्पष्ट अलग दर्ज रहते हैं।" },
        sampleRows: [
          { label: "Half-Yearly Grade IX", meta: "All subject sheets verified · Ready for lock", status: "Approve" },
          { label: "Result Publication Gate", meta: "Unreleased until principal sign-off", status: "Protected" },
        ],
      },
      {
        pinLabel: { en: "3. Circular Sign-Off", hi: "3. परिपत्र अनुमोदन" },
        headline: { en: "Approve official school notices", hi: "आधिकारिक सूचनाएँ स्वीकृत करें" },
        note: { en: "Release vetted parent circulars and website updates cleanly.", hi: "वेबसाइट और अभिभावक पोर्टल सूचना प्रसारण।" },
        sampleRows: [
          { label: "Parent-Teacher Meeting Notice", meta: "Grade I–VIII · Drafted by Coordinator", status: "Publish" },
          { label: "Winter Uniform Dates", meta: "Website notice card queued", status: "Approved" },
        ],
      },
    ],
    relatedHref: "/solutions/principals",
    interactiveRoute: "/demo/school",
    interactiveLabel: { en: "Explore Principal View", hi: "प्रधानाचार्य दृश्य देखें" },
  },
  {
    id: "teacher",
    number: "03",
    tourLabel: "TOUR 03 · TEACHER EXPERIENCE",
    deviceType: "tablet",
    routeTag: "/portal/teacher/classroom",
    title: { en: "Teacher Classroom & Register Experience", hi: "शिक्षक कक्षा एवं कार्य-प्रणाली" },
    status: "AVAILABLE",
    problem: {
      en: "Teachers waste lesson prep hours juggling separate timetable printouts, paper registers, homework photos, and spreadsheet mark sheets.",
      hi: "समय-सारणी, उपस्थिति पंजी, गृहकार्य और अंक-पत्र अलग होने से शिक्षकों का समय बर्बाद होता है।",
    },
    workflow: {
      en: "Start with today’s period schedule, record homeroom attendance, distribute worksheets with deadlines, and enter marks in assigned classes.",
      hi: "दैनिक समय-सारणी से सीधे उपस्थिति, गृहकार्य वितरण और विषय अंक प्रविष्टि करें।",
    },
    outcome: {
      en: "Clean classroom tools restricted cleanly to the teacher’s assigned classes and subjects.",
      hi: "निर्धारित कक्षाओं तक सीमित सरल व तेज़ शिक्षक कार्यक्षेत्र।",
    },
    visualPoints: [
      { en: "Class-scoped registers mark Present/Absent/Late/Excused rapidly", hi: "तेज़ व सटीक कक्षा उपस्थिति प्रविष्टि" },
      { en: "Homework submissions retain multi-revision attachment history", hi: "गृहकार्य संशोधन इतिहास सुरक्षित रहता है" },
      { en: "Assigned subject gradebooks exclude school finance clutter", hi: "शिक्षक स्क्रीन शुल्क विवरण से मुक्त रहती है" },
    ],
    interactiveSteps: [
      {
        pinLabel: { en: "1. My Timetable", hi: "1. मेरी समय-सारणी" },
        headline: { en: "Today’s teaching periods & room numbers", hi: "आज के पीरियड व कक्षा-कक्ष" },
        note: { en: "See regular periods and assigned substitution slots together.", hi: "नियमित और प्रतिस्थापन कक्षाएँ एक साथ।" },
        sampleRows: [
          { label: "08:30 AM · Science VIII-A", meta: "Homeroom attendance + Chapter 4", status: "Period 1" },
          { label: "10:15 AM · Science IX-B", meta: "Physics Lab Bench B", status: "Period 3" },
        ],
      },
      {
        pinLabel: { en: "2. Mark Register", hi: "2. उपस्थिति दर्ज करें" },
        headline: { en: "Quick morning attendance register", hi: "त्वरित प्रातः उपस्थिति प्रविष्टि" },
        note: { en: "Tap Present or Absent cleanly; pre-approved leaves show first.", hi: "स्वीकृत अवकाश पहले से चिह्नित दिखते हैं।" },
        sampleRows: [
          { label: "Tara Mehta · Roll 04", meta: "Homeroom VIII-A · Confirmed Present", status: "PRESENT" },
          { label: "Kabir Verma · Roll 09", meta: "Guardian medical leave approved", status: "EXCUSED" },
        ],
      },
      {
        pinLabel: { en: "3. Homework & Marks", hi: "3. गृहकार्य व अंक" },
        headline: { en: "Publish worksheets & periodic scores", hi: "कार्यपत्रक व यूनिट अंक दर्ज करें" },
        note: { en: "Return individual student remarks cleanly in the class notebook.", hi: "प्रत्येक छात्र को स्पष्ट टिप्पणी भेजें।" },
        sampleRows: [
          { label: "Worksheet #6 · Cell Structure", meta: "28 / 32 uploaded before due time", status: "Review" },
          { label: "Unit Test I · Max 40", meta: "Draft saved before moderator lock", status: "36 / 40" },
        ],
      },
    ],
    relatedHref: "/solutions/teachers",
    interactiveRoute: "/products/homework",
    interactiveLabel: { en: "Explore Teacher Workflow", hi: "शिक्षक कार्यप्रणाली देखें" },
  },
  {
    id: "parent",
    number: "04",
    tourLabel: "TOUR 04 · PARENT EXPERIENCE",
    deviceType: "mobile",
    routeTag: "/portal/parent/children",
    title: { en: "Parent & Guardian Family Experience", hi: "अभिभावक एवं परिवार अनुभव" },
    status: "AVAILABLE",
    problem: {
      en: "Important school notices, bus updates, and fee due dates get buried under unofficial parent chat noise.",
      hi: "महत्वपूर्ण सूचनाएँ, गृहकार्य और शुल्क जानकारी अनौपचारिक चैट में गुम हो जाती हैं।",
    },
    workflow: {
      en: "Open one school-verified family account to switch cleanly between children and view attendance, homework, receipts, and circulars.",
      hi: "सत्यापित अभिभावक लॉगिन में बच्चों की उपस्थिति, गृहकार्य, शुल्क रसीद व सूचनाएँ देखें।",
    },
    outcome: {
      en: "Calm, reliable home-to-school coordination without contacting the front office daily.",
      hi: "बार-बार विद्यालय कार्यालय को कॉल किए बिना स्पष्ट दैनिक अपडेट।",
    },
    visualPoints: [
      { en: "Verified parent-to-child links configured solely by school office", hi: "विद्यालय द्वारा सत्यापित अभिभावक-छात्र संबंध" },
      { en: "Downloadable PDF receipts and published term report cards", hi: "पीडीएफ शुल्क रसीद और परिणाम पत्र डाउनलोड" },
      { en: "External SMS/Email/WhatsApp runs only when school enables gateways", hi: "विद्यालय गेटवे कॉन्फ़िगर होने पर बाह्य संदेश सेवा" },
    ],
    interactiveSteps: [
      {
        pinLabel: { en: "1. Multi-Child View", hi: "1. सभी बच्चे एक साथ" },
        headline: { en: "Switch cleanly between siblings", hi: "एक ही खाते से दोनों बच्चों की जानकारी" },
        note: { en: "Attendance, bus stop, and homework separated cleanly per child.", hi: "प्रत्येक बच्चे की उपस्थिति व गृहकार्य अलग।" },
        sampleRows: [
          { label: "Aarav · Class VIII-A", meta: "Present at 08:36 AM · 1 Science task due", status: "Present" },
          { label: "Meera · Class IV-B", meta: "Bus Route R-04 · Green Park Stop", status: "Active" },
        ],
      },
      {
        pinLabel: { en: "2. Receipts & Dues", hi: "2. शुल्क एवं रसीद" },
        headline: { en: "Download official school fee receipts", hi: "आधिकारिक शुल्क रसीद डाउनलोड करें" },
        note: { en: "See settled term receipts alongside upcoming instalment schedules.", hi: "जमा रसीद और आगामी किश्त का स्पष्ट विवरण।" },
        sampleRows: [
          { label: "Receipt #RCPT-2026-04182", meta: "Quarter 2 Tuition · ₹19,500 Settled", status: "Verified" },
          { label: "Quarter 3 Schedule", meta: "Due Oct 10 · Instalment ledger open", status: "Upcoming" },
        ],
      },
      {
        pinLabel: { en: "3. Official Circulars", hi: "3. आधिकारिक सूचनाएँ" },
        headline: { en: "Vetted notices directly from school office", hi: "विद्यालय कार्यालय से सीधी सूचना" },
        note: { en: "Read exam datesheets and holiday alerts without missing updates.", hi: "परीक्षा तिथि व अवकाश सूचना स्पष्ट पढ़ें।" },
        sampleRows: [
          { label: "Half-Yearly Datesheet Published", meta: "Classes VI–X · Examination Cell", status: "Unread" },
          { label: "Annual Science Exhibition", meta: "Student participation guidelines attached", status: "Circular" },
        ],
      },
    ],
    relatedHref: "/solutions/parents",
    interactiveRoute: "/solutions/parents",
    interactiveLabel: { en: "Inspect Parent Experience", hi: "अभिभावक अनुभव देखें" },
  },
  {
    id: "student",
    number: "05",
    tourLabel: "TOUR 05 · STUDENT EXPERIENCE",
    deviceType: "desktop",
    routeTag: "/portal/student/day",
    title: { en: "Student Study & Assignment Portal", hi: "छात्र अध्ययन एवं गृहकार्य पोर्टल" },
    status: "AVAILABLE",
    problem: {
      en: "Students struggle to locate latest worksheets, period timetables, and exam dates across dispersed folders.",
      hi: "बिखरी हुई फ़ाइलों के कारण छात्रों को कार्यपत्रक व परीक्षा तिथि खोजने में कठिनाई होती है।",
    },
    workflow: {
      en: "Check daily subject periods, download teacher resources, upload assignment revisions before deadlines, and read results.",
      hi: "दैनिक कक्षा समय-सारणी, अध्ययन सामग्री डाउनलोड व समयबद्ध असाइनमेंट अपलोड करें।",
    },
    outcome: {
      en: "Distraction-free learner dashboard designed strictly around academics and library reading.",
      hi: "अनावश्यक व्यवधान से मुक्त केंद्रित विद्यार्थी अध्ययन स्थान।",
    },
    visualPoints: [
      { en: "Displays timetable, homework, notes, library loans & results", hi: "समय-सारणी, नोट्स, पुस्तकालय व परिणाम एक स्थान पर" },
      { en: "Parent accounts never override student quiz attempts", hi: "अभिभावक छात्र की ऑनलाइन क्विज़ सबमिट नहीं कर सकते" },
      { en: "Peer class rankings omitted for healthy academic focus", hi: "तनावमुक्त प्रगति हेतु सार्वजनिक रैंकिंग नहीं" },
    ],
    interactiveSteps: [
      {
        pinLabel: { en: "1. Daily Classes", hi: "1. आज की कक्षाएँ" },
        headline: { en: "Period sequence & assigned classrooms", hi: "दैनिक कक्षा और कक्ष संख्या" },
        note: { en: "Know morning lab timings and required textbooks before school.", hi: "प्रयोगशाला पीरियड व पाठ्यपुस्तक की पहले से जानकारी।" },
        sampleRows: [
          { label: "Period 1 · Mathematics", meta: "Mrs. Kavita Rao · Room 204", status: "08:30 AM" },
          { label: "Period 4 · Physics Lab", meta: "Experiment 3 Sheet · Lab B", status: "11:15 AM" },
        ],
      },
      {
        pinLabel: { en: "2. Assignments", hi: "2. गृहकार्य अपलोड" },
        headline: { en: "Revision-safe coursework uploads", hi: "संशोधन-सुरक्षित कार्य अपलोड" },
        note: { en: "Server clocks hold quiz and homework cut-offs accurately.", hi: "सर्वर समय सीमा सटीक रूप से कार्य करती है।" },
        sampleRows: [
          { label: "Coordinate Geometry Practice", meta: "Revision 1 uploaded · Feedback pending", status: "Submitted" },
          { label: "Chapter 5 Notes PDF", meta: "Shared by Science faculty", status: "Download" },
        ],
      },
      {
        pinLabel: { en: "3. Results & Books", hi: "3. परिणाम व पुस्तकें" },
        headline: { en: "Approved report card & library dues", hi: "प्रगति पत्र व पुस्तकालय पुस्तक" },
        note: { en: "View individual subject progress and library book return dates.", hi: "व्यक्तिगत विषय प्रगति व पुस्तक वापसी तिथि देखें।" },
        sampleRows: [
          { label: "Term I Report Card", meta: "Moderated & released by exam cell", status: "View Sheet" },
          { label: "Wings of Fire (Accession #L-842)", meta: "Return due Wednesday · Zero overdue", status: "Issued" },
        ],
      },
    ],
    relatedHref: "/solutions/students",
    interactiveRoute: "/solutions/students",
    interactiveLabel: { en: "Explore Student Workspace", hi: "छात्र कार्यक्षेत्र देखें" },
  },
  {
    id: "fees",
    number: "06",
    tourLabel: "TOUR 06 · FINANCE EXPERIENCE",
    deviceType: "desktop",
    routeTag: "/portal/accounts/fees",
    title: { en: "Fees Collection & Financial Ledgers", hi: "शुल्क संग्रह एवं वित्तीय लेखा" },
    status: "AVAILABLE",
    problem: {
      en: "Manual fee registers and spreadsheet rounding discrepancies slow down daily counter closings and annual audits.",
      hi: "मैन्युअल रसीदें और राउंडिंग अंतर लेखा मिलान को कठिन बनाते हैं।",
    },
    workflow: {
      en: "Configure class fee schedules, collect counter or gateway settlements in exact paise minor units, issue receipts, and log expenses.",
      hi: "पूर्णांक पैसे गणना के साथ शुल्क संग्रह, रसीद निर्गमन और व्यय प्रविष्टि करें।",
    },
    outcome: {
      en: "Reconciled double-entry school ledgers cleanly separated from SaaS subscription billing.",
      hi: "पूर्ण संतुलित डबल-एंट्री विद्यालय बहीखाता।",
    },
    visualPoints: [
      { en: "Integer paise math prevents rounding gaps across instalments", hi: "पूर्णांक पैसे गणना से शून्य राउंडिंग त्रुटि" },
      { en: "Approved concessions log reason codes and signer identity", hi: "रियायत कारण व अनुमोदक का स्पष्ट लॉग" },
      { en: "Unpaid invoices never lock students out of exam halls automatically", hi: "शुल्क शेष रहने पर स्वतः परीक्षा लॉक नहीं होता" },
    ],
    interactiveSteps: [
      {
        pinLabel: { en: "1. Fee Counter", hi: "1. शुल्क काउंटर" },
        headline: { en: "Collect cash, cheque, or verified online dues", hi: "नकद, चेक व ऑनलाइन शुल्क संकलन" },
        note: { en: "Receipts generate monotonically only upon settled status.", hi: "रसीदें केवल पुष्टि के बाद क्रमिक संख्या में बनती हैं।" },
        sampleRows: [
          { label: "Quarter 2 Tuition · Class VIII-A", meta: "Sibling concession applied (-₹1,200)", status: "₹14,500 Settled" },
          { label: "Sequential Receipt Printed", meta: "RCPT-2026-04182 archived to ledger", status: "Issued" },
        ],
      },
      {
        pinLabel: { en: "2. Outstanding Aging", hi: "2. बकाया विवरण" },
        headline: { en: "Filter pending instalments by class & head", hi: "कक्षा-वार बकाया किश्तों की सूची" },
        note: { en: "Review pending dues clearly without manual cross-checking.", hi: "स्पष्ट लंबित किश्त रिपोर्ट।" },
        sampleRows: [
          { label: "Class IX Tuition Overdue", meta: "12 family accounts pending Term II", status: "₹1,68,000" },
          { label: "Transport + Hostel Dues", meta: "Bundled per student billing head", status: "Trackable" },
        ],
      },
      {
        pinLabel: { en: "3. Accounts Reports", hi: "3. लेखा मिलान" },
        headline: { en: "Daily closing cashbook & expense ledger", hi: "दैनिक कैशबुक व व्यय रजिस्टर" },
        note: { en: "Export formula-safe sheets for school chartered accountants.", hi: "चार्टर्ड अकाउंटेंट हेतु सुरक्षित एक्सपोर्ट।" },
        sampleRows: [
          { label: "Morning Counter Reconciliation", meta: "Debits match banked settlement total", status: "Balanced" },
          { label: "Science Lab Vendor Voucher", meta: "Expense head #LAB-04 verified", status: "Recorded" },
        ],
      },
    ],
    relatedHref: "/products/fees-finance",
    interactiveRoute: "/products/fees-finance",
    interactiveLabel: { en: "Open Fee Receipt Demo", hi: "शुल्क रसीद डेमो खोलें" },
  },
  {
    id: "library",
    number: "07",
    tourLabel: "TOUR 07 · LIBRARY EXPERIENCE",
    deviceType: "tablet",
    routeTag: "/portal/library/catalog",
    title: { en: "School Library & Circulation Desk", hi: "पुस्तकालय एवं पुस्तक वितरण" },
    status: "AVAILABLE",
    problem: {
      en: "Paper accession registers make finding shelf availability and tracking unreturned books difficult each semester.",
      hi: "कागज़ी पंजिका में उपलब्ध पुस्तकें व लंबित वापसी ट्रैक करना कठिन होता है।",
    },
    workflow: {
      en: "Maintain ISBN book titles, accession copy barcodes, student borrowing limits, renewals, overdue dues, and stock verification.",
      hi: "ISBN कैटलॉग, बारकोड वितरण व वार्षिक स्टॉक सत्यापन आसानी से करें।",
    },
    outcome: {
      en: "Organized reading shelves where librarians locate any copy and issue loans in seconds.",
      hi: "सुव्यवस्थित पुस्तकालय जहां सेकंडों में पुस्तक लेन-देन दर्ज होता है।",
    },
    visualPoints: [
      { en: "Copy-level accession barcodes track multiple copies of a title", hi: "एक शीर्षक की एकाधिक प्रतियों हेतु बारकोड ट्रैकिंग" },
      { en: "Configurable loan limits per student and faculty role", hi: "छात्र व शिक्षक हेतु अलग उधार सीमा" },
      { en: "Annual stock audit flags missing or damaged editions cleanly", hi: "वार्षिक स्टॉक मिलान में अनुपलब्ध प्रतियों की पहचान" },
    ],
    interactiveSteps: [
      {
        pinLabel: { en: "1. Book Catalogue", hi: "1. पुस्तक सूची" },
        headline: { en: "Search by ISBN, title, author, or shelf", hi: "ISBN, शीर्षक व विषय से खोजें" },
        note: { en: "Inspect available copies vs checked-out books instantaneously.", hi: "उपलब्ध और जारी प्रतियाँ तुरंत देखें।" },
        sampleRows: [
          { label: "HC Verma Concepts of Physics Vol 1", meta: "Rack S-04 · 6 copies in stock", status: "4 Available" },
          { label: "Discovery of India · History", meta: "Rack H-11 · 3 copies catalogued", status: "2 Issued" },
        ],
      },
      {
        pinLabel: { en: "2. Issue & Return", hi: "2. निर्गमन व वापसी" },
        headline: { en: "Fast barcode scan issue and renewal", hi: "बारकोड से त्वरित पुस्तक लेन-देन" },
        note: { en: "Computes overdue return days and optional library fine policies.", hi: "विलंब दिवस व पुस्तकालय नियम स्वतः जुड़ते हैं।" },
        sampleRows: [
          { label: "Issued to Aarav · Roll 14", meta: "14-day student borrowing limit", status: "Due Oct 22" },
          { label: "Returned · Copy #B-4012", meta: "Condition verified intact at counter", status: "Checked In" },
        ],
      },
      {
        pinLabel: { en: "3. Stock & History", hi: "3. सदस्य इतिहास" },
        headline: { en: "Member history & shelf stock check", hi: "सदस्य पठन इतिहास व स्टॉक जाँच" },
        note: { en: "Prepare term-end clearance slips for graduating students cleanly.", hi: "सत्र समाप्ति नो-ड्यूज़ क्लियरेंस तैयार करें।" },
        sampleRows: [
          { label: "Overdue Reminder List", meta: "9 student renewals due this week", status: "Notice Ready" },
          { label: "Stock Audit Sheet", meta: "2,410 titles scanned in Term II", status: "99.4% Matched" },
        ],
      },
    ],
    relatedHref: "/products/library",
    interactiveRoute: "/products/library",
    interactiveLabel: { en: "Browse Library Catalogue", hi: "पुस्तकालय सूची देखें" },
  },
  {
    id: "transport",
    number: "08",
    tourLabel: "TOUR 08 · TRANSPORT EXPERIENCE",
    deviceType: "desktop",
    routeTag: "/portal/transport/routes",
    title: { en: "School Buses, Routes & Stop Allocation", hi: "विद्यालय बस एवं मार्ग प्रबंधन" },
    status: "AVAILABLE",
    problem: {
      en: "Unorganized route lists cause seat overcrowding, stop confusion at dismissal, and missed vehicle permit renewals.",
      hi: "अव्यवस्थित बस सूचियों से सीट क्षमता, स्टॉप और फिटनेस नवीनीकरण में चूक होती है।",
    },
    workflow: {
      en: "Register vehicles, map sequential pickup and drop stops, allocate drivers and students by seat capacity, and log trip readiness.",
      hi: "वाहन, चालक, क्रमबद्ध बस स्टॉप और छात्र सीट आवंटन एक प्रणाली में रखें।",
    },
    outcome: {
      en: "Clear transport rosters connecting bus drivers, front office, and route fee billing cleanly.",
      hi: "चालकों, कार्यालय और परिवहन शुल्क को जोड़ने वाला स्पष्ट प्रबंधन।",
    },
    visualPoints: [
      { en: "Capacity-checked bus assignments prevent route overbooking", hi: "सीट क्षमता अनुसार सुरक्षित बस आवंटन" },
      { en: "Pre-trip vehicle checklists & permit renewal alerts", hi: "यात्रा-पूर्व जाँच व परमिट नवीनीकरण अनुस्मारक" },
      { en: "Illustrative routes operate without requiring costly GPS hardware", hi: "वैकल्पिक GPS हार्डवेयर के बिना भी पूर्ण रूट प्रबंधन" },
    ],
    interactiveSteps: [
      {
        pinLabel: { en: "1. Fleet & Vehicles", hi: "1. बस व वाहन" },
        headline: { en: "Track vehicles, drivers & compliance", hi: "वाहन फिटनेस व चालक आवंटन" },
        note: { en: "Store insurance, fitness certificate, and permit expiry dates.", hi: "बीमा, परमिट व फिटनेस तिथियाँ सुरक्षित रखें।" },
        sampleRows: [
          { label: "Bus MH-12-SC-4082 (40 Seats)", meta: "Driver: R. Yadav · Route R-04", status: "Permit Valid" },
          { label: "Bus MH-12-SC-2190 (32 Seats)", meta: "Insurance renewal in 28 days", status: "Check Soon" },
        ],
      },
      {
        pinLabel: { en: "2. Route Stops", hi: "2. स्टॉप समय-सारणी" },
        headline: { en: "Ordered pickup & drop timing table", hi: "प्रातः व दोपहर स्टॉप समय सूची" },
        note: { en: "Drivers see solely their assigned route and student stop roll.", hi: "चालक केवल अपना निर्धारित मार्ग देखते हैं।" },
        sampleRows: [
          { label: "Stop 02 · Shastri Nagar", meta: "Pickup 07:22 AM · Drop 03:08 PM", status: "11 Students" },
          { label: "Stop 03 · Civil Lines", meta: "Pickup 07:35 AM · Drop 02:56 PM", status: "8 Students" },
        ],
      },
      {
        pinLabel: { en: "3. Fee Integration", hi: "3. शुल्क जुड़ाव" },
        headline: { en: "Distance slabs sync cleanly to student dues", hi: "दूरी स्लैब स्वतः शुल्क खाते से जुड़ते हैं" },
        note: { en: "Optional third-party GPS adapters connect if configured.", hi: "आवश्यकतानुसार बाह्य GPS प्रदाता जोड़ा जा सकता है।" },
        sampleRows: [
          { label: "Zone B Slab · Route R-04", meta: "Applied directly to assigned riders", status: "₹1,600 / mo" },
          { label: "Dismissal Trip Close", meta: "Driver log marked at depot", status: "Completed" },
        ],
      },
    ],
    relatedHref: "/products/transport",
    interactiveRoute: "/products/transport",
    interactiveLabel: { en: "Explore Illustrated Bus Route", hi: "बस मार्ग चित्रण देखें" },
  },
  {
    id: "website",
    number: "09",
    tourLabel: "TOUR 09 · SCHOOL WEBSITE EXPERIENCE",
    deviceType: "desktop",
    routeTag: "/portal/website/studio",
    title: { en: "School Website Builder & Templates", hi: "स्कूल वेबसाइट निर्माता एवं टेम्पलेट" },
    status: "AVAILABLE",
    problem: {
      en: "Outdated third-party websites force admissions enquiries into manual email inboxes that never sync back to student admissions.",
      hi: "पुरानी वेबसाइटों के प्रवेश फॉर्म छात्र डेटाबेस से नहीं जुड़ते।",
    },
    workflow: {
      en: "Choose from 20 K-12 website templates, edit sections in safe draft mode, get principal sign-off, and route enquiries straight to Admissions.",
      hi: "20 विद्यालय टेम्पलेट चुनें, ड्राफ्ट संपादित करें और प्रवेश पूछताछ सीधे ERP से जोड़ें।",
    },
    outcome: {
      en: "Authentic custom-domain school website kept safely separate from ERP portals and templates.",
      hi: "विद्यालय के अपने डोमेन पर सुरक्षित व आकर्षक वेबसाइट।",
    },
    visualPoints: [
      { en: "20 curated templates covering CBSE, ICSE, Primary & Residential", hi: "20 विविध विद्यालय श्रेणियों हेतु टेम्पलेट" },
      { en: "Draft changes never go live until principal approval clears", hi: "अनुमोदन के बिना ड्राफ्ट प्रकाशित नहीं होता" },
      { en: "Public enquiry forms land directly inside the Admission desk", hi: "ऑनलाइन पूछताछ सीधे प्रवेश डेस्क में आती है" },
    ],
    interactiveSteps: [
      {
        pinLabel: { en: "1. Template Selection", hi: "1. टेम्पलेट चयन" },
        headline: { en: "Pick an institutional visual style", hi: "विद्यालय अनुरूप डिजाइन चुनें" },
        note: { en: "Match your crest colors cleanly without hiring an external agency.", hi: "विद्यालय रंग व लोगो के साथ सरल सेटअप।" },
        sampleRows: [
          { label: "Template · Modern Academy CBSE", meta: "Academic focus · Notice ribbon + enquiry form", status: "Active Theme" },
          { label: "School Custom Domain", meta: "vidyamandir-example.edu.in bound via TLS", status: "Verified" },
        ],
      },
      {
        pinLabel: { en: "2. Safe Drafts", hi: "2. सुरक्षित ड्राफ्ट" },
        headline: { en: "Edit gallery, calendar & disclosures", hi: "गैलरी व परिपत्र सुरक्षित संपादित करें" },
        note: { en: "Version history keeps rollback ready for every published snapshot.", hi: "हर परिवर्तन का पिछला संस्करण सुरक्षित रहता है।" },
        sampleRows: [
          { label: "Admissions Open Banner Draft", meta: "Staged by Office · Awaiting Principal OK", status: "Draft v14" },
          { label: "Mandatory Disclosure Docs", meta: "Published cleanly on institutional page", status: "Live" },
        ],
      },
      {
        pinLabel: { en: "3. Enquiry Sync", hi: "3. प्रवेश जुड़ाव" },
        headline: { en: "Online visitors enter Admission pipeline", hi: "वेबसाइट पूछताछ सीधे प्रवेश सूची में" },
        note: { en: "Includes built-in /download-app page for Android & Safari PWA.", hi: "Android व PWA डाउनलोड पृष्ठ शामिल है।" },
        sampleRows: [
          { label: "Web Enquiry #WEB-88", meta: "Auto-queued in Admissions Portal", status: "Synced" },
          { label: "Gallery & Announcements", meta: "Optimized responsive web images", status: "Published" },
        ],
      },
    ],
    relatedHref: "/products/school-website",
    interactiveRoute: "/studio/website",
    interactiveLabel: { en: "Open Website Customizer", hi: "वेबसाइट कस्टमाइज़र खोलें" },
  },
  {
    id: "mobile",
    number: "10",
    tourLabel: "TOUR 10 · MOBILE EXPERIENCE",
    deviceType: "mobile",
    routeTag: "/download-app · mobile",
    title: { en: "Branded School Mobile Apps (Android & PWA)", hi: "स्कूल ब्रांडेड मोबाइल अनुभव" },
    status: "PREVIEW",
    problem: {
      en: "Families lose patience searching generic vendor apps across crowded app stores only to enter tenant ID codes every month.",
      hi: "परिवारों को सामान्य वेंडर ऐप डाउनलोड करके कोड खोजने में परेशानी होती है।",
    },
    workflow: {
      en: "Brand your Android APK config & iPhone Safari Web App (PWA) directly inside your school identity and host setup on your own site.",
      hi: "Android APK कॉन्फ़िग व iPhone Safari वेब ऐप अपने विद्यालय के डोमेन से सीधे प्रदान करें।",
    },
    outcome: {
      en: "Zero fake App Store/Play Store chrome — transparent preview architecture prepared for school-first rollout.",
      hi: "अनावश्यक स्टोर जटिलता के बिना विद्यालय-केंद्रित मोबाइल पहुँच (आर्किटेक्चर प्रीव्यू)।",
    },
    visualPoints: [
      { en: "Zero Play Store / App Store clutter via direct domain setup", hi: "सीधे विद्यालय वेबसाइट से आसान मोबाइल सेटअप" },
      { en: "iPhone works seamlessly via Safari Home Screen PWA", hi: "आईफोन में सफारी वेब ऐप के रूप में सहज उपयोग" },
      { en: "Signed APK builds finalize when Android SDK host is provisioned", hi: "एंड्रॉइड बिल्ड होस्ट सेटअप उपरांत हस्ताक्षरित APK उपलब्ध" },
    ],
    interactiveSteps: [
      {
        pinLabel: { en: "1. Daily Brief", hi: "1. दैनिक सार" },
        headline: { en: "Morning attendance & bus status at a glance", hi: "उपस्थिति व बस स्थिति एक नज़र में" },
        note: { en: "Opens straight to your school’s crest, palette, and role navigation.", hi: "सीधे आपके विद्यालय के नाम व लोगो के साथ खुलता है।" },
        sampleRows: [
          { label: "Attendance Today", meta: "Marked Present at 08:36 AM", status: "Recorded" },
          { label: "School Bus R-04", meta: "Assigned Stop: Civil Lines Crossing", status: "07:35 AM" },
        ],
      },
      {
        pinLabel: { en: "2. Homework & Marks", hi: "2. गृहकार्य व परिणाम" },
        headline: { en: "Check due assignments and published cards", hi: "गृहकार्य व परीक्षा परिणाम देखें" },
        note: { en: "Respects identical parent/student portal role permissions.", hi: "पोर्टल जैसी सटीक अनुमति सीमाएँ लागू रहती हैं।" },
        sampleRows: [
          { label: "Mathematics Worksheet #4", meta: "Due Friday · Attachment open", status: "Assigned" },
          { label: "Term I Report Card", meta: "Download PDF summary directly", status: "Published" },
        ],
      },
      {
        pinLabel: { en: "3. Direct Setup", hi: "3. सीधा इंस्टॉलेशन" },
        headline: { en: "Android APK & Safari Add-to-Home-Screen", hi: "एंड्रॉइड व आईफोन वेब इंस्टॉल" },
        note: { en: "Print QR classroom onboarding cards tailored to your school.", hi: "कक्षा के लिए QR पोस्टर प्रिंट तैयार करें।" },
        sampleRows: [
          { label: "Android Configuration", meta: "com.arclivolabs.school.demo (Preview)", status: "Build Ready" },
          { label: "iPhone Safari PWA", meta: "Origin manifest isolated per campus", status: "Available" },
        ],
      },
    ],
    relatedHref: "/products/mobile-app",
    interactiveRoute: "/studio/mobile-app",
    interactiveLabel: { en: "Preview in Mobile Studio", hi: "मोबाइल स्टूडियो में देखें" },
  },
] as const;
