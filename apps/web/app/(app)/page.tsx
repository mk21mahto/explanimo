import { Dashboard } from "@/components/dashboard";

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const { show } = await searchParams;
  return <Dashboard key={String(show)} show={show} />;
}
