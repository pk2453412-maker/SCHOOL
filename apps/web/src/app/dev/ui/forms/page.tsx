import { Badge, FormPageTemplate } from "@arclivo/ui";
import { FormPreview } from "./form-preview";

export default function FormShowcasePage() {
  return (
    <FormPageTemplate
      title="Form patterns"
      description="Accessible reusable fields, validation errors, local file previews, and responsive form sections."
      actions={<Badge variant="outline">Client-side demo only</Badge>}
    >
      <FormPreview />
    </FormPageTemplate>
  );
}
