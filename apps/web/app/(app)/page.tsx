import { Dashboard } from "@/components/dashboard";
import { requireAccount } from "@/lib/account";

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  await requireAccount();
  const { show } = await searchParams;
  return <Dashboard key={String(show)} show={show} />;
}
