export interface DriverStrings {
  tabs: {
    home: string;
    route: string;
    trip: string;
    students: string;
    more: string;
  };
  common: {
    offline: string;
    gpsLive: string;
    gpsOffline: string;
    gpsPaused: string;
    safelyParked: string;
    drivingLocked: string;
    confirmParkedPrompt: string;
    submit: string;
    cancel: string;
    save: string;
    refresh: string;
    call: string;
    noAssignedTrips: string;
    loading: string;
    english: string;
    hindi: string;
  };
  home: {
    title: string;
    todaysDuty: string;
    primaryTrip: string;
    startTrip: string;
    openTrip: string;
    openNavigation: string;
    overview: string;
    quickActions: string;
    alerts: string;
    noAlerts: string;
    vehicle: string;
    conductor: string;
    directionPickup: string;
    directionDrop: string;
    scheduledStart: string;
    studentsStops: string;
    scheduledTrips: string;
    completedTrips: string;
    pendingTrips: string;
    boarded: string;
    dropped: string;
    absent: string;
    handoverPending: string;
    onboard: string;
    pendingAttendance: string;
    stopsDone: string;
    stopsRemaining: string;
    todaysSchedule: string;
    fatigueWarning: string;
    routeDeviation: string;
    geofenceNearby: string;
  };
  quickActions: {
    attendance: string;
    checklist: string;
    startTrip: string;
    navigation: string;
    route: string;
    students: string;
    callManager: string;
    reportDelay: string;
    reportIssue: string;
    fuelEntry: string;
    emergencySos: string;
  };
  trip: {
    preTripChecklist: string;
    startTrip: string;
    endTrip: string;
    arrivedAtStop: string;
    completeStop: string;
    arrivedAtSchool: string;
    reconciliation: string;
    reportDelay: string;
    delayPresets: string;
    finalCheck: string;
    emptyVehicleAck: string;
    unresolvedBlock: string;
    shiftCompleted: string;
  };
  students: {
    title: string;
    searchPlaceholder: string;
    all: string;
    pending: string;
    boarded: string;
    absent: string;
    onboard: string;
    handover: string;
    scanQr: string;
    markBoarded: string;
    markAbsent: string;
    earlyDepartureBadge: string;
    verifyHandover: string;
    confirmHandover: string;
    guardianHold: string;
    noGuardianBypass: string;
    schoolReceived: string;
    campusBoarded: string;
    campusAbsent: string;
  };
  more: {
    title: string;
    attendance: string;
    myVehicle: string;
    duties: string;
    fuelOdometer: string;
    expenses: string;
    incidents: string;
    emergencySos: string;
    communication: string;
    documents: string;
    history: string;
    notifications: string;
    myWorkspace: string;
    lostFound: string;
    logLostFoundItem: string;
    safetyTraining: string;
    offlineQueue: string;
    helpSupport: string;
    settings: string;
    logout: string;
    logoutActiveTripBlocked: string;
  };
}

export const DRIVER_STRINGS: Record<"en" | "hi", DriverStrings> = {
  en: {
    tabs: {
      home: "Home",
      route: "Route",
      trip: "Trip",
      students: "Students",
      more: "More",
    },
    common: {
      offline: "Offline Queue Active",
      gpsLive: "GPS Sharing Active",
      gpsOffline: "GPS Offline",
      gpsPaused: "GPS Stopped",
      safelyParked: "Vehicle Parked Safely",
      drivingLocked: "Driving Safety Lock Active",
      confirmParkedPrompt: "Tap when vehicle is safely stopped to unlock attendance & handover entry",
      submit: "Submit",
      cancel: "Cancel",
      save: "Save",
      refresh: "Refresh",
      call: "Call",
      noAssignedTrips: "No trips assigned for today.",
      loading: "Loading driver workspace...",
      english: "English",
      hindi: "हिंदी",
    },
    home: {
      title: "Driver Workspace",
      todaysDuty: "Today's Duty",
      primaryTrip: "Active / Next Trip",
      startTrip: "Start Trip",
      openTrip: "Open Active Trip",
      openNavigation: "Open Navigation",
      overview: "Today's Overview",
      quickActions: "Quick Actions",
      alerts: "Important Alerts",
      noAlerts: "No critical transport alerts right now.",
      vehicle: "Vehicle",
      conductor: "Conductor",
      directionPickup: "Morning Pickup",
      directionDrop: "Afternoon Drop",
      scheduledStart: "Scheduled Start",
      studentsStops: "Students / Stops",
      scheduledTrips: "Scheduled",
      completedTrips: "Completed",
      pendingTrips: "Pending",
      boarded: "Picked Up",
      dropped: "Dropped",
      absent: "Absent",
      handoverPending: "Handover Hold",
      onboard: "Onboard",
      pendingAttendance: "Pending",
      stopsDone: "Stops Done",
      stopsRemaining: "Stops Left",
      todaysSchedule: "Today's Scheduled Duties",
      fatigueWarning: "Long continuous driving duration — plan a safe rest break after current trip.",
      routeDeviation: "Vehicle GPS appears away from assigned route corridor.",
      geofenceNearby: "You are near an assigned stop. Confirm parked safely to update arrival.",
    },
    quickActions: {
      attendance: "My Attendance",
      checklist: "Vehicle Checklist",
      startTrip: "Start Trip",
      navigation: "Navigation",
      route: "My Route",
      students: "Students",
      callManager: "Contact Manager",
      reportDelay: "Report Delay",
      reportIssue: "Report Issue",
      fuelEntry: "Add Fuel",
      emergencySos: "Emergency SOS",
    },
    trip: {
      preTripChecklist: "Pre-Trip Safety Checklist",
      startTrip: "Confirm Start Trip",
      endTrip: "End Trip Safely",
      arrivedAtStop: "Arrived at Stop",
      completeStop: "Complete Stop",
      arrivedAtSchool: "Arrived at School",
      reconciliation: "Passenger Reconciliation",
      reportDelay: "Report Delay",
      delayPresets: "Quick Delay Presets",
      finalCheck: "Final Vehicle Inspection",
      emptyVehicleAck: "Confirmed bus is physically checked & empty",
      unresolvedBlock: "Resolve all pending students & stops before closing trip.",
      shiftCompleted: "Trip Completed",
    },
    students: {
      title: "Stop-Wise Students",
      searchPlaceholder: "Search student or admission no...",
      all: "All",
      pending: "Pending",
      boarded: "Boarded",
      absent: "Absent",
      onboard: "Onboard",
      handover: "Handover",
      scanQr: "Scan QR",
      markBoarded: "Mark Boarded",
      markAbsent: "Mark Absent",
      earlyDepartureBadge: "Early Departure Released",
      verifyHandover: "Awaiting Dispatch Verification",
      confirmHandover: "Confirm Handover",
      guardianHold: "Report Exception / Hold",
      noGuardianBypass: "Guardian verification is mandatory before handover.",
      schoolReceived: "Mark Received at School",
      campusBoarded: "Board at School",
      campusAbsent: "Absent at School",
    },
    more: {
      title: "Driver Tools & Workspace",
      attendance: "Driver Attendance",
      myVehicle: "My Assigned Vehicle",
      duties: "Duty & Shifts",
      fuelOdometer: "Fuel & Odometer",
      expenses: "Expenses",
      incidents: "Incidents & Issues",
      emergencySos: "Emergency SOS Center",
      communication: "Quick Messages",
      documents: "My Documents",
      history: "Trip History & Reports",
      notifications: "Notifications",
      myWorkspace: "Profile & Employee Desk",
      lostFound: "Lost & Found Register",
      logLostFoundItem: "Log Found Bus Item",
      safetyTraining: "Safety Guidelines & Training",
      offlineQueue: "Offline Sync Queue",
      helpSupport: "Help & Support",
      settings: "App Settings",
      logout: "Sign Out",
      logoutActiveTripBlocked: "Finish or pause your active trip reconciliation before signing out.",
    },
  },
  hi: {
    tabs: {
      home: "होम",
      route: "रूट",
      trip: "ट्रिप",
      students: "छात्र",
      more: "अधिक",
    },
    common: {
      offline: "ऑफ़लाइन कतार सक्रिय",
      gpsLive: "जीपीएस शेयरिंग चालू",
      gpsOffline: "जीपीएस ऑफ़लाइन",
      gpsPaused: "जीपीएस बंद",
      safelyParked: "वाहन सुरक्षित रूप से खड़ा है",
      drivingLocked: "ड्राइविंग सुरक्षा लॉक सक्रिय",
      confirmParkedPrompt: "उपस्थिति दर्ज करने के लिए सुरक्षित रूप से रुकने की पुष्टि करें",
      submit: "सबमिट करें",
      cancel: "रद्द करें",
      save: "सहेजें",
      refresh: "रीफ़्रेश",
      call: "कॉल करें",
      noAssignedTrips: "आज कोई ट्रिप आवंटित नहीं है।",
      loading: "ड्राइवर कार्यक्षेत्र लोड हो रहा है...",
      english: "English",
      hindi: "हिंदी",
    },
    home: {
      title: "ड्राइवर कार्यक्षेत्र",
      todaysDuty: "आज की ड्यूटी",
      primaryTrip: "सक्रिय / अगली ट्रिप",
      startTrip: "ट्रिप शुरू करें",
      openTrip: "सक्रिय ट्रिप खोलें",
      openNavigation: "नेविगेशन खोलें",
      overview: "आज का सारांश",
      quickActions: "त्वरित कार्य",
      alerts: "महत्वपूर्ण सूचनाएं",
      noAlerts: "अभी कोई गंभीर चेतावनी नहीं है।",
      vehicle: "वाहन",
      conductor: "कंडक्टर",
      directionPickup: "सुबह पिकअप",
      directionDrop: "दोपहर ड्रॉप",
      scheduledStart: "निर्धारित समय",
      studentsStops: "छात्र / स्टॉप",
      scheduledTrips: "निर्धारित",
      completedTrips: "पूर्ण",
      pendingTrips: "लंबित",
      boarded: "पिकअप हुए",
      dropped: "ड्रॉप हुए",
      absent: "अनुपस्थित",
      handoverPending: "हैंडओवर रोक",
      onboard: "बस में",
      pendingAttendance: "लंबित",
      stopsDone: "पूर्ण स्टॉप",
      stopsRemaining: "शेष स्टॉप",
      todaysSchedule: "आज के निर्धारित ट्रिप",
      fatigueWarning: "लंबे समय से लगातार ड्राइविंग — इस ट्रिप के बाद सुरक्षित विश्राम लें।",
      routeDeviation: "वाहन का स्थान निर्धारित रूट से बाहर प्रतीत होता है।",
      geofenceNearby: "आप आवंटित स्टॉप के पास हैं। सुरक्षित रूप से रुककर आगमन दर्ज करें।",
    },
    quickActions: {
      attendance: "मेरी उपस्थिति",
      checklist: "वाहन जांच सूची",
      startTrip: "ट्रिप शुरू करें",
      navigation: "नेविगेशन",
      route: "मेरा रूट",
      students: "छात्र सूची",
      callManager: "प्रबंधक से संपर्क",
      reportDelay: "देरी की सूचना",
      reportIssue: "समस्या दर्ज करें",
      fuelEntry: "ईंधन प्रविष्टि",
      emergencySos: "आपातकालीन एसओएस",
    },
    trip: {
      preTripChecklist: "ट्रिप से पूर्व सुरक्षा जांच",
      startTrip: "ट्रिप प्रारंभ की पुष्टि",
      endTrip: "ट्रिप समाप्त करें",
      arrivedAtStop: "स्टॉप पर पहुंचे",
      completeStop: "स्टॉप पूरा करें",
      arrivedAtSchool: "स्कूल पहुंचे",
      reconciliation: "यात्री मिलान",
      reportDelay: "देरी की सूचना दें",
      delayPresets: "त्वरित देरी विकल्प",
      finalCheck: "अंतिम वाहन जांच",
      emptyVehicleAck: "वाहन की शारीरिक जांच कर ली और खाली है",
      unresolvedBlock: "ट्रिप बंद करने से पहले सभी छात्र व स्टॉप पूरे करें।",
      shiftCompleted: "ट्रिप पूर्ण",
    },
    students: {
      title: "स्टॉप-वार छात्र",
      searchPlaceholder: "छात्र या प्रवेश संख्या खोजें...",
      all: "सभी",
      pending: "लंबित",
      boarded: "सवार",
      absent: "अनुपस्थित",
      onboard: "बस में",
      handover: "हैंडओवर",
      scanQr: "QR स्कैन",
      markBoarded: "बोर्डिंग दर्ज करें",
      markAbsent: "अनुपस्थित चिह्नित करें",
      earlyDepartureBadge: "जल्दी छुट्टी स्वीकृत",
      verifyHandover: "प्रबंधक सत्यापन प्रतीक्षित",
      confirmHandover: "हैंडओवर की पुष्टि करें",
      guardianHold: "समस्या / रोक दर्ज करें",
      noGuardianBypass: "हैंडओवर से पहले अभिभावक सत्यापन अनिवार्य है।",
      schoolReceived: "स्कूल आगमन दर्ज करें",
      campusBoarded: "स्कूल से सवार",
      campusAbsent: "स्कूल से अनुपस्थित",
    },
    more: {
      title: "ड्राइवर उपकरण व कार्यक्षेत्र",
      attendance: "ड्राइवर उपस्थिति",
      myVehicle: "मेरा आवंटित वाहन",
      duties: "ड्यूटी और शिफ्ट",
      fuelOdometer: "ईंधन व ओडोमीटर",
      expenses: "खर्च प्रविष्टि",
      incidents: "घटना व समस्या रिपोर्ट",
      emergencySos: "आपातकालीन एसओएस केंद्र",
      communication: "त्वरित संदेश",
      documents: "मेरे दस्तावेज़",
      history: "ट्रिप इतिहास व रिपोर्ट",
      notifications: "सूचनाएं",
      myWorkspace: "प्रोफ़ाइल व कर्मचारी डेस्क",
      lostFound: "खोया-पाया रजिस्टर",
      logLostFoundItem: "बस में मिली वस्तु दर्ज करें",
      safetyTraining: "सुरक्षा निर्देश व प्रशिक्षण",
      offlineQueue: "ऑफ़लाइन सिंक कतार",
      helpSupport: "सहायता व समर्थन",
      settings: "ऐप सेटिंग्स",
      logout: "साइन आउट",
      logoutActiveTripBlocked: "साइन आउट करने से पहले सक्रिय ट्रिप को पूरा करें।",
    },
  },
};

export function useDriverStrings(language: "en" | "hi" | string): DriverStrings {
  return language === "hi" ? DRIVER_STRINGS.hi : DRIVER_STRINGS.en;
}
