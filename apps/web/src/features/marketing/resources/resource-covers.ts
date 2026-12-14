import { editorialPhotos } from "../content/editorial-photos";
import type { EditorialPhoto } from "../shared/EditorialImage";

export const resourceCovers: Readonly<Partial<Record<string, EditorialPhoto>>> = {
  "practical-guide-to-digital-school-management": editorialPhotos["digital-school-management"],
  "how-to-evaluate-school-erp-software": editorialPhotos["school-erp-evaluation"],
  "building-a-professional-school-website": editorialPhotos["professional-school-website"],
  "android-apk-and-iphone-pwa-explained": editorialPhotos["school-mobile-installation"],
  "improving-student-attendance-administration": editorialPhotos["student-attendance-administration"],
  "managing-school-fee-records": editorialPhotos["school-fee-records"],
};
