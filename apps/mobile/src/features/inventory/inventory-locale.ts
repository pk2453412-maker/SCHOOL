import { useMemo } from "react";
import { useAppLocale } from "@/localization/i18n";
import { usePreferencesStore } from "@/stores/preferences.store";

export function useInventoryStrings() {
  const { language: ctxLanguage } = useAppLocale();
  const prefLanguage = usePreferencesStore((s) => s.language);
  const language = prefLanguage ?? ctxLanguage;
  const setLanguage = usePreferencesStore((s) => s.setLanguage);
  const isHi = language === "hi";
  const tr = (en: string, hi: string) => (isHi ? hi : en);

  return useMemo(
    () => ({
      language,
      setLanguage,
      isHi,
      tr,
      tabs: {
        home: tr("Home", "होम"),
        inventory: tr("Inventory", "भंडार"),
        scan: tr("Scan", "स्कैन"),
        requests: tr("Requests", "अनुरोध"),
        more: tr("More", "अधिक"),
      },
      header: {
        manager: tr("Inventory Manager", "भंडार प्रबंधक"),
        store: tr("Store", "भंडार कक्ष"),
        offline: tr(
          "Offline mode: stock count, maintenance & damage notes saved locally.",
          "ऑफलाइन मोड: भौतिक गणना, रखरखाव व क्षति टिप्पणियाँ स्थानीय रूप से सुरक्षित हैं।",
        ),
      },
      dashboard: {
        title: tr("Inventory Control Desk", "भंडार प्रबंधन कक्ष"),
        overview: tr("Inventory Overview", "भंडार सारांश"),
        today: tr("Today's Stock Activity", "आज की स्टॉक गतिविधि"),
        quickActions: tr("Quick Actions", "त्वरित कार्य"),
        alerts: tr("Important Alerts", "महत्वपूर्ण चेतावनियाँ"),
        noAlerts: tr("No low stock, expiry, or delivery alerts.", "कोई कम स्टॉक या समयसीमा चेतावनी नहीं।"),
      },
      actions: {
        items: tr("Item Directory", "सामान सूची"),
        categories: tr("Categories", "श्रेणियाँ"),
        stores: tr("Stores & Racks", "भंडार व रैक"),
        inward: tr("Stock Inward", "स्टॉक प्राप्ति"),
        outward: tr("Stock Outward", "स्टॉक निर्गमन"),
        returns: tr("Item Return", "सामान वापसी"),
        transfers: tr("Stock Transfers", "स्टॉक स्थानांतरण"),
        lowStock: tr("Low Stock & Reorder", "कम स्टॉक व पुनः आदेश"),
        expiry: tr("Batches & Expiry", "बैच व समाप्ति"),
        requests: tr("Department Requests", "विभाग अनुरोध"),
        requisitions: tr("Purchase Requests", "खरीद अनुरोध"),
        quotations: tr("Quotations", "कोटेशन तुलना"),
        purchaseOrders: tr("Purchase Orders", "खरीद आदेश"),
        goodsReceipts: tr("Goods Receipts (GRN)", "माल प्राप्ति (GRN)"),
        purchaseReturns: tr("Purchase Returns", "खरीद वापसी"),
        suppliers: tr("Suppliers", "आपूर्तिकर्ता"),
        assets: tr("Asset Register", "संपत्ति पंजी"),
        maintenance: tr("Asset Maintenance", "संपत्ति रखरखाव"),
        audit: tr("Stock Audit", "भौतिक सत्यापन"),
        damage: tr("Damaged & Lost", "क्षतिग्रस्त / गुम"),
        departments: tr("Dept & Uniforms/Hostel", "विभाग, वर्दी व छात्रावास"),
        labels: tr("Barcode & QR Labels", "बारकोड व QR लेबल"),
        valuation: tr("Valuation & Analytics", "मूल्यांकन व विश्लेषण"),
        imports: tr("Excel / CSV Import", "एक्सेल / CSV आयात"),
        reports: tr("Inventory Reports", "भंडार रिपोर्ट"),
        notifications: tr("Notifications", "सूचनाएँ"),
        workspace: tr("My Workspace", "मेरा कार्यस्थल"),
        settings: tr("Settings", "सेटिंग्स"),
      },
      unauthorized: tr(
        "Inventory permission is required to view this workspace.",
        "इस कार्यस्थल को देखने के लिए इन्वेंटरी अनुमति आवश्यक है।",
      ),
    }),
    [isHi, language, setLanguage],
  );
}
