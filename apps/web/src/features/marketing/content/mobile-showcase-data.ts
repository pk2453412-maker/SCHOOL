export interface MobileSchoolBrandPreview {
  id: "sunrise" | "oxford" | "greenvalley";
  schoolName: string;
  shortName: string;
  cityLabel: string;
  androidPackageId: string;
  pwaOriginExample: string;
  accentHex: string;
  secondaryHex: string;
  tagline: string;
  studentGreeting: string;
  sampleScheduleItem: string;
  sampleNotice: string;
  statusLabel: string;
}

export const mobileShowcaseSchools: readonly MobileSchoolBrandPreview[] = [
  {
    id: "sunrise",
    schoolName: "Sunrise Public School",
    shortName: "Sunrise",
    cityLabel: "Fictional White-Label Example",
    androidPackageId: "com.arclivolabs.school.sunrise",
    pwaOriginExample: "https://sunrise.school-domain.example/app",
    accentHex: "#C81E1E",
    secondaryHex: "#FEF2F2",
    tagline: "Own Logo · Own Android APK · Own iPhone Safari Web App",
    studentGreeting: "Good morning · Grade 9-A",
    sampleScheduleItem: "09:15 AM · Chemistry Lab II",
    sampleNotice: "Term Fee Receipt & Progress Card available in Parent Workspace.",
    statusLabel: "Architecture Preview · Signed native APK builds require dedicated build host",
  },
  {
    id: "oxford",
    schoolName: "Oxford International Academy",
    shortName: "Oxford Intl",
    cityLabel: "Fictional White-Label Example",
    androidPackageId: "com.arclivolabs.school.oxford",
    pwaOriginExample: "https://oxford.school-domain.example/app",
    accentHex: "#3156D8",
    secondaryHex: "#EEF2FF",
    tagline: "Isolated School Membership · Zero Cross-School Access",
    studentGreeting: "Good morning · Senior Campus",
    sampleScheduleItem: "10:15 AM · World History Seminar",
    sampleNotice: "Unit assignment uploaded by Ms. Kapoor — due Thursday.",
    statusLabel: "Architecture Preview · Direct website distribution configured per school",
  },
  {
    id: "greenvalley",
    schoolName: "Green Valley School",
    shortName: "Green Valley",
    cityLabel: "Fictional White-Label Example",
    androidPackageId: "com.arclivolabs.school.greenvalley",
    pwaOriginExample: "https://greenvalley.school-domain.example/app",
    accentHex: "#15803D",
    secondaryHex: "#ECFDF5",
    tagline: "Branded App Icon · Local School Download Page & Poster QR",
    studentGreeting: "Good morning · Cedar Wing",
    sampleScheduleItem: "08:45 AM · Environmental Lab",
    sampleNotice: "Parent–Teacher Conference slot schedule published for Saturday.",
    statusLabel: "Architecture Preview · Same codebase, independent school branding",
  },
];
