import { SchoolAccountDirectory } from "@/features/platform/school-account-directory";

export default function SchoolAdministratorsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  return <SchoolAccountDirectory administrators searchParams={searchParams} />;
}
