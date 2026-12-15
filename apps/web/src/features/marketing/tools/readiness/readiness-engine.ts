import type { LocalizedText } from "@/features/marketing/localization";

export type ReadinessResponseValue =
  | "NOT_IMPLEMENTED"
  | "PARTIALLY_IMPLEMENTED"
  | "FULLY_IMPLEMENTED"
  | "NOT_APPLICABLE";

export interface ReadinessCategoryMeta {
  id: string;
  label: LocalizedText;
  recommendedHref: string;
}

export interface ReadinessQuestion {
  id: string;
  categoryId: string;
  prompt: LocalizedText;
  helpHint: LocalizedText;
}

export const READINESS_CATEGORIES: readonly ReadinessCategoryMeta[] = [
  { id: "website", label: { en: "School Website", hi: "विद्यालय वेबसाइट" }, recommendedHref: "/studio/website" },
  { id: "administration", label: { en: "Digital Administration", hi: "डिजिटल प्रशासन" }, recommendedHref: "/products/school-erp" },
  { id: "records", label: { en: "Student Records", hi: "छात्र रिकॉर्ड" }, recommendedHref: "/products/school-erp" },
  { id: "attendance", label: { en: "Attendance", hi: "उपस्थिति पंजी" }, recommendedHref: "/products/attendance" },
  { id: "fees", label: { en: "Fees & Accounting", hi: "शुल्क एवं लेखा" }, recommendedHref: "/products/finance" },
  { id: "academics", label: { en: "Academic Management", hi: "शैक्षणिक प्रबंधन" }, recommendedHref: "/products/examinations" },
  { id: "communication", label: { en: "Family Communication", hi: "परिवार संवाद" }, recommendedHref: "/products/mobile-apps" },
  { id: "lms", label: { en: "Learning Management", hi: "डिजिटल शिक्षण" }, recommendedHref: "/products/lms" },
  { id: "security", label: { en: "Data Access & Security", hi: "डेटा सुरक्षा एवं पहुँच" }, recommendedHref: "/security" },
  { id: "reporting", label: { en: "Institutional Reporting", hi: "संस्थागत रिपोर्टिंग" }, recommendedHref: "/products/analytics" },
] as const;

export const READINESS_QUESTIONS: readonly ReadinessQuestion[] = [
  {
    id: "q01",
    categoryId: "website",
    prompt: {
      en: "Does your school publish admissions, academics, and fee notices directly on a custom school domain?",
      hi: "क्या आपका विद्यालय अपने कस्टम डोमेन पर प्रवेश और शैक्षणिक सूचनाएँ सीधे प्रकाशित करता है?",
    },
    helpHint: { en: "Evaluates public institutional discoverability.", hi: "सार्वजनिक सूचना पारदर्शिता की जाँच।" },
  },
  {
    id: "q02",
    categoryId: "website",
    prompt: {
      en: "Can authorized staff update circulars without editing raw HTML or waiting on outside vendors?",
      hi: "क्या स्टाफ बिना बाहरी डेवलपर के सूचनाएँ अपडेट कर सकता है?",
    },
    helpHint: { en: "Checks publishing workflow autonomy.", hi: "प्रकाशन स्वायत्तता।" },
  },
  {
    id: "q03",
    categoryId: "administration",
    prompt: {
      en: "Are admissions enquiries converted electronically into student rolls without re-typing guardian details?",
      hi: "क्या प्रवेश आवेदनों को बिना दोबारा टाइप किए छात्र नामांकन में बदला जाता है?",
    },
    helpHint: { en: "Prevents admission-to-enrollment data drift.", hi: "दोहराव रहित प्रवेश प्रक्रिया।" },
  },
  {
    id: "q04",
    categoryId: "administration",
    prompt: {
      en: "Are closed academic years locked read-only while allowing smooth term promotion to new grades?",
      hi: "क्या पुराने शैक्षणिक सत्र सुरक्षित लॉक रहते हैं?",
    },
    helpHint: { en: "Protects historical cohort records.", hi: "ऐतिहासिक सत्र सुरक्षा।" },
  },
  {
    id: "q05",
    categoryId: "records",
    prompt: {
      en: "Does every student share one verified record across office desks, teachers, and parent notices?",
      hi: "क्या प्रत्येक छात्र का डेटा कार्यालय, शिक्षकों और अभिभावकों के लिए एक ही स्रोत पर है?",
    },
    helpHint: { en: "Single institutional record source.", hi: "एकीकृत छात्र डेटाबेस।" },
  },
  {
    id: "q06",
    categoryId: "records",
    prompt: {
      en: "Are transfer certificates, immunization documents, and sibling links stored privately with access trails?",
      hi: "क्या प्रमाण-पत्र और दस्तावेज़ सुरक्षित निजी स्टोरेज में रखे जाते हैं?",
    },
    helpHint: { en: "Child safeguarding document hygiene.", hi: "दस्तावेज़ गोपनीयता।" },
  },
  {
    id: "q07",
    categoryId: "attendance",
    prompt: {
      en: "Do morning or period registers clearly separate Unmarked sections from Absent students?",
      hi: "क्या उपस्थिति पंजी 'Unmarked' और 'Absent' में स्पष्ट अंतर रखती है?",
    },
    helpHint: { en: "Prevents false absentee notices.", hi: "गलत अनुपस्थिति सूचना से बचाव।" },
  },
  {
    id: "q08",
    categoryId: "attendance",
    prompt: {
      en: "Do approved teacher leave requests trigger visible class substitution awareness before periods begin?",
      hi: "क्या शिक्षक अवकाश की स्थिति में कक्षा प्रतिस्थापन की स्पष्ट जानकारी रहती है?",
    },
    helpHint: { en: "Academic continuity during faculty leave.", hi: "शिक्षक अवकाश प्रबंधन।" },
  },
  {
    id: "q09",
    categoryId: "fees",
    prompt: {
      en: "Are tuition installments, concessions, and official receipts computed automatically without spreadsheet edits?",
      hi: "क्या शुल्क किस्तें और रसीदें बिना मैन्युअल स्प्रेडशीट के स्वतः बनती हैं?",
    },
    helpHint: { en: "Eliminates receipt arithmetic discrepancies.", hi: "शुल्क रसीद सटीकता।" },
  },
  {
    id: "q10",
    categoryId: "fees",
    prompt: {
      en: "Does every fee receipt and waiver reconcile automatically with institutional accounts journals?",
      hi: "क्या प्रत्येक रसीद व छूट सीधे लेखांकन जर्नल से मेल खाती है?",
    },
    helpHint: { en: "Audit-ready financial traceability.", hi: "ऑडिट-योग्य लेखा मिलान।" },
  },
  {
    id: "q11",
    categoryId: "academics",
    prompt: {
      en: "Are timetables verified against classroom and teacher conflicts before the term begins?",
      hi: "क्या समय-सारणी लागू होने से पहले कक्ष और शिक्षक टकराव की जाँच होती है?",
    },
    helpHint: { en: "Clash-free instructional scheduling.", hi: "टकराव रहित समय-सारणी।" },
  },
  {
    id: "q12",
    categoryId: "academics",
    prompt: {
      en: "Do examination workflows enforce moderation sign-off so absent papers stay marked AB rather than zero?",
      hi: "क्या परीक्षा परिणाम अनुमोदन के बाद ही जारी होते हैं और अनुपस्थित विषय 'AB' रहते हैं?",
    },
    helpHint: { en: "Accurate longitudinal report cards.", hi: "परीक्षा अंक सत्यापन।" },
  },
  {
    id: "q13",
    categoryId: "academics",
    prompt: {
      en: "Are syllabus units and term evaluation blueprints shared consistently across parallel sections?",
      hi: "क्या समान कक्षाओं में पाठ्यक्रम और मूल्यांकन मानक एक समान लागू होते हैं?",
    },
    helpHint: { en: "Multi-section academic consistency.", hi: "शैक्षणिक एकरूपता।" },
  },
  {
    id: "q14",
    categoryId: "communication",
    prompt: {
      en: "Are parent-student relationships explicitly verified by school administration before notifications dispatch?",
      hi: "क्या संदेश भेजने से पहले अभिभावक-छात्र संबंध विद्यालय द्वारा सत्यापित होते हैं?",
    },
    helpHint: { en: "Prevents unauthorized child data delivery.", hi: "सत्यापित परिवार पहुँच।" },
  },
  {
    id: "q15",
    categoryId: "communication",
    prompt: {
      en: "Do notices respect recipient preferences cleanly instead of relying on informal broadcast groups?",
      hi: "क्या औपचारिक सूचनाएँ अनौपचारिक चैट समूहों के बजाय सुरक्षित माध्यम से जाती हैं?",
    },
    helpHint: { en: "Auditable parent communication channel.", hi: "विश्वसनीय परिपत्र वितरण।" },
  },
  {
    id: "q16",
    categoryId: "lms",
    prompt: {
      en: "Can teachers post structured coursework instructions, resources, and deadlines per subject cohort?",
      hi: "क्या शिक्षक विषय-वार अध्ययन सामग्री और गृहकार्य समय-सीमा व्यवस्थित कर सकते हैं?",
    },
    helpHint: { en: "Digital continuity beyond classroom bells.", hi: "कक्षा उपरांत अध्ययन सहयोग।" },
  },
  {
    id: "q17",
    categoryId: "lms",
    prompt: {
      en: "Are homework revisions, feedback comments, and quiz attempts archived alongside the student term?",
      hi: "क्या गृहकार्य प्रतिक्रिया और मूल्यांकन प्रयास शैक्षणिक सत्र के साथ सुरक्षित रहते हैं?",
    },
    helpHint: { en: "Structured formative feedback history.", hi: "मूल्यांकन प्रगति इतिहास।" },
  },
  {
    id: "q18",
    categoryId: "security",
    prompt: {
      en: "Are roles strictly scoped (so teachers cannot open school payroll and parents cannot open other families)?",
      hi: "क्या सिस्टम भूमिकाएँ अलग-अलग हैं ताकि शिक्षक पेरोल या अन्य परिवारों का डेटा न देख सकें?",
    },
    helpHint: { en: "Role-based access boundary enforcement.", hi: "भूमिका आधारित डेटा सुरक्षा।" },
  },
  {
    id: "q19",
    categoryId: "security",
    prompt: {
      en: "Do students use institution-issued accounts with safeguarding protections instead of open self-signup?",
      hi: "क्या छात्रों के लिए खुले साइन-अप के बजाय विद्यालय-प्रदत्त सुरक्षित खाते उपयोग होते हैं?",
    },
    helpHint: { en: "Protects minor accounts from impersonation.", hi: "छात्र खाता सुरक्षा।" },
  },
  {
    id: "q20",
    categoryId: "security",
    prompt: {
      en: "Can administrative staff inspect an audit log of fee changes, mark edits, and website publications?",
      hi: "क्या शुल्क, अंक या वेबसाइट प्रकाशन में हुए बदलावों का ऑडिट इतिहास उपलब्ध है?",
    },
    helpHint: { en: "Accountability across campus desks.", hi: "परिवर्तन ऑडिट पारदर्शिता।" },
  },
  {
    id: "q21",
    categoryId: "reporting",
    prompt: {
      en: "Can leadership view branch attendance completion and fee collections without manually merging CSV files?",
      hi: "क्या प्रधानाचार्य बिना मैन्युअल फ़ाइल मिलाए दैनिक उपस्थिति व शुल्क संग्रह देख सकते हैं?",
    },
    helpHint: { en: "Timely operational visibility.", hi: "त्वरित नेतृत्व अंतर्दृष्टि।" },
  },
  {
    id: "q22",
    categoryId: "reporting",
    prompt: {
      en: "Are exported financial or attendance spreadsheets sanitized safely against formula injection?",
      hi: "क्या एक्सपोर्ट की गई रिपोर्ट स्प्रेडशीट फ़ॉर्मूला सुरक्षा नियमों का पालन करती हैं?",
    },
    helpHint: { en: "Safe CSV and institutional document exports.", hi: "सुरक्षित रिपोर्ट एक्सपोर्ट।" },
  },
] as const;

export const READINESS_POINTS: Record<ReadinessResponseValue, number | null> = {
  NOT_IMPLEMENTED: 0,
  PARTIALLY_IMPLEMENTED: 1,
  FULLY_IMPLEMENTED: 2,
  NOT_APPLICABLE: null,
};

export interface ReadinessCategoryResult {
  categoryId: string;
  label: LocalizedText;
  recommendedHref: string;
  answeredCount: number;
  applicableCount: number;
  naCount: number;
  earnedPoints: number;
  maxPoints: number;
  score: number | null;
}

export interface ReadinessAssessmentResult {
  overallScore: number;
  answeredQuestions: number;
  totalQuestions: number;
  applicableQuestions: number;
  naCount: number;
  completionPercent: number;
  readinessBand: LocalizedText;
  categories: ReadinessCategoryResult[];
  strengths: ReadinessCategoryResult[];
  priorityAreas: ReadinessCategoryResult[];
}

export function calculateReadinessAssessment(
  responses: Readonly<Record<string, ReadinessResponseValue>>,
): ReadinessAssessmentResult {
  let totalEarned = 0;
  let totalMax = 0;
  let answeredQuestions = 0;
  let applicableQuestions = 0;
  let naCount = 0;

  const categoryBuckets = new Map<
    string,
    { earned: number; max: number; answered: number; applicable: number; na: number }
  >();

  for (const cat of READINESS_CATEGORIES) {
    categoryBuckets.set(cat.id, { earned: 0, max: 0, answered: 0, applicable: 0, na: 0 });
  }

  for (const question of READINESS_QUESTIONS) {
    const val = responses[question.id];
    if (!val) continue;
    answeredQuestions += 1;
    const bucket = categoryBuckets.get(question.categoryId)!;
    bucket.answered += 1;

    const pts = READINESS_POINTS[val];
    if (pts === null) {
      naCount += 1;
      bucket.na += 1;
    } else {
      applicableQuestions += 1;
      bucket.applicable += 1;
      totalEarned += pts;
      totalMax += 2;
      bucket.earned += pts;
      bucket.max += 2;
    }
  }

  const overallScore = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;

  const categories: ReadinessCategoryResult[] = READINESS_CATEGORIES.map((cat) => {
    const bucket = categoryBuckets.get(cat.id)!;
    const score = bucket.max > 0 ? Math.round((bucket.earned / bucket.max) * 100) : null;
    return {
      categoryId: cat.id,
      label: cat.label,
      recommendedHref: cat.recommendedHref,
      answeredCount: bucket.answered,
      applicableCount: bucket.applicable,
      naCount: bucket.na,
      earnedPoints: bucket.earned,
      maxPoints: bucket.max,
      score,
    };
  });

  const strengths = categories.filter((c) => c.score !== null && c.score >= 75);
  const priorityAreas = categories
    .filter((c) => c.score !== null && c.score < 60)
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0));

  const readinessBand: LocalizedText =
    applicableQuestions === 0
      ? { en: "Incomplete Self-Assessment", hi: "अपूर्ण स्व-मूल्यांकन" }
      : overallScore >= 80
        ? { en: "Integrated Digital Foundation", hi: "सुदृढ़ डिजिटल आधार" }
        : overallScore >= 50
          ? { en: "Transitional Hybrid Operations", hi: "संक्रमणकालीन मिश्रित संचालन" }
          : { en: "Manual / Fragmented Baseline", hi: "मैन्युअल / बिखरा हुआ आधार" };

  return {
    overallScore,
    answeredQuestions,
    totalQuestions: READINESS_QUESTIONS.length,
    applicableQuestions,
    naCount,
    completionPercent: Math.round((answeredQuestions / READINESS_QUESTIONS.length) * 100),
    readinessBand,
    categories,
    strengths,
    priorityAreas,
  };
}
