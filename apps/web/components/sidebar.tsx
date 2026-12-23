"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Sidebar() {
  const inSettings = usePathname().startsWith("/settings");
  const item = (active: boolean) => (active ? "text-brand" : "text-muted hover:text-ink");
  return (
    <aside className="sticky top-0 flex h-screen w-[205px] shrink-0 flex-col px-[34px] py-10">
      <Link href="/" className="font-display text-[17px] font-medium">Explanimo</Link>
      <nav className="mt-11 flex flex-col gap-3 text-[13px] font-medium">
        <Link href="/" aria-current={inSettings ? undefined : "page"} className={item(!inSettings)}>Videos</Link>
        <Link href="/settings" aria-current={inSettings ? "page" : undefined} className={item(inSettings)}>Settings</Link>
      </nav>
      <span className="mt-auto grid size-7 place-items-center rounded-full border border-line bg-white text-xs font-medium">MK</span>
    </aside>
  );
}
