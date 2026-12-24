import type { ReactNode } from "react";
import { Sidebar } from "@/components/sidebar";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:min-h-0 lg:flex-row">
      <Sidebar />
      <main className="mx-3 mb-3 flex min-w-0 flex-1 flex-col rounded-2xl bg-white px-4 py-6 shadow-panel sm:px-8 sm:py-8 lg:my-[18px] lg:ml-0 lg:mr-5 lg:min-h-[calc(100vh-36px)] lg:px-[42px] lg:py-10">
        {children}
      </main>
    </div>
  );
}
