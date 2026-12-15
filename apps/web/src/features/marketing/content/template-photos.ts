import type { EditorialPhoto } from "../shared/EditorialImage";
import { editorialPhotos } from "./editorial-photos";

export const templatePhotos: Readonly<Partial<Record<string, EditorialPhoto>>> = {
  "modern-premium": editorialPhotos["template-modern-academy"],
  "luxury-private": editorialPhotos["template-boarding-campus"],
  "modern-global-academy": editorialPhotos["template-international-school"],
  "premium-institution": editorialPhotos["campus-library-collaboration"],
  "cbse-academic": editorialPhotos["connected-school-campus"],
  "icse-academic": editorialPhotos["template-heritage-school"],
  "classic-academic": editorialPhotos["campus-network-traditional"],
  "heritage-school": editorialPhotos["template-heritage-school"],
  "modern-minimal": editorialPhotos["education-future-architecture"],
  "creative-kindergarten": editorialPhotos["template-primary-school"],
  "playful-preschool": editorialPhotos["primary-school-learning"],
  "little-learners": editorialPhotos["campus-network-primary"],
  "montessori-inspired": editorialPhotos["template-montessori-room"],
  "bold-contemporary": editorialPhotos["campus-network-modern"],
  "science-technology": editorialPhotos["template-stem-laboratory"],
  "future-learning": editorialPhotos["digital-learning-library"],
  "residential-boarding": editorialPhotos["template-boarding-campus"],
  "sports-academy": editorialPhotos["template-sports-campus"],
  "rural-community": editorialPhotos["template-community-school"],
  "multi-branch-group": editorialPhotos["connected-school-campus"],
};
