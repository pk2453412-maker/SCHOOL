import { ActivityHistory } from "@/features/platform/activity-history";

export default async function CompanyActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <ActivityHistory searchParams={searchParams} />;
}
