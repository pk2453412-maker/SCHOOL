import { FinanceRegisterPage } from "@/features/platform/finance-register";
import type { FinanceParams } from "@/features/platform/finance-period";

export const dynamic = "force-dynamic";

export default function Page({ searchParams }: { searchParams: Promise<FinanceParams> }) {
  return <FinanceRegisterPage view="transactions" searchParams={searchParams} />;
}
