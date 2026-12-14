export function buildNonSensitiveUpdateNotice(input: {
  applicationName: string;
  latestVersion: string;
  required: boolean;
}) {
  return {
    titleEn: input.required
      ? `Update required for ${input.applicationName}`
      : `New version (${input.latestVersion}) available for ${input.applicationName}`,
    titleHi: input.required
      ? `${input.applicationName} का नया अपडेट आवश्यक है`
      : `${input.applicationName} का नया संस्करण (${input.latestVersion}) उपलब्ध है`,
    bodyEn: "Open your school’s official download page to update safely. No personal marks, fees, or private student data are included in update notices.",
    bodyHi: "सुरक्षित अपडेट के लिए अपने स्कूल का आधिकारिक डाउनलोड पृष्ठ खोलें।",
  };
}
