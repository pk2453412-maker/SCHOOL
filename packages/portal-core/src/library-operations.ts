import type { ShelfBook } from "./library-collection";
export const receiptMethods = ["PURCHASE", "DONATION", "TRANSFER", "REPLACEMENT", "OTHER"];
export const holdStates = ["WAITING", "READY", "FULFILLED", "CANCELLED", "EXPIRED"];
export type LibraryHold = {
  id: string;
  status: string;
  readyUntil: string | null;
  createdAt: string;
  member: { membershipNo: string };
  edition: { title: { title: string }; editionLabel?: string | null };
  copy: { accessionNumber: string } | null;
};
export type LibraryReceipt = {
  id: string;
  referenceNo: string;
  method: string;
  receivedDate: string;
  supplierOrDonor: string;
  totalCopies: number;
  totalCostMinor: string;
  currencyCode: string;
};
export function editionOptions(books: ShelfBook[]) {
  return books.flatMap((book) =>
    book.editions.map((e) => ({
      value: e.id,
      label: [
        book.title,
        e.editionLabel,
        e.publicationYear,
        e.isbn13 || e.isbn10 || e.publisherName || e.id.slice(-6),
      ]
        .filter(Boolean)
        .join(" · "),
    })),
  );
}
export function unitCostMinor(raw: string, currency: string) {
  const cost = raw.trim();
  if (!cost) return null;
  const digits =
    new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits ?? 2;
  const [whole, part = ""] = cost.split(".");
  if (!/^\d+(?:\.\d+)?$/.test(cost) || part.length > digits) throw new Error("Check unit cost");
  const value = (whole + part.padEnd(digits, "0")).replace(/^0+(?=\d)/, "");
  if (value.length > 15) throw new Error("Check unit cost");
  return value;
}
export function receiptItem(
  input: {
    editionId: string;
    quantity: string;
    cost: string;
    accessionPrefix: string;
    condition: string;
    rack: string;
    shelf: string;
  },
  currency: string,
) {
  const { cost, quantity, accessionPrefix, ...rest } = input;
  if (!input.editionId) throw new Error("Choose an edition");
  if (!/^\d+$/.test(quantity) || Number(quantity) < 1 || Number(quantity) > 100)
    throw new Error("Enter 1 to 100 copies");
  return {
    ...rest,
    accessionPrefix: accessionPrefix.trim() || "LIB",
    quantity: Number(quantity),
    unitCostMinor: unitCostMinor(cost, currency),
  };
}
export function holdExpired(row: LibraryHold, now = Date.now()) {
  return row.status === "READY" && !!row.readyUntil && Date.parse(row.readyUntil) <= now;
}
export const operationsHindi: Record<string, string> = {
  "New reservation": "नया आरक्षण",
  "Reserve book": "पुस्तक आरक्षित करें",
  "Reservation saved": "आरक्षण सहेजा गया",
  "Cancel reservation": "आरक्षण रद्द करें",
  "Release hold": "आरक्षण हटाएँ",
  "Reservation closed": "आरक्षण बंद हुआ",
  "Collection deadline": "लेने की अंतिम समय सीमा",
  "Choose an edition": "संस्करण चुनें",
  "Search books": "पुस्तक खोजें",
  "Search members": "सदस्य खोजें",
  "Receive copies": "प्रतियाँ दर्ज करें",
  "Recent acquisitions": "हाल की प्राप्तियाँ",
  Acquisition: "पुस्तक प्राप्ति",
  "Receipt saved": "प्राप्ति सहेजी गई",
  "Unit cost": "एक प्रति की कीमत",
  "Check unit cost": "एक प्रति की कीमत जाँचें",
  "Reference number": "संदर्भ संख्या",
  "Received date": "प्राप्ति तिथि",
  "Supplier or donor": "आपूर्तिकर्ता या दाता",
  Quantity: "संख्या",
  Method: "तरीका",
  Purchase: "खरीद",
  Donation: "दान",
  Transfer: "स्थानांतरण",
  Replacement: "बदली",
  "Enter 1 to 100 copies": "1 से 100 प्रतियाँ दर्ज करें",
  "No records found": "कोई रिकॉर्ड नहीं मिला",
  Repair: "मरम्मत",
  "Restore copy": "प्रति वापस रखें",
  "Review scans": "स्कैन जाँचें",
  "Save verification": "सत्यापन सहेजें",
  "Already lost": "पहले से गुम",
  "Copy updated": "प्रति अपडेट हुई",
  "Mark lost": "गुम दर्ज करें",
  "Fines are estimates only. No payment is collected.":
    "जुर्माना केवल अनुमान है। कोई भुगतान नहीं लिया जाता।",
  "From date": "आरंभ तिथि",
  "To date": "अंतिम तिथि",
  "Daily circulation": "दैनिक लेनदेन",
  "Popular titles": "लोकप्रिय पुस्तकें",
  "Apply dates": "तिथियाँ लागू करें",
  "Start date must precede or equal the end date.": "आरंभ तिथि अंतिम तिथि के बाद नहीं हो सकती।",
  "Library notifications": "पुस्तकालय की सूचनाएँ",
  "All notifications": "सभी सूचनाएँ",
  "Mark as read": "पढ़ा हुआ चिह्नित करें",
  Unread: "अपठित",
  Open: "खोलें",
  Previous: "पिछला",
  Next: "अगला",
  "Session title": "सत्र का नाम",
  "Stock verification": "स्टॉक सत्यापन",
  "Recent sessions": "हाल के सत्र",
  "Verification saved": "सत्यापन सहेजा गया",
  "Wrong location": "गलत स्थान",
  "Accrued overdue": "बकाया अनुमान",
  "Returned quotes": "वापसी के समय का अनुमान",
  "Days overdue": "देरी के दिन",
  "1–7 days": "1–7 दिन",
  "8–30 days": "8–30 दिन",
  "31+ days": "31+ दिन",
  "Estimated fines": "अनुमानित जुर्माना",
  "Lost and damaged": "खोई और क्षतिग्रस्त प्रतियाँ",
  "Manage copies": "प्रतियाँ प्रबंधित करें",
  "Library reports": "पुस्तकालय रिपोर्ट",
  "Member type": "सदस्य का प्रकार",
  "Under repair": "मरम्मत में",
  "Accession prefix": "परिग्रहण उपसर्ग",
  "Select member": "सदस्य चुनें",
  "Title, author or ISBN": "शीर्षक, लेखक या ISBN",
  "Receipt already recorded. Check recent acquisitions.":
    "यह रसीद पहले से दर्ज है। हाल की प्राप्तियाँ देखें।",
  WAITING: "प्रतीक्षा में",
  READY: "तैयार",
  EXPIRED: "समय समाप्त",
  CANCELLED: "रद्द",
  FULFILLED: "पूरा हुआ",
  PURCHASE: "खरीद",
  DONATION: "दान",
  TRANSFER: "स्थानांतरण",
  REPLACEMENT: "बदली",
  OTHER: "अन्य",
  Withdraw: "हटाएँ",
  Duplicates: "दोहराए गए स्कैन",
  Summary: "सारांश",
  Inventory: "संग्रह",
  Expected: "अपेक्षित",
  Verified: "सत्यापित",
  Unknown: "अज्ञात",
  Pending: "लंबित",
  days: "दिन",
  Report: "रिपोर्ट",
  Download: "डाउनलोड",
};
