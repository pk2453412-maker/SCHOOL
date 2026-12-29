import type { DeskBorrower } from "./library-circulation";
export type ShelfBook = {
  id: string;
  title: string;
  subtitle?: string | null;
  language?: string | null;
  recommendedGrade?: string | null;
  description?: string | null;
  authors: { author: { name: string } }[];
  editions: ShelfEdition[];
  counts: { total: number; available: number; onLoan: number };
};
export type ShelfEdition = {
  id: string;
  isbn13?: string | null;
  isbn10?: string | null;
  publisherName?: string | null;
  editionLabel?: string | null;
  publicationYear?: number | null;
  category?: { id: string; name: string } | null;
  copies?: ShelfCopy[];
};
export type ShelfCopy = {
  id: string;
  barcode: string;
  accessionNumber: string;
  rack: string | null;
  shelf: string | null;
  condition: string;
  status: string;
  library?: { id: string; name: string };
  edition?: { id: string; title: { id: string; title: string } };
};
export type LibraryCandidate = { id: string; name: string; code: string };
export type CandidatePage = {
  candidates: LibraryCandidate[];
  nextCursor: string | null;
  schoolDate: string;
};
export type ShelfMember = {
  id: string;
  membershipNo: string;
  status: string;
  memberType: string;
  validFrom: string;
  validUntil: string | null;
  student?: { preferredDisplayName: string; admissionNumber?: string } | null;
  employee?: { displayName: string; employeeCode?: string } | null;
};
export type BorrowerProfile = DeskBorrower & {
  member: { memberType: string; identityCode: string | null; updatedAt: string };
  loans: {
    id: string;
    title: string;
    status: string;
    dueAt: string;
    accessionNumber: string;
    returnedAt: string | null;
    isOverdue: boolean;
  }[];
  reservations: { id: string; title: string; status: string }[];
};
export const membershipKinds = ["STUDENT", "TEACHER", "STAFF"] as const;
export const membershipStates = ["ACTIVE", "SUSPENDED", "EXPIRED", "CLOSED"] as const;
export const memberDisplay = (m: ShelfMember) =>
  m.student?.preferredDisplayName || m.employee?.displayName || m.membershipNo;
export const bookByline = (book: ShelfBook) => book.authors.map((a) => a.author.name).join(", ");
export function membershipPayload(
  fields: { membershipNo: string; validFrom: string; validUntil: string; status: string },
  link: { libraryId: string; memberType: string; personId: string } | { updatedAt: string },
) {
  const number = fields.membershipNo.trim(),
    from = fields.validFrom.trim(),
    until = fields.validUntil.trim();
  const date = (s: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s;
  if (!number) throw new Error("Enter a membership number");
  if (!date(from) || (until && !date(until)))
    throw new Error("Enter valid dates in YYYY-MM-DD format");
  if (until && until < from) throw new Error("Expiry cannot precede the start date");
  const common = { membershipNo: number, validFrom: from, validUntil: until || null };
  if ("updatedAt" in link) return { ...common, updatedAt: link.updatedAt, status: fields.status };
  if (!link.personId || !link.libraryId) throw new Error("Choose a person and library");
  return {
    ...common,
    libraryId: link.libraryId,
    memberType: link.memberType,
    ...(link.memberType === "STUDENT"
      ? { studentId: link.personId }
      : { employeeId: link.personId }),
  };
}
export function copyChanges(copy: ShelfCopy, rack: string, shelf: string, condition: string) {
  const location = { rack: rack.trim() || null, shelf: shelf.trim() || null };
  if (condition === copy.condition) return location;
  if (!["AVAILABLE", "DAMAGED"].includes(copy.status))
    throw new Error("Only location can be changed for this copy");
  return { ...location, condition, status: condition === "DAMAGED" ? "DAMAGED" : "AVAILABLE" };
}
export const collectionHindi: Readonly<Record<string, string>> = {
  "Name or member ID": "नाम या सदस्य संख्या",
  "Enter a book title": "पुस्तक का शीर्षक लिखें",
  Description: "विवरण",
  "Book catalog": "पुस्तक सूची",
  Books: "पुस्तकें",
  Copies: "प्रतियाँ",
  Members: "सदस्य",
  "Library members": "पुस्तकालय सदस्य",
  "Add member": "सदस्य जोड़ें",
  "Edit member": "सदस्य बदलें",
  "Save member": "सदस्य सहेजें",
  "Membership number": "सदस्यता संख्या",
  "Valid from": "आरंभ तिथि",
  "Valid until": "समाप्ति तिथि",
  "Member type": "सदस्य का प्रकार",
  "Search people": "व्यक्ति खोजें",
  "Name, admission or employee number": "नाम, प्रवेश या कर्मचारी संख्या",
  "Choose a person and library": "व्यक्ति और पुस्तकालय चुनें",
  "Enter a membership number": "सदस्यता संख्या लिखें",
  "Enter valid dates in YYYY-MM-DD format": "सही तारीख YYYY-MM-DD में लिखें",
  "Expiry cannot precede the start date": "समाप्ति तिथि आरंभ से पहले नहीं हो सकती",
  "Borrowing policy": "उधार नीति",
  "Loan days": "उधार के दिन",
  "Loan limit": "उधार सीमा",
  "Renewal limit": "नवीनीकरण सीमा",
  "Select library": "पुस्तकालय चुनें",
  "No matching people": "कोई व्यक्ति नहीं मिला",
  "Type at least two characters": "कम से कम दो अक्षर लिखें",
  "New membership": "नई सदस्यता",
  "Change person": "व्यक्ति बदलें",
  "Add book": "पुस्तक जोड़ें",
  "Edit book": "पुस्तक बदलें",
  "Save book": "पुस्तक सहेजें",
  "Book title": "पुस्तक का शीर्षक",
  Subtitle: "उपशीर्षक",
  "Authors, one per line": "लेखक, हर पंक्ति में एक",
  Edition: "संस्करण",
  Category: "श्रेणी",
  "No category": "बिना श्रेणी",
  Publisher: "प्रकाशक",
  "Publication year": "प्रकाशन वर्ष",
  Language: "भाषा",
  "Recommended grade": "अनुशंसित कक्षा",
  "Check the ISBN": "ISBN जाँचें",
  "Add copy": "प्रति जोड़ें",
  "Edit copy": "प्रति बदलें",
  "Save copy": "प्रति सहेजें",
  "Add copies": "प्रतियाँ जोड़ें",
  "Generate labels": "कोड बनाएँ",
  "Accession number": "परिग्रहण संख्या",
  Barcode: "बारकोड",
  Rack: "रैक",
  Shelf: "शेल्फ",
  Quantity: "संख्या",
  Prefix: "उपसर्ग",
  Available: "उपलब्ध",
  "On loan": "उधार पर",
  "No copies": "कोई प्रति नहीं",
  "No books found": "कोई पुस्तक नहीं मिली",
  "No members found": "कोई सदस्य नहीं मिला",
  "Book details": "पुस्तक का विवरण",
  "Export CSV": "CSV डाउनलोड करें",
  "Search books, members or barcodes": "पुस्तक, सदस्य या बारकोड खोजें",
  "Title, author, ISBN or barcode": "शीर्षक, लेखक, ISBN या बारकोड",
  "Title, barcode, accession or shelf": "शीर्षक, बारकोड, परिग्रहण या शेल्फ",
  Library: "पुस्तकालय",
  Back: "वापस",
  Cancel: "रद्द करें",
  Status: "स्थिति",
  Search: "खोजें",
  Saved: "सहेजा गया",
  STUDENT: "विद्यार्थी",
  STAFF: "कर्मचारी",
  TEACHER: "शिक्षक",
  EXPIRED: "समाप्त",
  CLOSED: "बंद",
  SUSPENDED: "निलंबित",
  "Load more": "और दिखाएँ",
  "Active borrowing": "उधार ली गई पुस्तकें",
  "Overdue loans": "विलंबित पुस्तकें",
  "No matching library records": "कोई रिकॉर्ड नहीं मिला",
  "No libraries available": "कोई पुस्तकालय उपलब्ध नहीं",
  "Select book": "पुस्तक चुनें",
  "Select edition": "संस्करण चुनें",
  "Book saved": "पुस्तक सहेजी गई",
  "Copy saved": "प्रति सहेजी गई",
  "Member saved": "सदस्य सहेजा गया",
  "Print labels": "लेबल प्रिंट करें",
  "Edit edition": "संस्करण बदलें",
};
