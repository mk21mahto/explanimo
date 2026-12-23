import { Settings } from "@/components/settings";

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { show } = await searchParams;
  return <Settings show={show} />;
}
