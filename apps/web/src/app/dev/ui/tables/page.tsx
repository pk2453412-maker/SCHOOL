import { PageContainer, PageHeader } from "@arclivo/ui";
import { TablePreview } from "./table-preview";

export default function TableShowcasePage() {
  return (
    <PageContainer>
      <PageHeader
        title="Data tables and filters"
        description="Typed columns, sorting, debounced search, client pagination, visibility, row selection and explicit sample CSV export."
      />
      <TablePreview />
    </PageContainer>
  );
}
