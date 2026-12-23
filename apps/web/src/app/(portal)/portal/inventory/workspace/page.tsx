import { InventoryManagerExtras } from "@/features/operations/InventoryManagerExtras";
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <InventoryManagerExtras />
    </div>
  );
}
