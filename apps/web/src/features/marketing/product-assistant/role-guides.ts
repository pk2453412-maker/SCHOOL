import type { GuideText } from "./support-topics";

function role(
  en: string,
  hi: string,
  aliases: string,
  tasks: string,
  focus: [string, string, string],
) {
  return {
    name: { en, hi, hinglish: en },
    aliases: aliases.split("|"),
    tasks: tasks.split(" "),
    focus: { en: focus[0], hi: focus[1], hinglish: focus[2] } satisfies GuideText,
  };
}

// A guide selection is never used as an identity or an authorization decision.
export const roleGuides = {
  SUPER_ADMIN: role(
    "Super Admin",
    "सुपर एडमिन",
    "platform admin|superadmin|प्लेटफॉर्म एडमिन",
    "queue onboarding knowledge",
    [
      "Start in the platform workspace. Choose the correct support channel before reviewing a case. School investigations require separate approval.",
      "प्लेटफ़ॉर्म में केस देखने से पहले सही सहायता चैनल चुनें। स्कूल की जाँच के लिए अलग अनुमति चाहिए।",
      "Platform mein case dekhne se pehle sahi support channel chunein. School investigation ke liye alag approval chahiye.",
    ],
  ),
  SALES_EXECUTIVE: role(
    "Sales Partner",
    "सेल्स पार्टनर",
    "sales executive|reseller|sales agent|सेल्स एग्जीक्यूटिव",
    "leads demo partner-setup",
    [
      "Use the partner workspace for assigned prospects, demonstrations and onboarding. Check for an existing lead first.",
      "पार्टनर पोर्टल में सौंपे गए ग्राहक, डेमो और शुरुआत के काम देखें। पहले मौजूदा लीड जाँचें।",
      "Partner workspace mein assigned prospects, demos aur onboarding dekhein. Pehle existing lead check karein.",
    ],
  ),
  SCHOOL_OWNER: role(
    "School Owner",
    "स्कूल मालिक",
    "owner|school malik|स्कूल ओनर|विद्यालय मालिक",
    "billing permissions branches tickets reports",
    [
      "Confirm the active school before checking plan usage, branch settings or access. A different school requires its own membership.",
      "प्लान, शाखा और पहुँच जाँचने से पहले सक्रिय स्कूल देखें। हर स्कूल के लिए अलग सदस्यता चाहिए।",
      "Plan, branch aur permissions se pehle active school check karein. Har school ki apni membership chahiye.",
    ],
  ),
  SCHOOL_ADMIN: role(
    "School Admin",
    "स्कूल एडमिन",
    "school administrator|school adminstrator|विद्यालय प्रशासक",
    "classes admissions staff tickets",
    [
      "Start with the active session. Set up classes before assigning students and staff. Some permission changes require the owner.",
      "सक्रिय सत्र में पहले कक्षाएँ बनाएँ, फिर छात्र और स्टाफ जोड़ें। कुछ अनुमतियों के लिए मालिक की ज़रूरत है।",
      "Active session mein classes banakar student aur staff assign karein. Kuch permissions owner hi badal sakta hai.",
    ],
  ),
  BRANCH_ADMIN: role(
    "Branch Admin",
    "शाखा एडमिन",
    "branch administrator|branch incharge|ब्रांच एडमिन",
    "admissions mark-attendance reports tickets",
    [
      "Select the assigned branch and session before checking admissions or registers. Ticket access normally covers your own requests.",
      "प्रवेश या रजिस्टर से पहले अपनी शाखा और सत्र चुनें। आम तौर पर आप अपने टिकट देख सकते हैं।",
      "Admissions ya register se pehle assigned branch aur session chunein. Default mein apne tickets dekh sakte hain.",
    ],
  ),
  PRINCIPAL: role(
    "Principal",
    "प्रधानाचार्य",
    "principal sir|headmaster|प्रिंसिपल|प्रधानाचार्या",
    "approve-attendance leave-approval publish-results reports",
    [
      "Review class and term filters before approvals. Check pending corrections before releasing results.",
      "मंज़ूरी से पहले कक्षा और सत्र जाँचें। परिणाम जारी करने से पहले लंबित सुधार देखें।",
      "Approval se pehle class aur term check karein. Results se pehle pending corrections dekhein.",
    ],
  ),
  VICE_PRINCIPAL: role(
    "Vice Principal",
    "उप प्रधानाचार्य",
    "viceprincipal|vice principal|वाइस प्रिंसिपल|उपप्रधानाचार्य",
    "substitute approve-attendance review-marks",
    [
      "Review substitutions, attendance and marks. Reviewing a result and publishing it require different permissions.",
      "प्रतिस्थापन, उपस्थिति और अंक जाँचें। परिणाम की समीक्षा और प्रकाशन की अनुमतियाँ अलग हैं।",
      "Substitution, attendance aur marks review karein. Result review aur publish ki permissions alag hain.",
    ],
  ),
  ACADEMIC_COORDINATOR: role(
    "Academic Coordinator",
    "शैक्षणिक समन्वयक",
    "academic co ordinator|academics coordinator|अकादमिक समन्वयक",
    "classes timetable schedule grade-work",
    [
      "Set up subjects and sections before allocating periods. Check teacher availability and exam clashes.",
      "पीरियड बाँटने से पहले विषय और सेक्शन तय करें। शिक्षक की उपलब्धता और परीक्षा का समय जाँचें।",
      "Periods se pehle subjects aur sections set karein. Teacher availability aur exam clashes check karein.",
    ],
  ),
  EXAMINATION_CONTROLLER: role(
    "Examination Controller",
    "परीक्षा नियंत्रक",
    "exam controller|exam incharge|exam coordinator|परीक्षा प्रभारी",
    "schedule enter-marks review-marks publish-results",
    [
      "Choose the exam and term. Separate scheduling, marks review and publication. Check corrections before final approval.",
      "परीक्षा और सत्र चुनें। समय, अंक समीक्षा और प्रकाशन अलग चरण हैं। अंतिम मंज़ूरी से पहले सुधार जाँचें।",
      "Exam aur term chunein. Schedule, marks review aur publication alag steps hain. Approval se pehle corrections dekhein.",
    ],
  ),
  TEACHER: role(
    "Teacher",
    "शिक्षक",
    "teacher portal|adhyapak|टीचर|शिक्षिका|अध्यापक",
    "mark-attendance set-homework grade-work enter-marks view-timetable",
    [
      "Choose an assigned class, section and subject. If a class is missing, ask the school to check the timetable and teaching assignment.",
      "अपनी कक्षा, सेक्शन और विषय चुनें। कक्षा न मिले तो स्कूल से समय सारणी और नियुक्ति जाँचने को कहें।",
      "Assigned class, section aur subject chunein. Class missing ho toh timetable aur assignment school se check karwayein.",
    ],
  ),
  CLASS_TEACHER: role(
    "Class Teacher",
    "कक्षा शिक्षक",
    "class incharge|class teacher|क्लास टीचर|कक्षा अध्यापक",
    "mark-attendance correct-attendance meetings leave-approval",
    [
      "Work with the assigned homeroom register, leave requests and parent meetings. Subject teaching may require an additional role.",
      "अपनी कक्षा का रजिस्टर, छुट्टी और अभिभावक बैठक देखें। विषय पढ़ाने के लिए अलग भूमिका लग सकती है।",
      "Assigned class ka register, leave aur parent meetings dekhein. Subject teaching ke liye extra role lag sakta hai.",
    ],
  ),
  ACCOUNTANT: role(
    "Accountant",
    "लेखाकार",
    "accounts staff|cashier|accountant|अकाउंटेंट|मुनीम",
    "invoice collect reconcile issue-receipt",
    [
      "Check the term, student and invoice before recording fees. Reconcile an existing transaction before issuing a receipt.",
      "फीस दर्ज करने से पहले सत्र, छात्र और बिल जाँचें। रसीद देने से पहले लेनदेन का मिलान करें।",
      "Fee record karne se pehle term, student aur invoice verify karein. Receipt se pehle transaction match karein.",
    ],
  ),
  HR_MANAGER: role(
    "HR Manager",
    "एचआर मैनेजर",
    "hr|human resources|एच आर|मानव संसाधन",
    "staff onboard-staff leave-approval payroll",
    [
      "Start with the employee profile. Review attendance and approved leave for the pay period before calculating payroll.",
      "कर्मचारी प्रोफ़ाइल जाँचें। वेतन गणना से पहले अवधि की उपस्थिति और स्वीकृत छुट्टी देखें।",
      "Employee profile se shuru karein. Payroll se pehle pay period ki attendance aur approved leave check karein.",
    ],
  ),
  RECEPTIONIST: role(
    "Receptionist",
    "रिसेप्शनिस्ट",
    "reception desk|reception|रिसेप्शन",
    "enquiries register-visitor checkout",
    [
      "Check existing enquiries before recording a new one. Keep visits separate from admission decisions.",
      "नई पूछताछ से पहले पुरानी प्रविष्टि देखें। आगंतुक की एंट्री और प्रवेश का निर्णय अलग रखें।",
      "Nayi enquiry se pehle old entry check karein. Visitor entry aur admission approval alag rakhein.",
    ],
  ),
  ADMISSION_MANAGER: role(
    "Admission Manager",
    "प्रवेश प्रबंधक",
    "admissions manager|admission officer|एडमिशन मैनेजर",
    "enquiries verify-docs admissions",
    [
      "Follow the application from enquiry through verification to enrolment. Check for an existing student before conversion.",
      "पूछताछ से सत्यापन और नामांकन तक आवेदन देखें। बदलने से पहले मौजूदा छात्र रिकॉर्ड जाँचें।",
      "Enquiry se verification aur enrolment tak application dekhein. Conversion se pehle existing student check karein.",
    ],
  ),
  LIBRARIAN: role(
    "Librarian",
    "पुस्तकालयाध्यक्ष",
    "library staff|library manager|लाइब्रेरियन",
    "library issue-book return-book fine",
    [
      "Check the physical copy and member before circulation. A title can have multiple barcodes for different copies.",
      "लेनदेन से पहले सदस्य और सही प्रति जाँचें। एक किताब की अलग प्रतियों के अलग बारकोड हो सकते हैं।",
      "Circulation se pehle member aur exact copy verify karein. Ek title ki har copy ka barcode alag ho sakta hai.",
    ],
  ),
  TRANSPORT_MANAGER: role(
    "Transport Manager",
    "परिवहन प्रबंधक",
    "transport incharge|fleet manager|ट्रांसपोर्ट मैनेजर",
    "fleet routes riders trips",
    [
      "Set up a vehicle and route before assigning riders. Check capacity and stop order for both journeys.",
      "यात्री जोड़ने से पहले वाहन और रूट तय करें। दोनों यात्राओं की क्षमता और स्टॉप का क्रम जाँचें।",
      "Riders assign karne se pehle vehicle aur route set karein. Dono trips mein capacity aur stop order check karein.",
    ],
  ),
  TRANSPORT_DRIVER: role(
    "Transport Driver",
    "बस चालक",
    "bus driver|driver|ड्राइवर|चालक",
    "trip-view bus-roll leave",
    [
      "Check the assigned trip and stops while parked. Do not interact with the portal while driving.",
      "गाड़ी खड़ी करके तय यात्रा और स्टॉप देखें। गाड़ी चलाते समय पोर्टल का इस्तेमाल न करें।",
      "Gaadi park karke assigned trip aur stops dekhein. Driving ke waqt portal use na karein.",
    ],
  ),
  BUS_ATTENDANT: role(
    "Bus Attendant",
    "बस सहायक",
    "bus helper|conductor|बस अटेंडेंट|परिचालक",
    "bus-roll trip-view leave",
    [
      "Use the assigned trip list to check each boarding and drop. Ask the transport team to resolve roster differences.",
      "तय यात्रा सूची से चढ़ने और उतरने की पुष्टि करें। सूची में अंतर हो तो परिवहन टीम से संपर्क करें।",
      "Assigned trip list se boarding aur drop confirm karein. Roster mismatch transport team ko batayein.",
    ],
  ),
  HOSTEL_WARDEN: role(
    "Hostel Warden",
    "छात्रावास अधीक्षक",
    "warden|hostel manager|वार्डन",
    "rooms bed hostel-roll mess",
    [
      "Check the hostel, room capacity and active resident list before allocating beds or taking the roll.",
      "बिस्तर देने या उपस्थिति से पहले छात्रावास, कमरे की क्षमता और निवासी सूची जाँचें।",
      "Bed allotment ya roll call se pehle hostel, room capacity aur resident list dekhein.",
    ],
  ),
  INVENTORY_MANAGER: role(
    "Inventory Manager",
    "भंडार प्रबंधक",
    "store manager|stock manager|इन्वेंटरी मैनेजर",
    "stocktake transfer issue-stock receive-stock",
    [
      "Select the correct store and item unit. Reconcile physical counts before reviewing transfers.",
      "सही स्टोर और इकाई चुनें। स्थानांतरण से पहले वास्तविक गिनती का मिलान करें।",
      "Store aur unit chunein. Transfer review se pehle physical count match karein.",
    ],
  ),
  INVENTORY_CLERK: role(
    "Inventory Clerk",
    "भंडार लिपिक",
    "store clerk|storekeeper|स्टोर कीपर",
    "receive-stock issue-stock stock-view",
    [
      "Use the store register for incoming and issued quantities. Refer transfer approvals to the inventory manager.",
      "आवक और जारी मात्रा स्टोर रजिस्टर में देखें। स्थानांतरण की मंज़ूरी प्रबंधक से लें।",
      "Incoming aur issued quantity store register mein dekhein. Transfer approval manager se lein.",
    ],
  ),
  PROCUREMENT_MANAGER: role(
    "Procurement Manager",
    "क्रय प्रबंधक",
    "purchase manager|procurement officer|खरीद प्रबंधक",
    "request quotes purchase goods",
    [
      "Follow the purchase request through quotes, approval, order and receipt. Check quantities against the order.",
      "माँग से कोटेशन, मंज़ूरी, ऑर्डर और प्राप्ति तक जाँच करें। मात्रा का ऑर्डर से मिलान करें।",
      "Request, quotation, approval, order aur receipt track karein. Quantity order se verify karein.",
    ],
  ),
  ASSET_MANAGER: role(
    "Asset Manager",
    "संपत्ति प्रबंधक",
    "assets manager|asset incharge|एसेट मैनेजर",
    "register-asset assign-asset repair",
    [
      "Check the asset tag and current custodian before changing an assignment or opening a repair order.",
      "आवंटन या मरम्मत से पहले टैग और मौजूदा ज़िम्मेदार व्यक्ति जाँचें।",
      "Assignment ya repair se pehle asset tag aur current custodian verify karein.",
    ],
  ),
  FRONT_OFFICE_STAFF: role(
    "Front Office Staff",
    "फ्रंट ऑफिस स्टाफ",
    "front office|front desk|security guard|फ्रंट डेस्क",
    "register-visitor checkout visitor-report",
    [
      "Check the visit purpose and host. Update the original visit on exit to avoid duplicate entries.",
      "आने का कारण और मेज़बान जाँचें। जाते समय उसी प्रविष्टि को अपडेट करें।",
      "Visit ka purpose aur host verify karein. Exit par wahi entry update karein.",
    ],
  ),
  WEBSITE_MANAGER: role(
    "Website Manager",
    "वेबसाइट प्रबंधक",
    "webmaster|website designer|वेबसाइट मैनेजर",
    "edit-site preview request-publish",
    [
      "Edit the draft and preview each layout. Submit it for approval. Requesting publication does not make a page live.",
      "ड्राफ्ट बदलकर हर लेआउट देखें। मंज़ूरी के लिए भेजें। अनुरोध भेजते ही पेज लाइव नहीं होता।",
      "Draft edit karke layouts preview karein. Approval ke liye bhejein. Request bhejne se page live nahi hota.",
    ],
  ),
  STUDENT: role(
    "Student",
    "छात्र",
    "pupil|learner|vidyarthi|विद्यार्थी|स्टूडेंट",
    "homework view-timetable quiz report-card view-attendance",
    [
      "Sign in to your own school workspace. Check the active term and published work. Ask a teacher about missing assignments.",
      "अपने स्कूल खाते में सत्र और प्रकाशित काम देखें। असाइनमेंट न मिले तो शिक्षक से पूछें।",
      "Apne school login mein active term aur published work dekhein. Missing assignment ke liye teacher se poochhein.",
    ],
  ),
  PARENT: role(
    "Parent",
    "अभिभावक",
    "guardian|parents|parent portal|पैरेंट|पालक",
    "family-dashboard receipts view-homework report-card leave",
    [
      "Choose your linked child before checking attendance, published results or fees. Ask the school to correct missing links.",
      "उपस्थिति, परिणाम या फीस से पहले जुड़े बच्चे को चुनें। लिंक न मिले तो स्कूल से जाँच करवाएँ।",
      "Attendance, result ya fees se pehle linked child chunein. Link missing ho toh school se check karwayein.",
    ],
  ),
} as const;
export type RoleKey = keyof typeof roleGuides;
export const roleKeys = Object.keys(roleGuides) as RoleKey[];
