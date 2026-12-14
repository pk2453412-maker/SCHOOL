import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { LmsDigitalClassroomPage } from "@/features/marketing/products/lms/LmsDigitalClassroomPage";

export const metadata = buildProductPageMetadata(getProductEntry("lms"));

export default function LmsRoute() {
  return <LmsDigitalClassroomPage />;
}
