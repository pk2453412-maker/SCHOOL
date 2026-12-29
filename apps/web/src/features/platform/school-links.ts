const schoolLists = {
  "/admin/schools": "School directory",
  "/admin/schools/onboarding": "Onboarding",
  "/admin/schools/owners": "School owners",
  "/admin/schools/administrators": "School administrators",
  "/admin/branches": "Branches",
  "/admin/schools/overview": "School overview",
  "/admin": "Dashboard",
};

export function schoolReturn(value?: string | null) {
  const path = value?.split(/[?#]/, 1)[0];
  if (value && path && Object.hasOwn(schoolLists, path)) {
    return { href: value, label: schoolLists[path as keyof typeof schoolLists] };
  }
  return { href: "/admin/schools", label: "School directory" };
}

export function schoolLink(path: string, from?: string | null) {
  if (!from || from === "/admin/schools") return path;
  const query = new URLSearchParams({ returnTo: schoolReturn(from).href });
  return path + (path.includes("?") ? "&" : "?") + query;
}

export const schoolSections: [string, string, ...string[]][] = [
  ["", "Overview"], ["onboarding", "Onboarding"], ["profile", "Profile"],
  ["accounts", "Accounts", "platform.schools.owners.view"], ["branches", "Branches", "platform.branches.view"],
  ["custom-plan", "Custom plan", "platform.schools.features.manage"],
  ["subscription", "Subscription", "platform.subscriptions.view"], ["lifecycle", "Lifecycle"],
  ["settings", "School settings"], ["modules", "Module control"], ["usage", "Users & usage", "platform.analytics.view"],
  ["billing", "Billing & payments", "platform.billing.invoices.view", "platform.billing.payments.view"],
  ["website", "Website", "platform.websites.view"], ["applications", "School applications", "platform.mobile_apps.view"],
  ["domains", "Domains", "platform.domains.view"], ["support", "Support", "platform.support.view"],
  ["communications", "Communications", "platform.schools.communicate"], ["sales", "Sales Partner", "platform.sales.leads.assign"],
  ["documents", "Documents", "platform.schools.documents.manage"], ["activity", "Activity", "platform.activity.view"],
  ["imports", "Data imports", "platform.schools.onboarding.manage"],
];
