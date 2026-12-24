import { SchoolAccountDirectory } from "@/features/platform/school-account-directory";

export default function SchoolOwnersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  return <SchoolAccountDirectory searchParams={searchParams} />;
}
