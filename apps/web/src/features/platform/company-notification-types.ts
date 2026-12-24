export const notificationCategories = {
  announcements: "Announcements",
  schools: "Schools",
  subscriptions: "Subscriptions",
  payments: "Payments",
  invoices: "Invoices",
  refunds: "Refunds",
  support: "Support",
  websites: "Websites",
  applications: "School applications",
  incidents: "Incidents",
  automation: "Automation",
} as const;

export type CompanyNotice = {
  id: string;
  category: keyof typeof notificationCategories;
  priority: "urgent" | "high" | "normal";
  title: string;
  subject: string;
  occurredAt: string;
  href: string;
  read: boolean;
};

export type CompanyNoticeFeed = { items: CompanyNotice[]; unread: number; total: number; page: number; pageSize: number };
