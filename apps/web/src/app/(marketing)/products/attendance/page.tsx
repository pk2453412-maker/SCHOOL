import {
  buildProductPageMetadata,
  getProductEntry,
} from "@/features/marketing/product-content/product-registry";
import { AttendanceTimelinePage } from "@/features/marketing/products/attendance/AttendanceTimelinePage";

export const metadata = buildProductPageMetadata(getProductEntry("attendance"));

export default function AttendanceRoute() {
  return <AttendanceTimelinePage />;
}
