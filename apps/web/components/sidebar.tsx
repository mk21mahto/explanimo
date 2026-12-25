"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Sidebar({ name }: { name: string }) {
  const words = name.split(/\s+/).filter(Boolean);
  const initials = [words[0], words.length > 1 ? words.at(-1) : ""].map((word) => [...(word ?? "")][0] ?? "").join("").toUpperCase();
  const inSettings = usePathname().startsWith("/settings");
  const item = (active: boolean) => (active ? "text-brand" : "text-muted hover:text-ink");
  return (
    <aside className="flex h-14 shrink-0 items-center gap-6 px-7 lg:sticky lg:top-0 lg:h-screen lg:w-[205px] lg:flex-col lg:items-stretch lg:gap-0 lg:px-[34px] lg:py-10">
      <Link href="/" className="font-display text-[17px] font-medium max-lg:py-2.5">Explanimo</Link>
      <nav className="ml-auto flex gap-6 text-[13px] font-medium max-lg:*:py-3 lg:ml-0 lg:mt-11 lg:flex-col lg:gap-3">
        <Link href="/" aria-current={inSettings ? undefined : "page"} className={item(!inSettings)}>Videos</Link>
        <Link href="/settings" aria-current={inSettings ? "page" : undefined} className={item(inSettings)}>Settings</Link>
      </nav>
      <span title={name} className="grid size-7 shrink-0 lg:mt-auto place-items-center rounded-full border border-line bg-white text-xs font-medium">{initials}</span>
    </aside>
  );
}
