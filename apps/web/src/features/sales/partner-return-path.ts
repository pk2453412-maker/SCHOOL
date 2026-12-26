const route = /^\/partner\/(?:dashboard|pipeline|wallet|earnings|commissions(?:\/[0-9a-f-]{36})?|transactions|withdrawals(?:\/[0-9a-f-]{36})?|school-earnings|bonuses|payment-methods|renewals|statements|commission-calculator|disputes|toolkit|training|support|analytics|follow-ups|profile|referrals|notifications|targets|id-card|leads(?:\/new|\/[0-9a-f-]{36})?|demos(?:\/[0-9a-f-]{36})?|prospects(?:\/[0-9a-f-]{36})?|onboarding(?:\/[0-9a-f-]{36})?|schools(?:\/[0-9a-f-]{36})?)$/i;

export function partnerReturnPath(value: string | null | undefined) {
  return value && route.test(value) ? value : "/partner/dashboard";
}
