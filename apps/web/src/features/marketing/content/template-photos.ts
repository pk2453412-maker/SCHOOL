import type { EditorialPhoto } from "../shared/EditorialImage";
import { editorialPhotos } from "./editorial-photos";

export const templatePhotos: Readonly<Partial<Record<string, EditorialPhoto>>> = {
  "modern-premium": editorialPhotos["template-modern-academy"],
  "heritage-school": editorialPhotos["template-heritage-school"],
  "creative-kindergarten": editorialPhotos["template-primary-school"],
  "modern-global-academy": editorialPhotos["template-international-school"],
};
