// Static artwork shared by the web desk and the native SvgXml renderer.
export const libraryDeskLogo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">
        <circle cx="20" cy="12" r="6.1" fill="#efb35b"/>
        <path d="M20 1v2M11.7 4.1l1.4 1.6M28.4 4.1l-1.5 1.6M8.3 11.8h2M29.7 11.8h2" fill="none" stroke="#efb35b" stroke-width="1.7" stroke-linecap="round"/>
        <path d="M19 35Q13 29 1 29V16Q12 16 19 23ZM21 35Q27 29 39 29V16Q28 16 21 23Z" fill="currentColor"/>
        <path d="M2 32.4Q11 32.6 17 36.5M38 32.4Q29 32.6 23 36.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/>
</svg>`;

export type LibraryOverview = {
  asOf: string;
  timezone: string;
  libraries: number;
  titles: number;
  copies: number;
  availableCopies: number;
  activeMembers: number;
  activeLoans: number;
  overdueLoans: number;
  issuedToday: number;
  returnedToday: number;
  dueToday: number;
  readyReservations: number;
  waitingReservations: number;
  lostOrDamagedCopies: number;
  recentLoans: {
    id: string;
    bookTitle: string;
    membershipNo: string;
    accessionNumber: string;
    issuedAt: string;
    returnedAt: string | null;
    status: string;
  }[];
};

export function libraryDeskDate(
  data: Pick<LibraryOverview, "asOf" | "timezone">,
  language: string,
) {
  const now = new Date(data.asOf);
  const timeZone = data.timezone;
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(now),
  );
  return {
    greeting: hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening",
    date: new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-GB", {
      timeZone,
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(now),
  };
}
