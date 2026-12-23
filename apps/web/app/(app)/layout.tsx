import type { ReactNode } from "react";
import { Sidebar } from "@/components/sidebar";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-w-[960px]">
      <Sidebar />
      <main className="my-[18px] mr-5 flex min-h-[calc(100vh-36px)] min-w-0 flex-1 flex-col rounded-2xl bg-white px-[42px] py-10 shadow-panel">
        {children}
      </main>
    </div>
  );
}
