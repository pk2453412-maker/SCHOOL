"use client";

import {parentHindi} from "@arclivo/portal-core";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

export type PortalLanguage = "en" | "hi";
const hindi: Record<string, string> = {
  "Home": "होम", "My learning": "मेरी पढ़ाई", "Homework": "गृहकार्य", "Attendance": "उपस्थिति", "Academics": "शिक्षा", "Fees": "शुल्क", "Leave": "अवकाश", "Meetings": "बैठकें", "Payments": "भुगतान", "Documents": "दस्तावेज़", "Classes": "कक्षाएँ", "Lesson plans": "पाठ योजनाएँ", "Marks": "अंक", "Meeting inbox": "बैठक इनबॉक्स", "Support requests": "सहायता अनुरोध", "Timetable": "समय-सारणी", "Results": "परिणाम", "My documents": "मेरे दस्तावेज़", "My profile": "मेरी प्रोफ़ाइल", "My tasks": "मेरे कार्य", "My assets": "मेरी संपत्तियाँ", "Payslips": "वेतन पर्चियाँ", "Student": "विद्यार्थी", "Parent": "अभिभावक", "Teacher": "शिक्षक", "Employee": "कर्मचारी", "workspace": "पोर्टल", "Switch school workspace": "विद्यालय बदलें", "School": "विद्यालय", "English": "अंग्रेज़ी", "Hindi": "हिंदी", "Language": "भाषा",
  "Parent–teacher meetings": "अभिभावक–शिक्षक बैठकें", "Parent-teacher meetings": "अभिभावक–शिक्षक बैठकें", "Parent meeting inbox": "अभिभावक बैठक इनबॉक्स", "Confirm upcoming bookings and record meeting outcomes.": "आगामी बैठकों की पुष्टि करें और बैठक का परिणाम दर्ज करें।", "Meeting request updated.": "बैठक अनुरोध अपडेट किया गया।", "No parent meeting requests are assigned to your profile.": "आपकी प्रोफ़ाइल पर कोई अभिभावक बैठक अनुरोध नहीं है।", "Loading meeting inbox…": "बैठक इनबॉक्स लोड हो रहा है…", "Confirm": "पुष्टि करें", "Decline": "अस्वीकार करें", "Mark completed": "पूर्ण चिह्नित करें", "Mark no-show": "अनुपस्थित चिह्नित करें", "Teacher notes": "शिक्षक के नोट्स", "Parent note:": "अभिभावक का नोट:", "Meeting request could not be updated.": "बैठक अनुरोध अपडेट नहीं हो सका।", "Meeting inbox could not be loaded.": "बैठक इनबॉक्स लोड नहीं हो सका।",
  "Support request inbox": "सहायता अनुरोध इनबॉक्स", "Review, assign and resolve requests for this school.": "इस विद्यालय के अनुरोधों की समीक्षा करें, सौंपें और हल करें।", "No support requests are waiting for review.": "समीक्षा के लिए कोई सहायता अनुरोध लंबित नहीं है।", "Assigned reviewer": "समीक्षा अधिकारी", "Unassigned": "असाइन नहीं", "Route to department": "विभाग को भेजें", "Route": "भेजें", "Staff notes": "कर्मचारी नोट्स", "Start review": "समीक्षा शुरू करें", "Request information": "अधिक जानकारी माँगें", "Resolve": "हल करें", "Reject": "अस्वीकार करें", "Request updated and an in-app notification was sent.": "अनुरोध अपडेट हुआ और ऐप में सूचना भेजी गई।", "Requests could not be loaded.": "अनुरोध लोड नहीं हो सके।", "Request could not be updated.": "अनुरोध अपडेट नहीं हो सका।", "Loading support requests…": "सहायता अनुरोध लोड हो रहे हैं…", "Current:": "वर्तमान:",
  "Fee history and receipts": "शुल्क इतिहास और रसीदें", "Verified payments and invoices for children whose active guardian relationship grants fee access.": "उन बच्चों के सत्यापित भुगतान और बिल जिनके अभिभावक संबंध से शुल्क देखने की अनुमति है।", "Fees and receipts": "शुल्क और रसीदें", "Loading authorized fee ledger…": "अनुमत शुल्क विवरण लोड हो रहा है…", "Outstanding": "बकाया", "Overdue": "देय तिथि पार", "Invoices": "बिल", "No issued invoices are available.": "कोई जारी बिल उपलब्ध नहीं है।", "Verified payments and receipts": "सत्यापित भुगतान और रसीदें", "No verified payments are recorded for this child.": "इस विद्यार्थी के लिए सत्यापित भुगतान दर्ज नहीं हैं।", "Online transaction history": "ऑनलाइन लेन-देन इतिहास", "No online checkout attempts have been recorded.": "कोई ऑनलाइन भुगतान प्रयास दर्ज नहीं है।", "Payment provider": "भुगतान सेवा", "Pay online": "ऑनलाइन भुगतान", "Opening…": "खुल रहा है…", "Online checkout is not enabled by the school yet.": "विद्यालय ने अभी ऑनलाइन भुगतान चालू नहीं किया है।", "Checking payment status with Cashfree…": "Cashfree पर भुगतान स्थिति जाँची जा रही है…", "Payment verified and recorded.": "भुगतान सत्यापित और दर्ज हो गया।", "Payment submitted; confirmation is pending from the payment provider.": "भुगतान भेज दिया गया है; सेवा प्रदाता की पुष्टि लंबित है।", "Cashfree has not confirmed this payment yet. Transaction history will update after confirmation.": "Cashfree ने अभी भुगतान की पुष्टि नहीं की है। पुष्टि के बाद लेन-देन इतिहास अपडेट होगा।", "Checkout closed. Any completed payment will appear after provider verification.": "भुगतान विंडो बंद हुई। पूरा हुआ भुगतान प्रदाता की पुष्टि के बाद दिखेगा।", "Payment checkout could not be loaded. Check your connection and retry.": "भुगतान विंडो लोड नहीं हुई। इंटरनेट जाँचकर फिर प्रयास करें।", "Online payment status could not be checked.": "ऑनलाइन भुगतान स्थिति नहीं जाँची जा सकी।", "Checkout could not be started.": "भुगतान शुरू नहीं हो सका।", "Razorpay checkout is unavailable.": "Razorpay भुगतान उपलब्ध नहीं है।", "Cashfree checkout session is unavailable.": "Cashfree भुगतान सत्र उपलब्ध नहीं है।",
  "Service requests": "सेवा अनुरोध", "View and submit support requests": "सहायता अनुरोध देखें और भेजें", "New request": "नया अनुरोध", "Cancel": "रद्द करें", "Submit a request": "अनुरोध भेजें", "Category": "श्रेणी", "Subject": "विषय", "Description": "विवरण", "Priority": "प्राथमिकता", "Submit request": "अनुरोध जमा करें", "Submitting…": "जमा हो रहा है…", "Your request was submitted.": "आपका अनुरोध भेज दिया गया।", "No requests found. Select “New request” to contact the school.": "कोई अनुरोध नहीं मिला। विद्यालय से संपर्क करने के लिए ‘नया अनुरोध’ चुनें।", "Request status": "अनुरोध स्थिति", "Profile correction": "प्रोफ़ाइल सुधार", "Attendance correction": "उपस्थिति सुधार", "Document request": "दस्तावेज़ अनुरोध", "Fee enquiry": "शुल्क पूछताछ", "Academic enquiry": "शैक्षणिक पूछताछ", "Technical issue": "तकनीकी समस्या", "General support": "सामान्य सहायता", "Other": "अन्य", "Submitted": "जमा", "Under review": "समीक्षाधीन", "More information required": "अधिक जानकारी आवश्यक", "Approved": "स्वीकृत", "Rejected": "अस्वीकृत", "Completed": "पूर्ण", "Cancelled": "रद्द", "Draft": "ड्राफ्ट",
  "Account security": "खाता सुरक्षा", "Two-factor authentication": "दो-चरण प्रमाणीकरण", "Set up authenticator": "ऑथेंटिकेटर सेट करें", "Verify and enable": "सत्यापित कर चालू करें", "Recovery codes": "रिकवरी कोड", "Disable two-factor authentication": "दो-चरण प्रमाणीकरण बंद करें", "Current password": "वर्तमान पासवर्ड", "Verification code": "सत्यापन कोड", "Save": "सहेजें", "Disable": "बंद करें", "Enabled": "चालू", "Not enabled": "चालू नहीं", "Security settings updated.": "सुरक्षा सेटिंग अपडेट हुई।", "Your two-factor setup was confirmed.": "दो-चरण सेटअप की पुष्टि हुई।", "Use an authenticator app to scan this QR code.": "इस QR कोड को ऑथेंटिकेटर ऐप से स्कैन करें।", "Recovery codes are shown once. Store them securely.": "रिकवरी कोड केवल एक बार दिखेंगे। इन्हें सुरक्षित रखें।",
};

const shellHindi: Record<string, string> = {
  "More": "और", "Switch role": "भूमिका बदलें", "Personal workspace": "व्यक्तिगत पोर्टल", "Academic session": "शैक्षणिक सत्र", "Branch": "शाखा", "All authorized branches": "सभी अनुमत शाखाएँ", "Current": "वर्तमान", "Switch school": "विद्यालय बदलें", "Self service": "स्वयं सेवा",
  "Switch language to Hindi": "भाषा हिंदी में बदलें", "Switch language to English": "भाषा अंग्रेज़ी में बदलें",
};
const workflowHindi: Record<string, string> = {
  "Child": "बच्चा", "due": "देय", "Paid": "जमा", "Verified": "सत्यापित", "Receipt": "रसीद", "Fees and receipts": "शुल्क और रसीदें", "Loading authorized fee ledger…": "अनुमत शुल्क विवरण लोड हो रहा है…", "Outstanding": "बकाया", "Overdue": "देय तिथि पार", "Invoices": "बिल", "No issued invoices are available.": "कोई जारी बिल उपलब्ध नहीं है।", "Verified payments and receipts": "सत्यापित भुगतान और रसीदें", "No verified payments are recorded for this child.": "इस बच्चे के लिए सत्यापित भुगतान दर्ज नहीं हैं।", "Online transaction history": "ऑनलाइन लेन-देन इतिहास", "No online checkout attempts have been recorded.": "कोई ऑनलाइन भुगतान प्रयास दर्ज नहीं है।", "Online checkout is not enabled by the school yet.": "विद्यालय ने अभी ऑनलाइन भुगतान चालू नहीं किया है।", "Payment provider": "भुगतान सेवा", "Pay online": "ऑनलाइन भुगतान", "Opening…": "खुल रहा है…", "Loading available meetings…": "उपलब्ध बैठकें लोड हो रही हैं…", "Meeting requests could not be loaded.": "बैठक अनुरोध लोड नहीं हो सके।", "No verified child relationship currently allows academic access.": "सत्यापित अभिभावक संबंध से अभी शैक्षणिक पहुँच उपलब्ध नहीं है।", "There are no available meeting slots open for booking.": "बुकिंग के लिए कोई बैठक समय उपलब्ध नहीं है।", "Request this time": "यह समय माँगें", "Booking…": "बुक हो रहा है…", "Your meeting requests": "आपके बैठक अनुरोध", "No meeting requests from this account.": "इस खाते से कोई बैठक अनुरोध नहीं है।", "Cancel booking": "बुकिंग रद्द करें", "Cancelling…": "रद्द हो रहा है…", "Parent:": "अभिभावक:", "Loading meeting inbox…": "बैठक इनबॉक्स लोड हो रहा है…", "Parent meeting inbox": "अभिभावक बैठक इनबॉक्स", "Confirm upcoming bookings and record meeting outcomes.": "आगामी बैठकों की पुष्टि करें और परिणाम दर्ज करें।", "No parent meeting requests are assigned to your profile.": "आपकी प्रोफ़ाइल पर कोई अभिभावक बैठक अनुरोध नहीं है।", "Meeting request updated.": "बैठक अनुरोध अपडेट हुआ।", "Meeting request could not be updated.": "बैठक अनुरोध अपडेट नहीं हो सका।", "Meeting inbox could not be loaded.": "बैठक इनबॉक्स लोड नहीं हो सका।", "Confirm": "पुष्टि करें", "Decline": "अस्वीकार करें", "Mark completed": "पूर्ण चिह्नित करें", "Mark no-show": "अनुपस्थित चिह्नित करें", "Teacher notes": "शिक्षक नोट्स", "Parent note:": "अभिभावक नोट:", "Parent-teacher meetings": "अभिभावक–शिक्षक बैठकें", "Support request inbox": "सहायता अनुरोध इनबॉक्स", "Review, assign and resolve requests for this school.": "विद्यालय के अनुरोधों की समीक्षा करें, सौंपें और हल करें।", "No support requests are waiting for review.": "समीक्षा के लिए कोई सहायता अनुरोध लंबित नहीं है।", "Assigned reviewer": "समीक्षा अधिकारी", "Unassigned": "असाइन नहीं", "Route to department": "विभाग को भेजें", "Route": "भेजें", "Staff notes": "कर्मचारी नोट्स", "Start review": "समीक्षा शुरू करें", "Request information": "अधिक जानकारी माँगें", "Resolve": "हल करें", "Reject": "अस्वीकार करें", "Request updated and an in-app notification was sent.": "अनुरोध अपडेट हुआ और ऐप में सूचना भेजी गई।", "Requests could not be loaded.": "अनुरोध लोड नहीं हो सके।", "Request could not be updated.": "अनुरोध अपडेट नहीं हो सका।", "Loading support requests…": "सहायता अनुरोध लोड हो रहे हैं…", "Current:": "वर्तमान:", "PENDING": "लंबित", "CONFIRMED": "पुष्ट", "COMPLETED": "पूर्ण", "NO SHOW": "अनुपस्थित", "CANCELLED BY TEACHER": "शिक्षक द्वारा रद्द", "SUBMITTED": "जमा", "UNDER REVIEW": "समीक्षाधीन", "ADDITIONAL INFORMATION REQUIRED": "अधिक जानकारी आवश्यक", "APPROVED": "स्वीकृत", "REJECTED": "अस्वीकृत", "CANCELLED": "रद्द", "CREATED": "बनाया गया", "CAPTURED": "सफल", "FAILED": "असफल", "MISMATCH": "मेल नहीं खाता", "EXPIRED": "समाप्त",
  "Checking payment status with Cashfree…": "Cashfree पर भुगतान स्थिति जाँची जा रही है…", "Payment verified and recorded.": "भुगतान सत्यापित और दर्ज हुआ।", "Payment submitted; confirmation is pending from the payment provider.": "भुगतान भेजा गया; सेवा प्रदाता की पुष्टि लंबित है।", "Cashfree has not confirmed this payment yet. Transaction history will update after confirmation.": "Cashfree ने अभी भुगतान की पुष्टि नहीं की है। पुष्टि के बाद लेन-देन इतिहास अपडेट होगा।", "Checkout closed. Any completed payment will appear after provider verification.": "भुगतान विंडो बंद हुई। पूरा हुआ भुगतान प्रदाता की पुष्टि के बाद दिखेगा।", "Payment checkout could not be loaded. Check your connection and retry.": "भुगतान विंडो लोड नहीं हुई। इंटरनेट जाँचकर फिर प्रयास करें।", "Payment status could not be checked.": "भुगतान स्थिति नहीं जाँची जा सकी।", "Checkout could not be started.": "भुगतान शुरू नहीं हो सका।", "Razorpay checkout is unavailable.": "Razorpay भुगतान उपलब्ध नहीं है।", "Cashfree checkout session is unavailable.": "Cashfree भुगतान सत्र उपलब्ध नहीं है।",
};
const securityHindi: Record<string, string> = {
  "Authenticator app and recovery codes": "ऑथेंटिकेटर ऐप और रिकवरी कोड", "Two-factor authentication is": "दो-चरण प्रमाणीकरण", "enabled": "चालू है", "not enabled": "चालू नहीं है", "for this account.": "इस खाते के लिए।", "Current password": "वर्तमान पासवर्ड", "Starting setup…": "सेटअप शुरू हो रहा है…", "Set up authenticator": "ऑथेंटिकेटर सेट करें", "Add this account to your authenticator app": "इस खाते को अपने ऑथेंटिकेटर ऐप में जोड़ें", "Scan the URI with your authenticator or enter the secret shown in the URI manually. The secret is shown only during setup.": "URI को ऑथेंटिकेटर से स्कैन करें या उसमें दिया सीक्रेट हाथ से दर्ज करें। सीक्रेट केवल सेटअप के समय दिखता है।", "Six-digit authenticator code": "छह अंकों का ऑथेंटिकेटर कोड", "Verifying…": "सत्यापन हो रहा है…", "Verify and enable": "सत्यापित कर चालू करें", "Authenticator enabled. Save your recovery codes in a secure place.": "ऑथेंटिकेटर चालू है। रिकवरी कोड सुरक्षित रखें।", "Save these one-time recovery codes": "ये एक बार उपयोग होने वाले रिकवरी कोड सहेजें", "Each code works once. They cannot be viewed again after you leave this page.": "हर कोड एक बार काम करता है। पेज छोड़ने के बाद इन्हें दोबारा नहीं देखा जा सकेगा।", "Replace recovery codes": "रिकवरी कोड बदलें", "Recovery codes replaced. Save the new codes now; the previous codes no longer work.": "रिकवरी कोड बदल दिए गए। नए कोड अभी सहेजें; पुराने कोड काम नहीं करेंगे।", "Authenticator code": "ऑथेंटिकेटर कोड", "Replacing…": "बदला जा रहा है…", "Turn off two-factor authentication": "दो-चरण प्रमाणीकरण बंद करें", "Updating…": "अपडेट हो रहा है…", "Two-factor authentication was disabled.": "दो-चरण प्रमाणीकरण बंद कर दिया गया।", "The security request failed.": "सुरक्षा अनुरोध विफल हुआ।", "Switch language to Hindi": "भाषा हिंदी में बदलें", "Switch language to English": "भाषा अंग्रेज़ी में बदलें", "Security": "सुरक्षा", "Security settings": "सुरक्षा सेटिंग", "Account security": "खाता सुरक्षा",
};
const portalHindi: Record<string, string> = {
  "Due": "देय", "Paid": "जमा", "From": "से", "Assign": "सौंपें", "e.g. Accounts": "जैसे, लेखा विभाग", "You do not have access to the request inbox.": "आपको अनुरोध इनबॉक्स देखने की अनुमति नहीं है।", "Fee history and receipts": "शुल्क इतिहास और रसीदें", "Verified payments and invoices for children whose active guardian relationship grants fee access.": "उन बच्चों के सत्यापित भुगतान और बिल जिनके सक्रिय अभिभावक संबंध से शुल्क देखने की अनुमति है।", "Account security & active sessions": "खाता सुरक्षा और सक्रिय सत्र", "Review two-factor status and revoke signed-in sessions on other devices.": "दो-चरण स्थिति देखें और अन्य उपकरणों के सत्र बंद करें।", "Inspect two-factor verification posture and revoke active sessions across devices.": "दो-चरण सत्यापन स्थिति देखें और उपकरणों के सक्रिय सत्र बंद करें।", "Meeting request sent. The school will confirm the booking.": "बैठक अनुरोध भेजा गया। विद्यालय बुकिंग की पुष्टि करेगा।", "Meetings could not be loaded.": "बैठकें लोड नहीं हो सकीं।", "The meeting could not be booked.": "बैठक बुक नहीं हो सकी।", "Meeting booking cancelled.": "बैठक बुकिंग रद्द हुई।", "The booking could not be cancelled.": "बुकिंग रद्द नहीं हो सकी।", "No verified child relationship currently grants fee access.": "सत्यापित अभिभावक संबंध से अभी शुल्क देखने की अनुमति नहीं है।", "No verified payments are recorded for this child.": "इस बच्चे के लिए सत्यापित भुगतान दर्ज नहीं हैं।", "Fee information could not be loaded.": "शुल्क जानकारी लोड नहीं हो सकी।", "The security request failed.": "सुरक्षा अनुरोध विफल हुआ।", "Profile correction": "प्रोफ़ाइल सुधार", "Attendance correction": "उपस्थिति सुधार", "Document request": "दस्तावेज़ अनुरोध", "Fee enquiry": "शुल्क पूछताछ", "Academic enquiry": "शैक्षणिक पूछताछ", "Technical issue": "तकनीकी समस्या", "General support": "सामान्य सहायता", "NORMAL": "सामान्य", "LOW": "कम", "HIGH": "उच्च", "URGENT": "अति आवश्यक", "CARD": "कार्ड", "BANK TRANSFER": "बैंक ट्रांसफर", "UPI": "यूपीआई", "CHEQUE": "चेक", "CASH": "नकद", "OTHER": "अन्य", "VERIFIED": "सत्यापित", "REQUESTED": "अनुरोधित", "PENDING VERIFICATION": "सत्यापन लंबित", "ADDITIONAL INFORMATION REQUIRED": "अधिक जानकारी आवश्यक", "CANCELLED BY PARENT": "अभिभावक द्वारा रद्द", "CANCELLED BY TEACHER": "शिक्षक द्वारा रद्द", "TWO FACTOR AUTHENTICATION": "दो-चरण प्रमाणीकरण", "Online payment status could not be checked.": "ऑनलाइन भुगतान स्थिति नहीं जाँची जा सकी.", "Payment status: ": "भुगतान स्थिति: ",
};
const phase28Hindi: Record<string, string> = {
  "Routed to department": "विभाग को भेजा गया",
  "Staff response": "कर्मचारी का उत्तर",
  "Assigned reviewer": "समीक्षक",
  "Request updated and an in-app notification was sent.": "अनुरोध अपडेट हुआ और ऐप में सूचना भेजी गई।",
  "Mark completed": "पूरा चिह्नित करें",
  "Start review": "समीक्षा शुरू करें",
  "Request information": "अधिक जानकारी माँगें",
  "Resolve": "समाधान करें",
  "Reject": "अस्वीकार करें",
  "No support requests are waiting for review.": "समीक्षा के लिए कोई सहायता अनुरोध लंबित नहीं है।",
  "Fee and payment history": "शुल्क और भुगतान इतिहास",
  "Online payment status could not be checked.": "ऑनलाइन भुगतान की स्थिति जाँची नहीं जा सकी।",
  "Payment status: ": "भुगतान की स्थिति: ",
  "PENDING": "लंबित",
  "CREATED": "बनाया गया",
  "CAPTURED": "प्राप्त",
  "FAILED": "विफल",
  "MISMATCH": "मेल नहीं खाता",
  "SUBMITTED": "जमा किया गया",
  "UNDER REVIEW": "समीक्षा में",
  "APPROVED": "स्वीकृत",
  "REJECTED": "अस्वीकृत",
  "COMPLETED": "पूरा",
  "CANCELLED": "रद्द",
  "DRAFT": "मसौदा",
  "LOW": "कम",
  "NORMAL": "सामान्य",
  "HIGH": "उच्च",
  "URGENT": "अति आवश्यक",
  "Online transaction history": "ऑनलाइन लेन-देन इतिहास",
  "Verified payments and receipts": "सत्यापित भुगतान और रसीदें",
  "Payment provider": "भुगतान प्रदाता",
  "Pay online": "ऑनलाइन भुगतान करें",
  "The security request failed.": "सुरक्षा अनुरोध विफल हुआ।",
  "The request changed in another session. Reload and retry.": "अनुरोध दूसरे सत्र में बदल गया। पृष्ठ फिर से लोड करके प्रयास करें।",
};

type PortalLocaleValue = { language: PortalLanguage; locale: string; setLanguage: (language: PortalLanguage) => void; t: (english: string) => string };
const PortalLocaleContext = createContext<PortalLocaleValue | null>(null);

export function PortalLocaleProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<PortalLanguage>("en");
  useEffect(() => {
    let saved:string|null;try{saved=window.localStorage.getItem("arclivo.portal.language");}catch{return;}
    if (saved === "en" || saved === "hi") {
      void Promise.resolve().then(() => setLanguageState(saved));
    }
  }, []);
  useEffect(()=>{const root=document.documentElement;const previous=root.lang;root.lang=language;return ()=>{root.lang=previous}},[language]);
  const setLanguage = useCallback((next: PortalLanguage) => {
    setLanguageState(next);
    try {
      window.localStorage.setItem("arclivo.portal.language", next);
    } catch {
      // ignore storage errors
    }
  }, []);
  const value = useMemo<PortalLocaleValue>(() => ({
    language,
    locale: language === "hi" ? "hi-IN" : "en-IN",
    setLanguage,
    t: (english) => language === "hi" ? (hindi[english] ?? shellHindi[english] ?? workflowHindi[english] ?? securityHindi[english] ?? portalHindi[english] ?? phase28Hindi[english] ?? parentHindi[english] ?? english) : english,
  }), [language, setLanguage]);
  return <PortalLocaleContext.Provider value={value}>{children}</PortalLocaleContext.Provider>;
}

export function usePortalLocale() {
  const value = useContext(PortalLocaleContext);
  if (!value) throw new Error("Portal locale context is missing.");
  return value;
}

export function PortalLocalizedHeader({ title, description }: { title: string; description?: string }) {
  const { t } = usePortalLocale();
  return <header className="space-y-1"><h1 className="text-2xl font-semibold tracking-tight">{t(title)}</h1>{description ? <p className="text-muted-foreground text-sm">{t(description)}</p> : null}</header>;
}
