import { notFound } from "next/navigation";
import { DevEditorPlaygroundClient } from "@/components/website-builder/DevEditorPlaygroundClient";

export const dynamic = "force-dynamic";

export default function DevWebsiteBuilderEditorPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <DevEditorPlaygroundClient />;
}
