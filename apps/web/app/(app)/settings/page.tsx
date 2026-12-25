import { Settings } from "@/components/settings";
import { requireAccount } from "@/lib/account";

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { email } = await requireAccount();
  const { show } = await searchParams;
  return <Settings show={show} email={email} />;
}
