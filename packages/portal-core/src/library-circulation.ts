export type LibraryScanKind = "copy" | "isbn" | "card";

function normalizeIsbn(code: string) {
  const isbn = code.replace(/[\s-]/g, "").toUpperCase();
  if (/^\d{9}[\dX]$/.test(isbn)) {
    const sum = [...isbn].reduce(
      (total, digit, index) => total + (digit === "X" ? 10 : Number(digit)) * (10 - index),
      0,
    );
    return sum % 11 === 0 ? isbn : null;
  }
  if (!/^(978|979)\d{10}$/.test(isbn)) return null;
  const sum = [...isbn].reduce(
    (total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1),
    0,
  );
  return sum % 10 === 0 ? isbn : null;
}

export function normalizeLibraryScan(raw: string, kind: LibraryScanKind): string | null {
  const code = raw.trim();
  if (kind === "card") {
    return code.length <= 512 &&
      /^(?:https?:\/\/[^/?#\s]+)?\/api\/v1\/public\/id-cards\/verify\?[^\s#]+$/.test(code)
      ? code
      : null;
  }
  if (kind === "isbn") return normalizeIsbn(code);
  if (normalizeIsbn(code)) return null;
  const value = code.replace(/^LIB:/i, "");
  return /^[a-zA-Z0-9._-][a-zA-Z0-9._/-]{0,99}$/.test(value) && !normalizeIsbn(value)
    ? value
    : null;
}

export type DeskMode = "issue" | "return" | "renew";
export const deskConditions = ["NEW", "GOOD", "FAIR", "DAMAGED"] as const;
export type DeskCondition = (typeof deskConditions)[number];

export interface DeskCopyLookup {
  copy: {
    id: string;
    libraryId: string;
    libraryName: string;
    title: string;
    barcode: string;
    accessionNumber: string;
    status: string;
    condition: string;
    rack: string | null;
    shelf: string | null;
    priorityMemberId?: string | null;
  };
  activeLoan: {
    id: string;
    dueAt: string;
    memberName: string;
    membershipNo: string;
    renewalCount: number;
    renewalDueAt?: string | null;
    renewalBlock?: string | null;
    fineQuote?: { amountMinor: string; currencyCode: string } | null;
  } | null;
}

export interface DeskBorrower {
  member: {
    id: string;
    libraryId: string;
    membershipNo: string;
    displayName: string;
    status: string;
    validFrom: string;
    validUntil: string | null;
    libraryName: string;
  };
  eligibility: { activeLoanCount: number; overdueCount: number; remainingCapacity: number | null };
  policy: { maxLoans: number; loanDays: number; maxRenewals: number } | null;
  schoolDate: string;
  issueDueAt: string | null;
}

export function issueBlock(copy: DeskCopyLookup["copy"], data: DeskBorrower) {
  const { member, policy, eligibility, schoolDate } = data;
  if (member.libraryId !== copy.libraryId) return "Member belongs to another library";
  if (
    member.status !== "ACTIVE" ||
    member.validFrom > schoolDate ||
    (member.validUntil && member.validUntil < schoolDate)
  )
    return "Membership is not active";
  if (!policy || !data.issueDueAt) return "No active borrowing policy";
  if (eligibility.remainingCapacity === null || eligibility.remainingCapacity <= 0)
    return "Borrowing limit reached";
  if (copy.priorityMemberId && copy.priorityMemberId !== member.id)
    return "Another member has priority";
  return null;
}

export function copyBlock(mode: DeskMode, result: DeskCopyLookup) {
  const { copy, activeLoan } = result;
  if (mode === "issue") {
    return !activeLoan && ["AVAILABLE", "RESERVED"].includes(copy.status)
      ? null
      : "Copy is not available";
  }
  if (!activeLoan) return "No active loan for this copy";
  if (mode === "renew")
    return activeLoan.renewalBlock ?? (activeLoan.renewalDueAt ? null : "Renewal not available");
  return activeLoan.fineQuote === null ? "No active borrowing policy" : null;
}

export function formatDeskFine(minor: string, currency: string, locale: string) {
  const formatter = new Intl.NumberFormat(locale, { style: "currency", currency });
  return formatter.format(
    Number(minor) / 10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2),
  );
}

export const circulationHindi: Readonly<Record<string, string>> = {
  "Find copy": "प्रति खोजें",
  "Scan book": "पुस्तक स्कैन करें",
  "Scan another": "अगली प्रति स्कैन करें",
  "Scan student card": "छात्र कार्ड स्कैन करें",
  "Open camera": "कैमरा खोलें",
  "Close camera": "कैमरा बंद करें",
  "Camera preview": "कैमरा दृश्य",
  "Align the barcode inside the frame": "बारकोड को फ्रेम में रखें",
  "or enter manually": "या कोड लिखें",
  "Barcode or accession number": "बारकोड या परिग्रहण संख्या",
  "Scan an official student card.": "आधिकारिक छात्र कार्ड स्कैन करें।",
  "Camera timed out. Try again or enter the code.": "समय समाप्त हुआ। फिर कोशिश करें या कोड लिखें।",
  "Camera unavailable. Check permission or use manual entry.":
    "कैमरा उपलब्ध नहीं है। अनुमति जाँचें या कोड लिखें।",
  "Show one physical copy barcode, not the ISBN.":
    "केवल एक प्रति का बारकोड दिखाएँ। ISBN का उपयोग न करें।",
  "Enter a physical copy barcode or accession number.": "प्रति का बारकोड या परिग्रहण संख्या लिखें।",
  "More options": "और विकल्प",
  "Fewer options": "कम विकल्प",
  "Circulation history": "लेनदेन का इतिहास",
  "Library access unavailable": "पुस्तकालय की पहुँच उपलब्ध नहीं है",
  "No circulation yet": "अभी कोई लेनदेन नहीं है",
  "Checking…": "जाँच जारी है…",
  "Saving…": "सहेज रहे हैं…",
  Book: "पुस्तक",
  "Book copy": "पुस्तक की प्रति",
  Member: "सदस्य",
  Review: "समीक्षा",
  Change: "बदलें",
  "Change copy": "प्रति बदलें",
  "Change member": "सदस्य बदलें",
  "Choose member": "सदस्य चुनें",
  "Search members": "सदस्य खोजें",
  "Name, membership or admission number": "नाम, सदस्यता या प्रवेश संख्या",
  "No members found": "कोई सदस्य नहीं मिला",
  Issue: "जारी करें",
  Return: "वापसी",
  Renew: "नवीनीकरण",
  "Confirm issue": "जारी करने की पुष्टि करें",
  "Confirm return": "वापसी की पुष्टि करें",
  "Confirm renewal": "नवीनीकरण की पुष्टि करें",
  "Book issued": "पुस्तक जारी हुई",
  "Book returned": "पुस्तक वापस मिली",
  "Loan renewed": "नवीनीकरण हुआ",
  "Issue date": "जारी करने की तारीख",
  "Due date": "वापसी की तारीख",
  "New due date": "वापसी की नई तारीख",
  "Previous renewals": "पिछले नवीनीकरण",
  "Fine quote": "अनुमानित जुर्माना",
  "Copy condition": "प्रति की स्थिति",
  "Select condition": "स्थिति चुनें",
  "Remaining capacity": "और कितनी पुस्तकें ले सकते हैं",
  "Member belongs to another library": "सदस्य दूसरे पुस्तकालय का है",
  "Membership is not active": "सदस्यता सक्रिय नहीं है",
  "No active borrowing policy": "उधार नीति सक्रिय नहीं है",
  "Borrowing limit reached": "उधार सीमा पूरी हो चुकी है",
  "Another member has priority": "दूसरे सदस्य को प्राथमिकता है",
  "Copy is not available": "प्रति उपलब्ध नहीं है",
  "No active loan for this copy": "यह प्रति उधार पर नहीं है",
  "Renewal not available": "नवीनीकरण उपलब्ध नहीं है",
  "Renewal limit reached": "नवीनीकरण की सीमा पूरी हो चुकी है",
  "A reservation prevents renewal": "आरक्षण के कारण नवीनीकरण संभव नहीं है",
  "Reserved for the next member": "अगले सदस्य के लिए आरक्षित",
  "Removed from circulation": "उधार से हटाई गई",
  "Available for issue": "जारी करने के लिए उपलब्ध",
  "Damaged copies stay unavailable.": "क्षतिग्रस्त प्रतियाँ अनुपलब्ध रहेंगी।",
  "No payment is collected on return.": "वापसी पर भुगतान नहीं लिया जाता।",
  "This issue was already recorded": "यह पुस्तक पहले ही जारी की गई थी",
  "Check the loan before retrying.": "फिर कोशिश करने से पहले उधार जाँचें।",
  "Offline. Reconnect to continue.": "ऑफ़लाइन हैं। जारी रखने के लिए फिर जुड़ें।",
  "Unable to complete the request": "अनुरोध पूरा नहीं हो सका",
  NEW: "नई",
  GOOD: "अच्छी",
  FAIR: "सामान्य",
  DAMAGED: "क्षतिग्रस्त",
  RESERVED: "आरक्षित",
  AVAILABLE: "उपलब्ध",
  ON_LOAN: "उधार पर",
  ACTIVE: "सक्रिय",
};

export function circulationLabel(value: string, t: (label: string) => string) {
  const translated = t(value);
  return translated !== value
    ? translated
    : value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " ");
}
