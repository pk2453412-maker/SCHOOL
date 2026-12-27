import { LoginHistory } from "@/features/platform/login-history";

export default async function CompanyLoginActivityPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  return <LoginHistory searchParams={searchParams} />;
}
